"""Check the chat network boundary, first activation and module-load failure."""
import argparse
from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
args = parser.parse_args()
base = args.url.rstrip("/") + "/"

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=args.chromium, args=["--no-sandbox"])
    for route in ("", "#portfolio", "#projects/studyhub"):
        page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
        requests = []
        page.on("request", lambda request: requests.append(request.url))
        page.goto(base + route, wait_until="load")
        assert not any("portfolio-chat.mjs" in u or "portfolio-guide.mjs" in u for u in requests), requests
        if route == "#portfolio":
            launcher = page.locator("#home").get_by_role("button", name="Ask the portfolio")
            launcher.tap()
            dialog = page.get_by_role("dialog", name="Ask Dude")
            expect(dialog).to_be_visible()
            expect(dialog.get_by_role("button", name="Close", exact=True)).to_be_focused()
            dialog.get_by_role("button", name="Night Shift", exact=True).tap()
            expect(dialog.get_by_text("Dude · prewritten", exact=True)).to_be_visible()
            for path in ("portfolio-chat.mjs", "portfolio-guide.mjs"):
                assert sum(path in url for url in requests) == 1, requests
            expect(launcher).not_to_have_attribute("aria-busy", "true")
            assert not any("/api/portfolio-chat" in u for u in requests)
        page.close()

    page = browser.new_page()
    failed = []
    page.route("**/portfolio-chat.mjs?*", lambda request: (failed.append(1), request.abort()))
    page.goto(base + "#portfolio")
    page.locator("#home").get_by_role("button", name="Ask the portfolio").click()
    expect(page).to_have_url(base + "#chat")
    expect(page.get_by_text("The chat couldn’t load.")).to_be_visible()
    expect(page.get_by_role("button", name="Reload to retry")).to_be_visible()
    assert len(failed) == 1
    page.get_by_role("link", name="Browse projects instead").first.click()
    expect(page.get_by_role("heading", name="Selected work").last).to_be_visible()
    page.close()

    page = browser.new_page()
    waiting = []
    page.route("**/portfolio-chat.mjs?*", lambda route: waiting.append(route))
    page.goto(base + "#portfolio")
    launcher = page.locator("#home").get_by_role("button", name="Ask the portfolio")
    launcher.click()
    expect(launcher).to_have_attribute("aria-busy", "true")
    page.locator(".folio .hero-contact").click()
    expect(page).to_have_url(base + "#contact")
    assert len(waiting) == 1
    waiting[0].continue_()
    page.wait_for_function("performance.getEntriesByType('resource').some(e => e.name.includes('portfolio-guide.mjs'))")
    expect(page.get_by_role("dialog", name="Ask Dude")).to_be_hidden()
    page.evaluate("location.hash = '#chat'")
    expect(page.locator("#chat").get_by_role("textbox", name="Your question")).to_be_visible()
    assert len(waiting) == 1
    browser.close()
    print("No initial chat JS on three routes; first tap, failure, navigation and cached-load reuse passed")
