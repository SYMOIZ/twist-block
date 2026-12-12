"""Browser smoke test. Usage: python3 tests/smoke.py URL [screenshot-dir]"""
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

url = sys.argv[1]
shots = sys.argv[2] if len(sys.argv) > 2 else None
plan = json.loads((Path(__file__).parent / "smoke.json").read_text())
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    for name, opts in [("desktop", {"viewport": {"width": 1280, "height": 720}}),
                       ("mobile", {"viewport": {"width": 390, "height": 844}, "has_touch": True, "is_mobile": True})]:
        page = browser.new_page(**opts)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: m.type == "error" and errors.append(m.text))
        page.goto(url)
        page.wait_for_function("window.__game")
        if shots: page.screenshot(path=f"{shots}/{name}-menu.png")
        page.click("#play")
        page.evaluate(plan["pilot"])
        page.wait_for_timeout(plan["wait"])
        if shots: page.screenshot(path=f"{shots}/{name}-gameplay.png")
        assert page.evaluate(plan["check"]), f"gameplay check failed: {page.evaluate('[window.__game.score, window.__game.info]')}"
        page.keyboard.press("p")
        assert page.evaluate("window.__game.state") == "paused"
        page.click("#resume")
        page.evaluate(plan.get("finish", "0"))
        page.wait_for_function("window.__game.state === 'over'", timeout=240000)
        if shots: page.screenshot(path=f"{shots}/{name}-game-over.png")
        page.evaluate("clearInterval(window.__pilot)")
        page.click("#again")
        assert page.evaluate("window.__game.state") == "playing"
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert not errors, errors
        print(name, "ok")
        page.close()
    browser.close()
