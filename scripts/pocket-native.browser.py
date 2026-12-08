"""Pocket Lab stages are usable immediately and do not need JavaScript."""
import argparse
from urllib.parse import urlparse
from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
args = parser.parse_args()
base = args.url.rstrip("/") + "/"
stages = (
    ("Termux", "proot-distro login debian"),
    ("Load TinyLlama", "ollama pull tinyllama"),
    ("Run locally", "ollama serve"),
    ("What happened", "reported roughly 30 seconds"),
)

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=args.chromium, args=["--no-sandbox"])
    for width, js, block in ((320, True, True), (390, False, False), (1280, True, False)):
        phone = width < 768
        page = browser.new_page(viewport={"width": width, "height": 844}, has_touch=phone,
                                is_mobile=phone, java_script_enabled=js)
        requests = []
        page.on("request", lambda request: requests.append(urlparse(request.url).path))
        if block:
            page.route("**/maker.mjs*", lambda route: route.abort())
        page.goto(base + ("#field" if js else "#pocket"))
        if js:
            link = page.get_by_role("button", name="Linux on a phone")
            link.click()
            crosslink = page.get_by_role("link", name="Run the interactive replay at Pocket Lab")
            if not phone:
                crosslink.hover()
                crosslink.focus()
            crosslink.click()
        panel = page.locator("#pocket-replay")
        details = panel.locator("details")
        expect(details).to_have_count(4, timeout=1500)
        expect(details.first).to_have_attribute("open", "")
        for index, (label, copy) in enumerate(stages):
            stage = details.nth(index)
            summary = stage.locator("summary")
            expect(summary).to_contain_text(label)
            if index:
                expect(stage).not_to_have_attribute("open", "")
                if phone:
                    summary.tap()
                else:
                    summary.press("Enter")
            expect(stage).to_have_attribute("open", "")
            expect(stage.get_by_text(copy, exact=False)).to_be_visible()
        finish = details.last.locator("summary")
        if phone:
            finish.tap()
        else:
            finish.press("Space")
        expect(details.last).not_to_have_attribute("open", "")
        expect(page.locator('#pocket a[href="#writing/local-ai"]')).to_be_visible()
        page.wait_for_load_state("networkidle")
        assert "/maker.mjs" not in requests, requests
        assert "/chess-play.mjs" not in requests, requests
        page.close()
    browser.close()
    print("All four Pocket Lab stages work with no JS or blocked Maker module, and fetch neither chess module")
