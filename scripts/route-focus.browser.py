"""Dismiss the route picker from its destination and return to the control used."""
import argparse
from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
args = parser.parse_args()
url = args.url.rstrip("/") + "/#play"

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=args.chromium, args=[
        "--no-sandbox", "--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader",
    ])
    for width in (1280, 390):
        touch = width < 760
        page = browser.new_page(viewport={"width": width, "height": 844}, has_touch=touch, is_mobile=touch)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(url, wait_until="domcontentloaded")
        expect(page.locator("body")).to_have_attribute("data-roaming", "true", timeout=20000)
        expect(page.locator("#arrival-film")).to_be_hidden(timeout=7000)
        options, trigger = page.locator("#drive-options"), page.locator("#route-picker-open")
        map_button, panel = page.locator("#orbit-reset"), page.locator("#district-map")
        select = panel.get_by_label("Drive to a stop")
        close = panel.get_by_role("button", name="Close map")
        origin = options if touch else trigger

        def open_picker():
            if touch:
                options.tap()
            trigger.press("Enter")
            expect(select).to_be_focused()

        open_picker()
        page.keyboard.press("Escape")
        expect(panel).to_be_hidden(timeout=1500)
        expect(origin).to_be_focused()
        expect(map_button).to_have_attribute("aria-expanded", "false")
        if touch:
            expect(options).to_have_attribute("aria-expanded", "false")

        open_picker()
        (close.tap if touch else close.click)()
        expect(origin).to_be_focused()
        expect(panel).to_be_hidden()

        map_button.press("Enter")
        expect(panel).to_be_visible()
        select.focus()
        page.keyboard.press("Escape")
        expect(panel).to_be_hidden()
        expect(map_button).to_be_focused()
        assert not errors, errors
        page.close()
    browser.close()
    print("Route picker: Escape and Close restore desktop, narrow Options, and Map focus")
