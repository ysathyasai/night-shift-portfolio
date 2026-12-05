"""Check lazy routing and shore load while sharing one road module in Chromium."""
import argparse
import re
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
parser.add_argument("--copies", default=1, type=int, help="Use 3 to measure the old build")
args = parser.parse_args()
base = args.url.rstrip("/") + "/"

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=args.chromium, args=[
        "--no-sandbox", "--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader",
    ])
    phone = {"viewport": {"width": 390, "height": 844}, "is_mobile": True, "has_touch": True}
    reader = browser.new_page(**phone)
    read_requests = []
    reader.on("request", lambda request: read_requests.append(request.url))
    reader.goto(base + "#projects/night-shift", wait_until="load")
    expect(reader.get_by_role("link", name="Inspect the route planner")).to_be_visible()
    assert not any(urlsplit(url).path.endswith(("/world.mjs", "/roam.mjs", "/three.module.min.js"))
                   for url in read_requests), read_requests
    reader.close()

    page = browser.new_page(**phone)
    requests, errors = [], []
    page.on("request", lambda request: requests.append(urlsplit(request.url)))
    page.on("pageerror", lambda error: errors.append(str(error)))

    def start_by_the_shore(route):
        # Only move the test's parking spot to the Radio lane. Keep physics and imports intact.
        response = route.fetch()
        body = response.text()
        original = "const pos={...START}, velocity="
        assert body.count(original) == 1
        route.fulfill(response=response, body=body.replace(original, "const pos={x:29.7,z:4.15}, velocity=", 1))

    page.route("**/world.mjs?*", start_by_the_shore)
    hits = lambda file: [entry for entry in requests if entry.path.endswith("/" + file)]
    page.goto(base + "#play", wait_until="domcontentloaded")
    expect(page.locator("body")).to_have_attribute("data-roaming", "true", timeout=20000)
    expect(page.locator("#arrival-film")).to_be_hidden(timeout=7000)
    assert len(hits("roam.mjs")) == 1
    assert not any(hits(name) for name in ("shore.mjs", "wayfind.mjs", "route-guide.mjs"))

    page.get_by_role("button", name="Open district map").tap()
    district_map = page.get_by_role("region", name="District map")
    expect(district_map).to_be_visible()
    page.get_by_label("Drive to a stop").select_option("lakeside")
    district_map.get_by_role("button", name="Set route", exact=True).tap()
    hud = page.get_by_role("region", name="Driving directions")
    expect(hud).to_contain_text("Lakeside Yard")
    expect(hud).to_contain_text(re.compile(r"\d+ m to go"))
    expect(district_map).to_be_hidden()
    expect(page.locator("#guide-map-route")).not_to_have_attribute("points", "")
    assert len(hits("wayfind.mjs")) == 1 and not hits("shore.mjs")

    page.locator("[data-drive='back']").tap()
    expect(page.locator("#world")).to_have_attribute("data-shore", "ready")
    assert len(hits("shore.mjs")) == 1
    page.get_by_role("button", name="Clear driving route").tap()
    expect(hud).to_be_hidden()
    expect(page.locator("#guide-map-route")).to_have_attribute("points", "")
    assert not errors, errors
    page.wait_for_function("""(count) => performance.getEntriesByType('resource')
      .filter(e => new URL(e.name).pathname.endsWith('/roam.mjs') && e.decodedBodySize > 0).length >= count""",
                           arg=args.copies)
    sizes = page.evaluate("""() => performance.getEntriesByType('resource')
      .filter(e => new URL(e.name).pathname.endsWith('/roam.mjs')).map(e => e.decodedBodySize)""")
    assert len(hits("roam.mjs")) == len(sizes) == args.copies, (hits("roam.mjs"), sizes)
    print(f"390×844 touch: routing and shore stay lazy; {len(sizes)} road requests, {sum(sizes):,} decoded bytes", flush=True)
    browser.close()
