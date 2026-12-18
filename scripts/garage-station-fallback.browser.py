"""A confirmed engine failure leaves usable station navigation."""
import argparse
from urllib.parse import urlparse
from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
args = parser.parse_args()
base = args.url.rstrip("/") + "/"

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=args.chromium, args=["--no-sandbox"])
    desktop = browser.new_page(viewport={"width": 1280, "height": 800})
    desktop.route("**/world.mjs?*", lambda route: route.abort())
    desktop.goto(base + "#lookout")
    race = desktop.locator("#race-load")
    warning = desktop.locator("#station-engine-fallback")
    expect(race).to_be_enabled()
    race.press("Enter")
    expect(desktop.locator("body")).to_have_attribute("data-engine-unavailable", "true")
    expect(race).to_be_disabled()
    expect(warning).to_be_visible(timeout=1500)
    expect(warning.get_by_role("status")).to_contain_text("3D is unavailable")
    fallback = warning.get_by_role("link", name="Browse the portfolio")
    expect(fallback).to_be_focused()
    desktop.keyboard.press("Enter")
    expect(desktop.locator("#selected-work")).to_be_visible()
    expect(desktop.locator("#drawer")).to_be_hidden()
    desktop.close()

    phone = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    engine_requests = []
    phone.on("request", lambda request: engine_requests.append(urlparse(request.url).path))
    phone.route("**/world.mjs?*", lambda route: route.abort())
    phone.goto(base)
    phone.locator("#start-driving").tap()
    expect(phone.locator("body")).to_have_attribute("data-engine-unavailable", "true")
    for station, label in (("field", "Drive from the lab"), ("lookout", "Free drive from the start")):
        phone.evaluate("(station) => location.hash=station", station)
        panel = phone.locator("#" + station)
        expect(panel).to_be_visible()
        expect(panel.get_by_role("button", name=label)).to_be_disabled()
        expect(phone.locator("#tour-next")).to_be_disabled()
        expect(phone.locator("#station-engine-fallback")).to_be_visible()
    expect(phone.locator("#race-load")).to_be_disabled()
    assert engine_requests.count("/world.mjs") == 1, engine_requests
    phone.get_by_role("link", name="Browse the portfolio").tap()
    expect(phone.locator("#selected-work")).to_be_visible()
    # Large type can also push the wordmark, Menu and project links out of view.
    phone.set_viewport_size({"width": 360, "height": 780})
    phone.evaluate("document.documentElement.style.fontSize = '32px'")
    assert phone.evaluate("document.documentElement.scrollWidth === 360")
    expect(phone.locator(".retro-menu")).to_be_in_viewport(ratio=.99)
    phone.set_viewport_size({"width": 780, "height": 360})
    phone.locator('.folio a[href="#projects/studyhub"]').tap()
    expect(phone.locator("#wb-case-title")).to_be_visible()
    phone.get_by_role("link", name="Close station").tap()
    expect(phone.locator("#selected-work")).to_be_visible()
    phone.close()

    # Hold the real module past the launch deadline. The fallback notice must
    # fit before rotation, or mobile Chromium can zoom in and hide Close.
    slow = browser.new_page(viewport={"width": 360, "height": 780}, device_scale_factor=3,
                            is_mobile=True, has_touch=True)
    pending = []
    slow.clock.install()
    slow.route("**/world.mjs?*", lambda route: pending.append(route))
    slow.goto(base)
    with slow.expect_request("**/world.mjs?*") as module:
        slow.locator("#start-driving").tap()
    slow.clock.fast_forward(16_000)
    expect(slow.locator("body")).to_have_attribute("data-engine-unavailable", "true")
    notice = slow.locator("#garage-load-status")
    expect(notice).to_be_visible()
    width = slow.evaluate("document.documentElement.scrollWidth")
    slow.set_viewport_size({"width": 780, "height": 360})
    slow.locator('.folio a[href="#projects/studyhub"]').tap()
    expect(slow.locator("#wb-case-title")).to_be_visible()
    pending.pop().continue_()
    # Await evaluation of the same module without starting a second download.
    slow.evaluate("url => import(url).then(() => null)", module.value.url)
    observed = (width, slow.locator("#viewport canvas").count())
    assert observed == (360, 0), observed
    expect(slow.get_by_role("link", name="Close station")).to_be_in_viewport(ratio=.99)
    slow.get_by_role("link", name="Close station").tap()
    expect(slow.locator("#selected-work")).to_be_visible()
    slow.close()
    browser.close()
    print("3D failures explain disabled station controls and keep a usable portfolio link")
