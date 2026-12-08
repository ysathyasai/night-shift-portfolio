"""Check Links Yard icons without making the reading path fetch the brand catalog."""
import argparse
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
args = parser.parse_args()
base = args.url.rstrip("/") + "/"
social = "/social.mjs"

with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=args.chromium,
        args=["--no-sandbox", "--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"],
    )

    def new_page(width, *, blocked=False):
        page = browser.new_page(viewport={"width": width, "height": 844},
                                has_touch=width < 500, is_mobile=width < 500)
        requests = []
        page.on("request", lambda request: requests.append(urlsplit(request.url).path))
        if blocked:
            page.route("**/social.mjs?*", lambda route: route.abort())
        return page, requests

    def check_links(page, *, enhanced):
        links = page.locator("#links")
        expect(links.locator("[data-social]")).to_have_count(10)
        expect(links.get_by_role("link", name="GitHub", exact=False)).to_have_attribute(
            "href", "https://github.com/ysathyasai"
        )
        expect(links.get_by_role("link", name="Reddit", exact=False)).to_have_attribute(
            "href", "https://www.reddit.com/user/Y_Sathya_Sai/"
        )
        expect(links.locator(".outbound-icon svg")).to_have_count(10 if enhanced else 0)
        if not enhanced:
            expect(links.locator('[data-social="github"] .outbound-icon')).to_have_text("Gi")

    for width in (390, 1280):
        for fragment in ("", "#portfolio", "#projects/studyhub", "#field"):
            page, requests = new_page(width)
            page.goto(base + fragment, wait_until="networkidle")
            assert social not in requests, (width, fragment, requests)
            if fragment == "#portfolio":
                page.get_by_role("link", name="All profiles", exact=True).click()
                check_links(page, enhanced=True)
                assert requests.count(social) == 1
                page.evaluate("location.hash = 'portfolio'")
                expect(page.locator(".folio")).to_be_visible()
                page.evaluate("location.hash = 'links'")
                check_links(page, enhanced=True)
                assert requests.count(social) == 1
            page.close()

        page, requests = new_page(width)
        page.goto(base + "#links", wait_until="networkidle")
        check_links(page, enhanced=True)
        assert requests.count(social) == 1 and "/world.mjs" not in requests
        page.close()

    page, requests = new_page(390, blocked=True)
    page.goto(base + "#links", wait_until="networkidle")
    check_links(page, enhanced=False)
    assert requests.count(social) == 1
    page.close()

    page, requests = new_page(390)
    page.goto(base + "#play")
    expect(page.locator('body[data-roaming="true"]')).to_be_attached(timeout=20000)
    assert requests.count(social) == 1
    page.evaluate("location.hash = 'links'")
    check_links(page, enhanced=True)
    assert requests.count(social) == 1
    browser.close()
    print("No eager social module; native fallback, direct and in-page Links Yard, and shared garage download passed.")
