"""Playwright regression tests for the static learning task manager."""
from datetime import date, timedelta
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import unittest

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
KEY = "ai-task-manager-tasks-v1"


class TaskManagerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(
            ("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT))
        )
        cls.addClassCleanup(cls.server.server_close)
        Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.addClassCleanup(cls.server.shutdown)
        cls.playwright = sync_playwright().start()
        cls.addClassCleanup(cls.playwright.stop)
        cls.browser = cls.playwright.chromium.launch()
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        self.context = self.browser.new_context(
            viewport={"width": 1280, "height": 900}, timezone_id="UTC"
        )
        self.addCleanup(self.context.close)
        self.page = self.context.new_page()
        self.errors = []
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))
        self.page.goto(f"http://127.0.0.1:{self.server.server_port}/")
        expect(self.page.locator("#task-input")).to_be_visible()

    def tearDown(self):
        self.assertEqual(self.errors, [], "Uncaught browser errors")

    def add_task(self, text, priority="medium", due=""):
        self.page.locator("#task-input").fill(text)
        self.page.locator("#priority").select_option(priority)
        self.page.locator("#due-date").fill(due)
        self.page.locator('#task-form button[type="submit"]').click()

    def row(self, text):
        return self.page.locator(".task-item").filter(
            has=self.page.get_by_text(text, exact=True)
        )

    def test_add_complete_delete_and_progress(self):
        self.add_task("学习 GitHub")
        self.add_task("复习力学")
        expect(self.page.locator("#progress")).to_have_text("已完成 0 / 2")
        self.row("复习力学").get_by_role("checkbox").check()
        expect(self.page.locator("#progress-bar")).to_have_attribute("aria-valuenow", "50")
        self.page.locator('[data-filter="active"]').click()
        expect(self.page.locator(".task-text")).to_have_text(["学习 GitHub"])
        self.page.locator('[data-filter="completed"]').click()
        expect(self.page.locator(".task-text")).to_have_text(["复习力学"])
        self.page.locator("#clear-completed").click()
        self.page.locator('[data-filter="all"]').click()
        self.row("学习 GitHub").get_by_role("button", name="删除", exact=False).click()
        expect(self.page.locator(".task-item")).to_have_count(0)
        expect(self.page.locator("#progress")).to_have_text("已完成 0 / 0")

    def test_priority_filter_sort_and_reload(self):
        self.add_task("紧急任务", "high")
        self.add_task("普通任务")
        self.add_task("低优先级任务", "low")
        self.page.reload()
        expect(self.row("紧急任务").locator(".priority")).to_have_text("高优先级")
        expect(self.row("普通任务").locator(".priority")).to_have_text("中优先级")
        expect(self.row("低优先级任务").locator(".priority")).to_have_text("低优先级")
        expect(self.page.locator(".task-text")).to_have_text(
            ["低优先级任务", "普通任务", "紧急任务"]
        )
        self.page.locator("#sort").select_option("priority")
        expect(self.page.locator(".task-text")).to_have_text(
            ["紧急任务", "普通任务", "低优先级任务"]
        )
        self.page.locator("#priority-filter").select_option("high")
        self.page.locator('[data-filter="active"]').click()
        self.row("紧急任务").get_by_role("checkbox").click()
        expect(self.page.locator(".task-item")).to_have_count(0)
        self.page.locator('[data-filter="completed"]').click()
        expect(self.page.locator(".task-text")).to_have_text(["紧急任务"])
        expect(self.row("紧急任务").get_by_role("checkbox")).to_be_checked()

    def test_deadline_and_completion(self):
        today = date.fromisoformat(self.page.evaluate(
            """() => new Date().toISOString().slice(0, 10)"""
        ))
        yesterday = (today - timedelta(days=1)).isoformat()
        tomorrow = (today + timedelta(days=1)).isoformat()
        self.add_task("昨天截止", due=yesterday)
        self.add_task("今天截止", due=today.isoformat())
        self.add_task("明天截止", due=tomorrow)
        self.add_task("没有日期")
        self.page.reload()
        expect(self.page.locator(".overdue-badge")).to_have_count(1)
        expect(self.row("昨天截止").locator("time")).to_have_attribute("datetime", yesterday)
        self.row("昨天截止").get_by_role("checkbox").check()
        expect(self.page.locator(".overdue-badge")).to_have_count(0)
        self.row("昨天截止").get_by_role("checkbox").uncheck()
        expect(self.page.locator(".overdue-badge")).to_have_count(1)

    def test_legacy_data(self):
        self.page.evaluate(
            """key => localStorage.setItem(key, JSON.stringify([
                {id: 'old', text: '旧任务', completed: false}
            ]))""", KEY
        )
        self.page.reload()
        expect(self.row("旧任务").locator(".priority")).to_have_text("中优先级")

    def test_mock_plan_preview_import_and_reload(self):
        self.add_task("原有任务")
        self.page.locator("#plan-subject").fill("工程力学")
        self.page.locator("#plan-goal").fill("复习平面应力")
        self.page.locator("#plan-days").fill("3")
        self.page.locator('#plan-form button[type="submit"]').click()
        expect(self.page.locator("#plan-preview li")).to_have_count(3)
        expect(self.page.locator(".task-item")).to_have_count(1)
        self.page.locator("#import-plan").click()
        expect(self.page.locator(".task-item")).to_have_count(4)
        expect(self.page.locator("#import-plan")).to_be_disabled()
        expect(self.page.locator("#plan-preview li")).to_have_count(0)
        expect(self.page.locator(".task-text").first).to_contain_text("第 1 天 · 工程力学")
        today = date.fromisoformat(self.page.evaluate("() => localDateString()"))
        expect(self.page.locator(".task-item time")).to_have_count(3)
        expect(self.page.locator(".task-item time").first).to_have_attribute("datetime", today.isoformat())
        expect(self.page.locator(".task-item time").last).to_have_attribute("datetime", (today + timedelta(days=2)).isoformat())
        self.page.reload()
        expect(self.page.locator(".task-item")).to_have_count(4)

    def test_mock_plan_invalidation(self):
        self.page.locator("#plan-subject").fill("数学")
        self.page.locator("#plan-goal").fill("复习")
        self.page.locator("#plan-days").fill("1")
        self.page.locator('#plan-form button[type="submit"]').click()
        expect(self.page.locator("#plan-preview li")).to_have_count(1)
        self.page.locator("#plan-goal").fill("完成习题")
        expect(self.page.locator("#plan-preview li")).to_have_count(0)
        expect(self.page.locator("#import-plan")).to_be_disabled()
        self.page.locator("#plan-days").fill("31")
        self.page.locator('#plan-form button[type="submit"]').click()
        expect(self.page.locator("#plan-preview li")).to_have_count(0)
        expect(self.page.locator("#import-plan")).to_be_disabled()
        expect(self.page.locator(".task-item")).to_have_count(0)

    def test_deepseek_mode_with_simulated_backend(self):
        # Route a simulated same-origin local backend in the browser.
        def local_server(route):
            path = route.request.url.removeprefix("http://127.0.0.1:8000")
            if path == "/api/status":
                route.fulfill(json={"available": True})
            elif path == "/api/plan":
                self.assertEqual(route.request.post_data_json, {
                    "subject": "工程力学", "goal": "平面应力", "days": 1
                })
                route.fulfill(json={"tasks": [
                    {"day": 1, "text": "练习主应力计算", "priority": "high"}
                ]})
            elif path in ("/", "/style.css", "/script.js", "/mock-api.js", "/deepseek-api.js"):
                route.fulfill(path=str(ROOT / ("index.html" if path == "/" else path[1:])))
            else:
                route.fulfill(status=404)

        self.page.route("http://127.0.0.1:8000/**", local_server)
        self.page.goto("http://127.0.0.1:8000/")
        expect(self.page.locator('#plan-mode option[value="deepseek"]')).to_be_enabled()
        self.page.locator("#plan-mode").select_option("deepseek")
        self.page.locator("#plan-subject").fill("工程力学")
        self.page.locator("#plan-goal").fill("平面应力")
        self.page.locator("#plan-days").fill("1")
        self.page.locator('#plan-form button[type="submit"]').click()
        expect(self.page.locator("#plan-preview li")).to_contain_text("练习主应力计算")
        self.page.locator("#import-plan").click()
        expect(self.row("练习主应力计算").locator(".priority")).to_have_text("高优先级")

    def test_mobile_layout(self):
        self.page.set_viewport_size({"width": 390, "height": 844})
        self.add_task("移动端测试" * 15, "high")
        expect(self.page.locator(".task-item")).to_have_count(1)
        self.assertTrue(self.page.evaluate(
            "document.documentElement.scrollWidth <= window.innerWidth"
        ), "Horizontal overflow on mobile")
        self.page.locator(".task-item input").check()
        expect(self.page.locator("#progress")).to_have_text("已完成 1 / 1")


if __name__ == "__main__":
    unittest.main()
