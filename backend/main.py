import os
import logging
from pathlib import Path
import threading
from typing import Literal
from uuid import UUID, uuid4

import requests
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator
from conversation import ConversationStore, detect_language
from chart_schema import validated_charts

store = ConversationStore(os.environ.get("CHAT_DB_PATH", str(Path(__file__).parent / "state/sessions.sqlite3")))
session_locks = [threading.Lock() for _ in range(128)]
logger = logging.getLogger(__name__)

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5500", "http://127.0.0.1:5500"],
    allow_methods=["POST", "DELETE", "GET"],
    allow_headers=["Content-Type"],
)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    session_id: UUID = Field(default_factory=uuid4)
    request_id: UUID = Field(default_factory=uuid4)
    language: Literal["ru", "kg"] = "ru"

    @field_validator("message")
    @classmethod
    def clean_message(cls, value):
        value = value.strip()
        if not value or "\x00" in value:
            raise ValueError("Message must contain text")
        return value


ERROR_MESSAGES = {
    "ru": {
        "rateLimit": "Сервис ответов временно перегружен. Подождите и повторите вопрос — история сохранена.",
        "timeout": "Ответ занял слишком много времени. Повторите вопрос — история сохранена.",
        "unavailable": "Не удалось получить проверенный ответ. Попробуйте ещё раз — история сохранена.",
        "busy": "Предыдущий вопрос ещё обрабатывается. Дождитесь ответа.",
    },
    "kg": {
        "rateLimit": "Жооп берүү кызматы убактылуу бош эмес. Бир аз күтүп, суроону кайталаңыз — тарых сакталды.",
        "timeout": "Жооп даярдоо өтө узакка созулду. Суроону кайталаңыз — тарых сакталды.",
        "unavailable": "Текшерилген жооп алуу мүмкүн болгон жок. Кайра аракет кылыңыз — тарых сакталды.",
        "busy": "Мурунку суроо иштелип жатат. Жоопту күтүңүз.",
    },
}


def service_error(code, language):
    status = {"rateLimit": 429, "timeout": 504, "busy": 409}.get(code, 503)
    headers = {"Retry-After": "10"} if code == "rateLimit" else None
    public_code = "badGateway" if code == "unavailable" else code
    raise HTTPException(status, detail={"code": public_code, "message": ERROR_MESSAGES[language][code], "language": language}, headers=headers)


@app.get("/health")
def health():
    with store.connect() as db:
        db.execute("SELECT 1")
    return {"status": "ok"}


@app.delete("/sessions/{session_id}", status_code=204)
def delete_session(session_id: UUID):
    lock = session_locks[session_id.int % len(session_locks)]
    if not lock.acquire(timeout=215):
        service_error("busy", "ru")
    try:
        store.delete(str(session_id))
    finally:
        lock.release()


@app.post("/chat")
def chat(data: ChatRequest):
    sid, rid = str(data.session_id), str(data.request_id)
    language = detect_language(data.message, data.language)
    lock = session_locks[data.session_id.int % len(session_locks)]
    if not lock.acquire(timeout=1):
        service_error("busy", language)
    try:
        previous = store.load(sid)
        try:
            cached = store.cached(sid, rid, data.message)
        except ValueError:
            raise HTTPException(409, "Request ID already used for another question")
        if cached:
            return cached
        language = detect_language(data.message, previous["language"] or data.language)
        payload = {"message": data.message, "language": language, "session_id": sid}
        # Enabled explicitly with the user's consent to OpenRouter inference.
        if os.environ.get("CHAT_HISTORY_ENABLED", "false").lower() == "true":
            payload["history"] = previous["history"]
            payload["previous_context"] = previous["context"]
        try:
            response = requests.post(
                os.environ.get("N8N_WEBHOOK_URL", "http://localhost:5678/webhook/chat"),
                json=payload,
                timeout=(5, 210),
            )
            if response.status_code == 429:
                service_error("rateLimit", language)
            response.raise_for_status()
            result = response.json()
            if not isinstance(result, dict):
                raise ValueError("Invalid workflow response")
            if result.get("error"):
                error = result["error"]
                code = error if isinstance(error, str) and error in {"rateLimit", "timeout"} else "unavailable"
                logger.warning("Workflow failure: %s at %s (%s)", code, result.get("stage", "unknown"), result.get("reason", "unspecified"))
                service_error(code, language)
            answer = result.get("answer")
            if not isinstance(answer, str) or not answer.strip() or len(answer) > 24000:
                raise ValueError("Invalid workflow answer")
            if result.get("language") != language:
                raise ValueError("Wrong response language")
        except requests.Timeout:
            service_error("timeout", language)
        except (requests.RequestException, ValueError):
            service_error("unavailable", language)
        public = {"answer": answer.strip(), "language": language, "session_id": sid}
        if result.get("needs_clarification") is True:
            public["needs_clarification"] = True
            logger.warning("Answer requires clarification: %s", result.get("validation_warning", "answer validation"))
        charts = validated_charts(result.get("charts", []))
        if charts:
            public["charts"] = charts
        context = result.get("context") or previous["context"]
        if not isinstance(context, dict):
            context = previous["context"]
        store.remember(sid, rid, data.message, public, context)
        return public
    finally:
        lock.release()
