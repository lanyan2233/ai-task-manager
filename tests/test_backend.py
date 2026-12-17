"""Backend integration tests: all upstream calls are mocked."""
import json
import os
import unittest
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

from backend import app, API_URL

ORIGIN = "http://127.0.0.1:8000"
PAYLOAD = {"subject": "工程力学", "goal": "掌握平面应力", "days": 2}
TASKS = [
    {"day": 1, "text": "复习应力概念", "priority": "medium"},
    {"day": 2, "text": "完成主应力习题", "priority": "high"},
]


def upstream(tasks):
    return httpx.Response(200, json={"choices": [
        {"finish_reason": "stop", "message": {"content": json.dumps({"tasks": tasks})}}
    ]})


class BackendTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app, base_url=ORIGIN)
        self.addCleanup(self.client.close)
        env = patch.dict(os.environ, {"DEEPSEEK_API_KEY": "fake-test-key"})
        env.start()
        self.addCleanup(env.stop)
        mock = patch("backend.httpx.post")
        self.post = mock.start()
        self.addCleanup(mock.stop)

    def submit(self, payload=PAYLOAD, origin=ORIGIN):
        return self.client.post("/api/plan", json=payload, headers={"Origin": origin})

    def test_valid_plan(self):
        self.post.return_value = upstream(TASKS)
        response = self.submit()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"tasks": TASKS})
        args, kwargs = self.post.call_args
        self.assertEqual(args[0], API_URL)
        self.assertEqual(kwargs["headers"]["Authorization"], "Bearer fake-test-key")
        self.assertEqual(kwargs["json"]["model"], "deepseek-flash")
        self.assertEqual(kwargs["json"]["response_format"], {"type": "json_object"})

    def test_invalid_days_and_blank_subject(self):
        for payload in ({**PAYLOAD, "days": 31}, {**PAYLOAD, "subject": "  "}):
            self.assertEqual(self.submit(payload).status_code, 422)
        self.post.assert_not_called()

    def test_no_key(self):
        with patch.dict(os.environ, {"DEEPSEEK_API_KEY": ""}):
            self.assertEqual(self.client.get("/api/status").json(), {"available": False})
            self.assertEqual(self.submit().status_code, 503)
        self.post.assert_not_called()

    def test_foreign_origin_and_private_asset(self):
        self.assertEqual(self.submit(origin="https://example.org").status_code, 403)
        self.assertEqual(self.client.post("/api/plan", json=PAYLOAD).status_code, 403)
        self.assertEqual(self.client.get("/backend.py").status_code, 404)
        self.assertEqual(self.client.get("/.env").status_code, 404)
        self.post.assert_not_called()

    def test_invalid_upstream_plan(self):
        self.post.return_value = upstream([TASKS[0], TASKS[0]])
        self.assertEqual(self.submit().status_code, 502)

    def test_upstream_error_and_timeout(self):
        self.post.return_value = httpx.Response(401, text="private internal error")
        response = self.submit()
        self.assertEqual(response.status_code, 502)
        self.assertNotIn("private internal error", response.text)
        self.post.side_effect = httpx.TimeoutException("timeout")
        self.assertEqual(self.submit().status_code, 504)


if __name__ == "__main__":
    unittest.main()
