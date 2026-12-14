"""Local conversation storage. This module makes no network requests."""

from contextlib import contextmanager
import json
from pathlib import Path
import re
import sqlite3
import time

MAX_TURNS = 12
SESSION_TTL = 7 * 24 * 60 * 60


def detect_language(message, fallback="ru"):
    text = message.lower()
    ky = len(re.findall(r"\b(?:канча|кандай|кайсы|эмне|эми|жана|алардын|аларды|алар|санын|саны|дарыгер|дарыгерлер|калкы|саламатсызбы|салам|пайыз|пайызын|пайызда|болот|берчи|бериниз|жылда|жылы|жылычы|жылдагы|жылга|жылдын)\b", text))
    ru = len(re.findall(r"\b(?:сколько|какой|какая|какие|какова|каков|почему|как|численность|врачей|врачи|население|населения|процентах|процентов|их|здравствуйте|привет|покажи|расскажи|расскажите|году|года)\b", text))
    ru += len(re.findall(r"\b(?:а\s+(?:в|за|на)|(?:в|за)\s+(?:19|20)\d{2})\b", text))
    ky += len(re.findall(r"\b[\w-]+(?:дачы|дечи|тачы|течи|дагычы|дегичи)\b", text))
    if ky > ru:
        return "kg"
    if ru > ky:
        return "ru"
    if not ru and re.search(r"[ңөү]", text):
        return "kg"
    return fallback if fallback in {"ru", "kg"} else "ru"


class ConversationStore:
    def __init__(self, path):
        self.path = Path(path)

    @contextmanager
    def connect(self):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        connection = sqlite3.connect(self.path, timeout=10)
        connection.row_factory = sqlite3.Row
        try:
            connection.execute("PRAGMA journal_mode=WAL")
            connection.execute("""CREATE TABLE IF NOT EXISTS conversations (
                id TEXT PRIMARY KEY, language TEXT NOT NULL, context TEXT NOT NULL,
                updated REAL NOT NULL)""")
            connection.execute("""CREATE TABLE IF NOT EXISTS turns (
                id INTEGER PRIMARY KEY, session_id TEXT NOT NULL, request_id TEXT NOT NULL,
                question TEXT NOT NULL, answer TEXT NOT NULL, response TEXT NOT NULL,
                UNIQUE(session_id, request_id))""")
            yield connection
            connection.commit()
        finally:
            connection.close()

    def load(self, session_id):
        with self.connect() as db:
            cutoff = time.time() - SESSION_TTL
            db.execute("DELETE FROM turns WHERE session_id IN (SELECT id FROM conversations WHERE updated < ?)", (cutoff,))
            db.execute("DELETE FROM conversations WHERE updated < ?", (cutoff,))
            row = db.execute("SELECT * FROM conversations WHERE id=?", (session_id,)).fetchone()
            turns = db.execute("SELECT question,answer FROM turns WHERE session_id=? ORDER BY id DESC LIMIT ?", (session_id, MAX_TURNS)).fetchall()
        history = []
        for turn in reversed(turns):
            history.extend([{"role": "user", "content": turn["question"]}, {"role": "assistant", "content": turn["answer"][:6000]}])
        while len(json.dumps(history, ensure_ascii=False)) > 24000:
            history = history[2:]
        return {"language": row["language"] if row else None,
                "context": json.loads(row["context"]) if row else {}, "history": history}

    def cached(self, session_id, request_id, question):
        with self.connect() as db:
            row = db.execute("SELECT question,response FROM turns WHERE session_id=? AND request_id=?", (session_id, request_id)).fetchone()
        if row and row["question"] != question:
            raise ValueError("Request ID reused for another question")
        return json.loads(row["response"]) if row else None

    def remember(self, session_id, request_id, question, public_response, context):
        if not isinstance(context, dict) or len(json.dumps(context)) > 16000:
            raise ValueError("Invalid conversation context")
        with self.connect() as db:
            db.execute("INSERT INTO conversations VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET language=excluded.language, context=excluded.context, updated=excluded.updated",
                       (session_id, public_response["language"], json.dumps(context, ensure_ascii=False), time.time()))
            db.execute("INSERT INTO turns(session_id,request_id,question,answer,response) VALUES (?,?,?,?,?)",
                       (session_id, request_id, question, public_response["answer"], json.dumps(public_response, ensure_ascii=False)))
            db.execute("DELETE FROM turns WHERE session_id=? AND id NOT IN (SELECT id FROM turns WHERE session_id=? ORDER BY id DESC LIMIT ?)", (session_id, session_id, MAX_TURNS))

    def delete(self, session_id):
        with self.connect() as db:
            db.execute("DELETE FROM turns WHERE session_id=?", (session_id,))
            db.execute("DELETE FROM conversations WHERE id=?", (session_id,))
