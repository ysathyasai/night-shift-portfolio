"""Large text must leave the welcome actions, menu links and station exits usable."""
import argparse

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
args = parser.parse_args()
base = args.url.rstrip("/") + "/"


def check_target(target):
    # tap() can scroll a clipped button into view and hide a layout regression.
    expect(target).to_be_in_viewport(ratio=.99)
    assert target.evaluate("""el => {
        const r = el.getBoundingClientRect();
        return r.height >= 44 && el.scrollWidth <= el.clientWidth + 1 &&
            el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }"""), target


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=args.chromium)
    for width, height in [(360, 780), (320, 568), (568, 320), (720, 296), (960, 600)]:
        page = browser.new_page(viewport={"width": width, "height": height},
                                is_mobile=True, has_touch=True)
        errors, requests = [], []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.on("request", lambda req: requests.append(req.url))
        page.goto(base)
        page.evaluate("document.documentElement.style.fontSize = '32px'")
        sign = page.locator(".workbench-sign")
        menu = page.locator(".retro-menu")
        for target in [sign, menu, page.locator(".garage-choices a"), page.locator("#start-driving")]:
            check_target(target)

        # Open Contact first. Its header must fit without on-demand project styles.
        menu.tap()
        expect(page.locator(".retro-rail")).to_be_visible()
        assert page.locator(".retro-rail a").evaluate_all(
            "links => links.length && links.every(a => a.scrollWidth <= a.clientWidth + 1 && a.clientHeight >= 42)"
        )
        page.locator(".retro-rail a[data-nav=contact]").tap()
        expect(page.locator("#contact")).to_be_visible()
        assert not any("workbench.css" in url for url in requests)
        close = page.get_by_role("link", name="Close station")
        check_target(close)
        assert page.locator("#drawer-body").evaluate(
            "el => el.clientHeight >= 90 && el.scrollWidth <= el.clientWidth + 1"
        ), (width, height, page.locator("#drawer-body").bounding_box())
        close.tap()
        sign.tap()
        expect(page.locator("#wb-case-title")).to_be_in_viewport(ratio=.99)
        check_target(close)
        close.tap()
        expect(sign).to_be_visible()
        assert not any("world.mjs" in url or "/vendor/three" in url for url in requests)
        assert not errors, errors
        page.close()
    browser.close()
    print("Large text leaves welcome controls, Contact, Close and the StudyHub heading accessible")
