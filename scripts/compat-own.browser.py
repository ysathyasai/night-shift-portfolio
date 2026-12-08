"""Reading routes and Dude's source links don't depend on Object.hasOwn."""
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
    for width, touch in ((390, True), (1280, False)):
        page = browser.new_page(viewport={"width": width, "height": 844}, is_mobile=touch, has_touch=touch)
        page.add_init_script("delete Object.hasOwn;")
        reqs, errors, api = [], [], []
        page.on("request", lambda req: reqs.append(urlparse(req.url).path))
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.route("**/api/portfolio-chat", lambda route: (api.append(route.request.url), route.abort()))
        page.goto(base + "#portfolio")
        expect(page.locator("#selected-work")).to_be_visible(timeout=1800)
        page.get_by_role("link", name="Read the StudyHub case study").click()
        expect(page.locator("#projects .wb-shell")).to_be_visible()
        expect(page.locator('link[href^="workbench.css"]')).to_have_count(1)

        page.goto(base + "#chess")
        expect(page.locator("[data-ch-square]")).to_have_count(64)
        expect(page.locator('link[href^="maker.css"]')).to_have_count(1)
        expect(page.locator('link[href^="chess-play.css"]')).to_have_count(1)
        page.get_by_role("button", name="Menu", exact=True).click()
        page.get_by_role("link", name="Contact", exact=True).first.click()
        expect(page.locator("#contact")).to_be_visible()

        page.goto(base + "#chat")
        station = page.locator("#chat")
        station.get_by_role("button", name="StudyHub", exact=True).click()
        expect(station.get_by_text("Dude · prewritten", exact=True)).to_be_visible()
        source = station.locator('#chat-log a[href="#projects/studyhub"]')
        expect(source).to_have_count(1)
        source.click()
        expect(page.locator("#projects .wb-shell")).to_be_visible()
        assert page.evaluate("typeof Object.hasOwn") == "undefined"

        page.goto(base + "#constructor")
        expect(page.locator("body")).to_have_attribute("data-station", "home")
        assert not {"/world.mjs", "/vendor/three.module.min.js"}.intersection(reqs), reqs
        assert not api and not errors, (api, errors)
        page.close()
    browser.close()
    print("Static, case, Chess and Dude source navigation work without Object.hasOwn")
