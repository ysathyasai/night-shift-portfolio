"""Check StudyHub's direct portfolio route in Chromium against a locally served dist."""
import argparse
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url", help="Page URL of the served dist entry point")
parser.add_argument("--chromium", help="Custom Chromium binary")
args = parser.parse_args()
base = args.url.rstrip("/") + "/"
url = base + "#projects/studyhub"

def check_evidence(case):
    source = "https://github.com/ysathyasai/StudyHub/blob/e53620ae6825f1dae29e317c0f546e87a1995b6b/lib/"
    proof = case.locator(".studyhub-proof-links a")
    assert {item.get_attribute("href") for item in proof.all()} == {
        source + "main.dart",
        source + "services/note_service.dart",
        "https://github.com/ysathyasai/StudyHub/releases/tag/StudyHub",
    }
    expect(case.get_by_text("How the notes feature works:", exact=True)).to_be_visible()
    expect(case.get_by_role("link", name="Flutter startup", exact=True)).to_be_visible()
    expect(case.get_by_role("link", name="Firestore notes", exact=True)).to_be_visible()


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=args.chromium, args=["--no-sandbox"])
    for width, height in ((1280, 800), (390, 844), (320, 640)):
        touch = width < 760
        page = browser.new_page(viewport={"width": width, "height": height},
                                has_touch=touch, is_mobile=touch)
        errors, requests = [], []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.on("request", lambda req: requests.append(req.url))
        page.goto(url, wait_until="domcontentloaded")
        case = page.locator(".wb-casefile#project-studyhub")
        expect(case.get_by_role("heading", name="StudyHub", exact=True)).to_be_visible()
        role = case.get_by_text("Key development contributor", exact=True)
        expect(role).to_be_in_viewport()
        expect(case.get_by_text("I played a major part", exact=False)).to_be_visible()
        expect(case.get_by_role("heading", name="What I documented")).to_be_visible()
        check_evidence(case)
        for link in case.locator(".studyhub-proof-links a").all():
            assert link.bounding_box()["height"] >= 44
        gallery = case.locator(".studyhub-gallery")
        gallery.scroll_into_view_if_needed()
        expect(gallery.get_by_text("App screenshots", exact=False)).to_be_visible()
        for img in gallery.get_by_role("img").all():
            img.scroll_into_view_if_needed()
            img.evaluate("img => img.decode()")
            assert img.evaluate("img => img.naturalWidth") == 960
            assert img.bounding_box()["width"] <= width
        assert page.evaluate("""() => {
          const drawer = document.querySelector('#drawer-body');
          return drawer.scrollWidth <= drawer.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth;
        }""")
        if touch:
            figures = gallery.locator("figure").all()
            assert figures[0].bounding_box()["y"] < figures[1].bounding_box()["y"]
        assert not any("world.mjs" in u or "/vendor/three" in u for u in requests), requests
        case.get_by_role("button", name="Tasks", exact=True).click()
        expect(case.get_by_text("Finish recursion exercises", exact=True)).to_be_visible()
        case.get_by_label("Finish recursion exercises").check()
        page.get_by_role("button", name="Termux Guide", exact=True).click()
        assert urlparse(page.url).fragment == "projects/termux"
        page.get_by_role("button", name="StudyHub", exact=True).click()
        assert page.url == url
        assert not errors, errors
        print(f"{width}×{height}: role, evidence, walkthrough and shareable route passed", flush=True)
        page.close()

    fallback = browser.new_page(viewport={"width": 390, "height": 844})
    fallback.route("**/workbench.mjs?*", lambda route: route.abort())
    fallback.goto(url, wait_until="domcontentloaded")
    case = fallback.locator(".studyhub-case#project-studyhub")
    expect(case.get_by_role("heading", name="StudyHub", exact=True)).to_be_visible()
    expect(case.get_by_text("Key development contributor", exact=True)).to_be_visible()
    check_evidence(case)
    print("Static case fallback passed", flush=True)
    journey = browser.new_page(viewport={"width": 390, "height": 844})
    journey.goto(base + "#journey", wait_until="domcontentloaded")
    milestone = journey.get_by_text("Development and documentation on StudyHub", exact=True)
    milestone.click()
    expect(journey.get_by_role("link", name="Read my StudyHub case study")).to_have_attribute(
        "href", "#projects/studyhub")
    expect(journey.get_by_role("link", name="Inspect the notes service")).to_have_attribute(
        "href", "https://github.com/ysathyasai/StudyHub/blob/e53620ae6825f1dae29e317c0f546e87a1995b6b/lib/services/note_service.dart")
    assert journey.get_by_role("link", name="See the team credits").count() == 0
    journey.close()
    for enhanced in (True, False):
        page = browser.new_page(viewport={"width": 320, "height": 640}, has_touch=True, is_mobile=True)
        requests = []
        page.on("request", lambda request: requests.append(request.url))
        if not enhanced:
            page.route("**/workbench.mjs?*", lambda route: route.abort())
        page.goto(base + "#projects/night-shift", wait_until="domcontentloaded")
        case = page.locator(".wb-case" if enhanced else ".night-shift-case")
        for name, path in (
            ("Inspect the route planner", "wayfind.mjs"),
            ("Inspect the garage loader", "garage-start.js"),
            ("Inspect the resolution controller", "quality.mjs"),
        ):
            link = case.get_by_role("link", name=name, exact=True)
            expect(link).to_be_visible()
            expect(link).to_have_attribute("href", f"https://github.com/ysathyasai/night-shift-portfolio/blob/main/dist/{path}")
        benchmark = case.get_by_role("link", name="Reproduce the routing benchmark")
        expect(benchmark).to_be_visible()
        expect(benchmark).to_have_attribute("href", "https://github.com/ysathyasai/night-shift-portfolio/blob/main/scripts/route-search-benchmark.mjs")
        expect(case.get_by_text("This measures search work, not load times or FPS.", exact=False)).to_be_visible()
        assert not any("world.mjs" in u or "/vendor/three" in u for u in requests), requests
        page.close()
    print("Night Shift source links work in enhanced and static cases without loading 3D", flush=True)
    browser.close()
