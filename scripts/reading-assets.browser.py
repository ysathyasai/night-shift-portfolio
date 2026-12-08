"""Keep driving and the portrait off the initial reading path."""
import argparse
import base64
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
args = parser.parse_args()
base = args.url.rstrip("/") + "/"
race = "/race.css"
directions = "/route.css"
portrait = "/assets/test-portrait.png"

with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=args.chromium,
        args=["--no-sandbox", "--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"],
    )

    def open_page(fragment=""):
        page = browser.new_page(viewport={"width": 390, "height": 844},
                                has_touch=True, is_mobile=True)
        requests = []
        page.on("request", lambda request: requests.append(urlsplit(request.url).path))
        page.route("**/config.js", lambda route: route.fulfill(
            content_type="application/javascript",
            body='globalThis.PORTFOLIO_CONFIG={profilePhoto:"assets/test-portrait.png"};',
        ))
        page.route("**" + portrait, lambda route: route.fulfill(
            content_type="image/png",
            body=base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/ZioAAAAASUVORK5CYII="),
        ))
        page.goto(base + fragment, wait_until="networkidle")
        return page, requests

    for fragment in ("", "#portfolio", "#projects/studyhub", "#contact", "#radio"):
        page, requests = open_page(fragment)
        assert not set(requests).intersection({race, directions, portrait}), (fragment, requests)
        assert not any(p.endswith("/world.mjs") for p in requests), (fragment, requests)
        if fragment == "#radio":
            expect(page.get_by_text("Audio starts after you launch the garage", exact=False)).to_be_visible()
        page.close()

    page, requests = open_page("#about")
    expect(page.locator("#profile-portrait")).to_be_visible()
    about = page.locator("#about")
    for repo in ("MicroKernel-OS", "LocalDevServer"):
        expect(about.get_by_role("link", name=repo)).to_have_attribute(
            "href", "https://github.com/adithyasrivatsa/" + repo + "/pull/1"
        )
    assert requests.count(portrait) == 1
    assert race not in requests and directions not in requests
    page.close()

    page, requests = open_page("#portfolio")
    page.evaluate("location.hash = 'about'")
    expect(page.locator("#profile-portrait")).to_be_visible()
    page.evaluate("location.hash = 'portfolio'")
    expect(page.locator(".folio")).to_be_visible()
    page.evaluate("location.hash = 'about'")
    expect(page.locator("#profile-portrait")).to_be_visible()
    assert requests.count(portrait) == 1
    page.close()

    page, requests = open_page("#lookout")
    expect(page.get_by_role("heading", name="Signal Run.")).to_be_visible()
    assert requests.count(race) == 1 and directions not in requests
    assert not any(p.endswith("/world.mjs") for p in requests)
    page.get_by_role("button", name="Load race courses").tap()
    expect(page.locator("#race-options button").first).to_be_visible(timeout=20000)
    assert requests.count(race) == 1 and requests.count(directions) == 1
    assert page.locator(".race-options").evaluate("(el) => getComputedStyle(el).display") == "grid"
    page.close()

    page, requests = open_page("#play")
    expect(page.locator('body[data-roaming="true"]')).to_be_attached(timeout=20000)
    assert requests.count(race) == 1 and requests.count(directions) == 1
    order = page.locator("head link[rel=stylesheet]").evaluate_all(
        "(links) => links.map(link => new URL(link.href).pathname)"
    )
    assert order.index(race) < order.index("/retro-nav.css") < order.index(directions) < order.index("/portfolio.css")
    assert portrait not in requests
    browser.close()
    print("Reading, direct station links, deferred portrait, race and drive styles passed")
