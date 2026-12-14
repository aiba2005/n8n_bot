import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from uuid import uuid4

from pydantic import ValidationError
import requests

from conversation import ConversationStore, detect_language
import main


class ConversationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.store = ConversationStore(Path(self.temp.name) / "sessions.sqlite3")

    def tearDown(self):
        self.temp.cleanup()

    def test_history_is_persistent_isolated_and_clearable(self):
        for i in range(14):
            public = {"answer": f"Ответ {i}", "language": "ru", "session_id": "a"}
            self.store.remember("a", str(i), f"Вопрос {i}", public, {"topic": "doctors"})
        restored = ConversationStore(self.store.path).load("a")
        self.assertEqual(len(restored["history"]), 24)
        self.assertEqual(restored["history"][0]["content"], "Вопрос 2")
        self.assertEqual(restored["context"], {"topic": "doctors"})
        self.assertEqual(self.store.load("b")["history"], [])
        self.store.delete("a")
        self.assertEqual(self.store.load("a")["history"], [])

    def test_retry_is_idempotent_but_id_cannot_be_reused_for_other_text(self):
        public = {"answer": "Ответ", "language": "ru"}
        self.store.remember("a", "r", "Вопрос", public, {})
        self.assertEqual(self.store.cached("a", "r", "Вопрос"), public)
        with self.assertRaises(ValueError):
            self.store.cached("a", "r", "Другой вопрос")

    def test_typed_language_overrides_interface_and_short_text_inherits(self):
        self.assertEqual(detect_language("Кыргызстанда канча дарыгер бар?", "ru"), "kg")
        self.assertEqual(detect_language("Сколько врачей?", "kg"), "ru")
        self.assertEqual(detect_language("2024?", "kg"), "kg")
        self.assertEqual(detect_language("А их в процентах?", "kg"), "ru")
        self.assertEqual(detect_language("Сколько врачей в Чүйской области?", "kg"), "ru")
        self.assertEqual(detect_language("Ал эми 2023-жылычы?", "ru"), "kg")
        self.assertEqual(detect_language("А в Бишкеке?", "kg"), "ru")
        self.assertEqual(detect_language("Бишкектечи?", "ru"), "kg")


class GatewayTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.store = ConversationStore(Path(self.temp.name) / "sessions.sqlite3")
        self.store_patch = patch.object(main, "store", self.store)
        self.store_patch.start()

    def tearDown(self):
        self.store_patch.stop()
        self.temp.cleanup()

    def test_server_rejects_invalid_inputs(self):
        for message in ("", "   ", "x" * 2001, "a\x00b"):
            with self.assertRaises(ValidationError):
                main.ChatRequest(message=message)
        with self.assertRaises(ValidationError):
            main.ChatRequest(message="Привет", language="en")
        with self.assertRaises(ValidationError):
            main.ChatRequest(message="Привет", session_id="web")

    @patch.object(main.requests, "post")
    def test_duplicate_request_does_not_call_provider_twice(self, post):
        post.return_value.status_code = 200
        post.return_value.json.return_value = {"answer": "10 врачей", "language": "ru", "context": {"topic": "doctors"}}
        data = main.ChatRequest(message="Сколько врачей?", session_id=uuid4())
        first = main.chat(data)
        self.assertEqual(main.chat(data), first)
        self.assertEqual(post.call_count, 1)
        self.assertNotIn("context", first)

    @patch.object(main.requests, "post")
    def test_rate_limit_preserves_previous_history(self, post):
        sid = uuid4()
        self.store.remember(str(sid), "old", "Сколько врачей?", {"answer": "10", "language": "ru"}, {})
        post.return_value.status_code = 200
        post.return_value.json.return_value = {"error": "rateLimit"}
        with self.assertRaises(main.HTTPException) as error:
            main.chat(main.ChatRequest(message="А их в процентах?", session_id=sid))
        self.assertEqual(error.exception.status_code, 429)
        self.assertEqual(len(self.store.load(str(sid))["history"]), 2)

    @patch.object(main.requests, "post", side_effect=requests.Timeout())
    def test_timeout_is_a_controlled_localized_response(self, post):
        with self.assertRaises(main.HTTPException) as error:
            main.chat(main.ChatRequest(message="Канча дарыгер бар?"))
        self.assertEqual(error.exception.status_code, 504)
        self.assertIn("тарых", error.exception.detail["message"])

    @patch.object(main.requests, "post")
    def test_wrong_language_or_malformed_response_is_not_saved(self, post):
        post.return_value.status_code = 200
        data = main.ChatRequest(message="Сколько врачей?")
        for response in ([], {"answer": "Жооп", "language": "kg"}, {"answer": "", "language": "ru"}):
            post.return_value.json.return_value = response
            with self.assertRaises(main.HTTPException) as error:
                main.chat(data)
            self.assertEqual(error.exception.status_code, 503)
        self.assertEqual(self.store.load(str(data.session_id))["history"], [])

    @patch.dict(main.os.environ, {"CHAT_HISTORY_ENABLED": "true"})
    @patch.object(main.requests, "post")
    def test_followup_gets_only_its_own_session_history(self, post):
        sid = uuid4()
        self.store.remember(str(sid), "first", "Сколько врачей?", {"answer": "10 врачей", "language": "ru"}, {"topic": "doctors"})
        self.store.remember(str(uuid4()), "other", "Чужой вопрос", {"answer": "Чужой ответ", "language": "ru"}, {})
        post.return_value.status_code = 200
        post.return_value.json.return_value = {"answer": "От какого общего количества?", "language": "ru"}
        main.chat(main.ChatRequest(message="А их в процентах?", session_id=sid))
        payload = post.call_args.kwargs["json"]
        self.assertEqual(payload["history"], [{"role": "user", "content": "Сколько врачей?"}, {"role": "assistant", "content": "10 врачей"}])
        self.assertEqual(payload["previous_context"], {"topic": "doctors"})
        self.assertNotIn("Чужой", json.dumps(payload, ensure_ascii=False))

    @patch.dict(main.os.environ, {"CHAT_HISTORY_ENABLED": "false"})
    @patch.object(main.requests, "post")
    def test_history_transfer_can_be_disabled(self, post):
        sid = uuid4()
        self.store.remember(str(sid), "first", "Сколько врачей?", {"answer": "10 врачей", "language": "ru"}, {"topic": "doctors"})
        post.return_value.status_code = 200
        post.return_value.json.return_value = {"answer": "Уточните вопрос", "language": "ru"}
        main.chat(main.ChatRequest(message="А их в процентах?", session_id=sid))
        payload = post.call_args.kwargs["json"]
        self.assertNotIn("history", payload)
        self.assertNotIn("previous_context", payload)

    @patch.object(main.requests, "post")
    def test_unverifiable_answer_is_clarification_not_a_server_failure(self, post):
        post.return_value.status_code = 200
        post.return_value.json.return_value = {"answer": "Уточните показатель и период.", "language": "ru", "needs_clarification": True,
                                              "validation_warning": "unverified value", "context": {}}
        result = main.chat(main.ChatRequest(message="Сколько врачей?"))
        self.assertTrue(result["needs_clarification"])
        self.assertNotIn("validation_warning", result)

    @patch.object(main.requests, "post", side_effect=requests.ConnectionError())
    def test_upstream_failure_is_not_mislabeled_as_browser_network_error(self, post):
        with self.assertRaises(main.HTTPException) as error:
            main.chat(main.ChatRequest(message="Сколько врачей?"))
        self.assertEqual(error.exception.status_code, 503)
        self.assertEqual(error.exception.detail["code"], "badGateway")


if __name__ == "__main__":
    unittest.main()
