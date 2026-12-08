"""Chat appearance is deferred without delaying reading or losing access."""
import argparse
from urllib.parse import urlparse
from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
args = parser.parse_args()
base = args.url.rstrip("/") + "/"
css_path = "/portfolio-chat.css"


def new_page(browser, width, requests):
    phone = width < 760
    page = browser.new_page(viewport={"width": width, "height": 844}, has_touch=phone, is_mobile=phone)
    page.on("request", lambda req: requests.append(urlparse(req.url).path))
    page.route("**/api/portfolio-chat", lambda route: route.abort())
    return page


def ask(el):
    el.get_by_role("button", name="StudyHub", exact=True).click()
    expect(el.get_by_text("Dude · prewritten", exact=True)).to_be_visible()


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=args.chromium, args=["--no-sandbox"])
    for width in (390, 1280):
        requests = []
        page = new_page(browser, width, requests)
        for fragment in ("#projects/studyhub", "#portfolio"):
            page.goto(base + fragment, wait_until="networkidle")
            assert css_path not in requests, (fragment, requests)
        launch = page.locator("#home").get_by_role("button", name="Ask the portfolio")
        expect(launch).to_have_css("min-height", "44px")
        delayed = []
        page.route("**/portfolio-chat.css*", lambda route: delayed.append(route))
        launch.click()
        dialog = page.get_by_role("dialog", name="Ask Dude")
        expect(launch).to_have_attribute("aria-busy", "true")
        expect(dialog).not_to_be_visible()
        assert len(delayed) == 1
        delayed[0].continue_()
        expect(dialog).to_be_visible()
        expect(dialog.locator(".chat-shell")).to_have_css("display", "grid")
        ask(dialog)
        dialog.get_by_role("button", name="Close", exact=True).click()
        expect(launch).to_be_focused()
        page.evaluate("location.hash = '#chat'")
        station = page.locator("#chat")
        ask(station)
        expect(station.locator("#chat-station-mount")).to_have_css("overflow", "hidden")
        assert requests.count(css_path) == 1 and "/api/portfolio-chat" not in requests
        page.close()

    requests = []
    page = new_page(browser, 390, requests)
    page.goto(base + "#chat")
    ask(page.locator("#chat"))
    expect(page.locator("#chat-station-mount")).to_have_css("overflow", "hidden")
    assert requests.count(css_path) == 1
    page.close()

    for failure in ("blocked", "stalled"):
        requests = []
        page = new_page(browser, 390, requests)
        delayed = []
        page.route("**/portfolio-chat.css*", lambda route: route.abort() if failure == "blocked" else delayed.append(route))
        page.goto(base + "#portfolio")
        page.locator("#home").get_by_role("button", name="Ask the portfolio").tap()
        dialog = page.get_by_role("dialog", name="Ask Dude")
        expect(dialog).to_be_visible(timeout=3800)
        ask(dialog)
        expect(dialog.get_by_role("button", name="Close", exact=True)).to_be_visible()
        assert requests.count(css_path) == 1
        if delayed:
            delayed[0].abort()
        page.close()
    browser.close()
    print("Chat CSS stays off reading routes; first use, reuse, and stylesheet failure remain usable")
