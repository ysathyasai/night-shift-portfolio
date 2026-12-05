"""Reproduce delayed Wayfinder completion across map and station navigation."""
import argparse
from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
args = parser.parse_args()
base = args.url.rstrip("/") + "/"

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=args.chromium, args=[
        "--no-sandbox", "--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader",
    ])

    def start(touch=False, fail=False):
        page = browser.new_page(viewport={"width": 390 if touch else 1280, "height": 844},
                                has_touch=touch, is_mobile=touch)
        def gate_import(route):
            response = route.fetch()
            prefix = "await new Promise(resolve=>{window.finishTestRoute=resolve});\n"
            end = "window.testRouteModuleSettled=true;\n"
            if fail:
                end += "throw Error('simulated failed Wayfinder load');\n"
            route.fulfill(response=response, body=prefix + end + response.text())

        page.route("**/route-guide.mjs?*", gate_import)
        page.goto(base + "#play", wait_until="domcontentloaded")
        expect(page.locator("body")).to_have_attribute("data-roaming", "true", timeout=20000)
        expect(page.locator("#arrival-film")).to_be_hidden(timeout=7000)
        return page

    def controls(page):
        return (page.get_by_role("button", name="Open district map", include_hidden=True),
                page.get_by_role("region", name="District map"),
                page.get_by_role("region", name="Driving directions"))

    def request(page, target="pocket"):
        page.get_by_label("Drive to a stop").select_option(target)
        page.get_by_role("button", name="Set route", exact=True).click()
        page.wait_for_function("typeof window.finishTestRoute === 'function'")

    def release(page):
        page.evaluate("window.finishTestRoute()")
        page.wait_for_function("window.testRouteModuleSettled")
        # Let the import's completion/failure callback and next paint run.
        page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))")

    page = start()
    map_button, district, hud = controls(page)
    map_button.click()
    request(page)
    page.keyboard.press("Escape")
    release(page)
    expect(map_button).to_be_focused()
    expect(map_button).to_have_attribute("aria-expanded", "false")
    expect(hud).to_be_hidden()
    map_button.click()
    page.get_by_label("Drive to a stop").select_option("about")
    district.get_by_role("button", name="Set route", exact=True).click()
    expect(hud).to_contain_text("Observatory")
    page.close()

    page = start(touch=True)
    map_button, district, hud = controls(page)
    map_button.tap()
    request(page)
    district.get_by_role("button", name="Close map").tap()
    map_button.tap()
    page.get_by_label("Drive to a stop").select_option("about")
    next_request = district.get_by_role("button", name="Set route", exact=True)
    expect(next_request).to_be_enabled()
    next_request.tap()
    release(page)
    expect(hud).to_contain_text("Observatory")
    page.close()

    page = start(fail=True)
    map_button, district, hud = controls(page)
    map_button.click()
    request(page)
    district.get_by_role("link", name="Workbench", exact=True).click()
    close = page.get_by_role("link", name="Close station")
    expect(close).to_be_visible()
    release(page)
    expect(map_button).to_have_attribute("aria-expanded", "false")
    assert page.locator("#route-error").get_attribute("hidden") is not None
    close.click()
    expect(page.locator("body")).to_have_attribute("data-roaming", "true")
    expect(district).to_be_hidden()
    map_button.click()
    page.get_by_role("button", name="Set route", exact=True).click()
    expect(page.locator("#route-error")).to_contain_text("Couldn’t load Wayfinder")
    expect(page.get_by_role("button", name="Set route", exact=True)).to_be_enabled()
    expect(hud).to_be_hidden()
    browser.close()
    print("Delayed Wayfinder: Escape cancels, touch keeps latest request, station ignores old failure.")
