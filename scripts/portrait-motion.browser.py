"""An approved portrait remains readable without advertising unavailable motion."""
import argparse
import base64
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
args = parser.parse_args()
base = args.url.rstrip("/") + "/"
asset = "/assets/test-portrait.png"
swatch = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/ZioAAAAASUVORK5CYII="
)


def portrait_page(browser, width, mode="no-preference", no_api=False, start="#about"):
    phone = width == 390
    page = browser.new_page(viewport={"width": width, "height": 844}, has_touch=phone,
                            is_mobile=phone, reduced_motion=mode)
    errors, requests = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda request: requests.append(urlsplit(request.url).path))
    if no_api:
        page.add_init_script("Element.prototype.animate = undefined")
    else:
        page.add_init_script("""(() => {
          const animate = Element.prototype.animate;
          window.portraitPlays = window.portraitCancels = 0;
          Element.prototype.animate = function(...args) {
            const animation = animate.apply(this, args);
            if (this.matches('#profile-portrait img')) {
              window.portraitPlays++;
              const cancel = animation.cancel;
              animation.cancel = function() {
                window.portraitCancels++;
                return cancel.call(this);
              };
            }
            return animation;
          };
        })();""")
    page.route("**/config.js", lambda route: route.fulfill(
        content_type="application/javascript",
        body='globalThis.PORTFOLIO_CONFIG={profilePhoto:"assets/test-portrait.png"};',
    ))
    page.route("**" + asset, lambda route: route.fulfill(content_type="image/png", body=swatch))
    page.goto(base + start)
    return page, errors, requests


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=args.chromium, args=["--no-sandbox"])
    for width in (390, 1280):
        for motion, missing in (("reduce", False), ("no-preference", True)):
            page, errors, requests = portrait_page(browser, width, motion, missing)
            frame = page.locator("#profile-portrait")
            expect(frame.locator("img[alt='Yejju Sathya Sai']")).to_be_visible()
            expect(page.locator("#about").get_by_role("button", name="Animate Yejju Sathya Sai’s portrait")).to_have_count(0, timeout=1500)
            assert requests.count(asset) == 1 and not errors, (requests, errors)
            page.close()

        page, errors, requests = portrait_page(browser, width, start="#portfolio")
        assert asset not in requests
        page.evaluate("location.hash = '#about'")
        frame = page.locator("#profile-portrait")
        action = frame.get_by_role("button", name="Animate Yejju Sathya Sai’s portrait")
        expect(action).to_be_visible()
        action.press("Enter")
        expect(action).to_be_focused()
        assert page.evaluate("portraitPlays") == 1
        page.emulate_media(reduced_motion="reduce")
        expect(page.locator("#about").get_by_role("button", name="Animate Yejju Sathya Sai’s portrait")).to_have_count(0)
        expect(frame.locator("img")).to_be_focused()
        assert page.evaluate("portraitCancels") == 1
        expect(frame.locator("img[alt='Yejju Sathya Sai']")).to_be_visible()
        page.emulate_media(reduced_motion="no-preference")
        expect(action).to_be_visible()
        (action.tap if width == 390 else action.click)()
        assert page.evaluate("portraitPlays") == 2
        assert requests.count(asset) == 1 and not errors, (requests, errors)
        page.close()
    browser.close()
    print("About portrait stays readable with reduced motion or unavailable animation and animates when enabled")
