"""The linked-list walkthrough keeps keyboard focus in the experiment."""
import argparse
from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
args = parser.parse_args()
base = args.url.rstrip("/") + "/#field"

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=args.chromium, args=["--no-sandbox"])
    for width in (390, 1280):
        page = browser.new_page(viewport={"width": width, "height": 844})
        page.goto(base)
        target = page.locator("#field-target")
        step = page.get_by_role("button", name="Follow next")
        reset = page.get_by_role("button", name="Reset", exact=True)
        log = page.locator("#field-log[role=status]")
        for value, keys, result in (
            ("8", ("Enter",) * 3, "Found 8 after visiting 3 nodes."),
            ("11", ("Space",) * 5, "Reached null. 11 is not in this list."),
            ("3", ("Enter",), "Found 3 after visiting 1 node."),
        ):
            target.focus()
            target.select_option(value)
            expect(target).to_be_focused()
            page.keyboard.press("Tab")
            expect(step).to_be_focused()
            for index, key in enumerate(keys):
                page.keyboard.press(key)
                if index != len(keys) - 1:
                    expect(step).to_be_focused()
            expect(step).to_be_disabled()
            expect(log).to_have_text(result)
            expect(reset).to_be_focused(timeout=1500)
            page.keyboard.press("Space")
            expect(step).to_be_focused()
            expect(step).to_be_enabled()
            expect(log).to_have_text("Start at the head.")
            expect(page.locator("#field-list [data-state]")).to_have_count(0)
        page.close()

    phone = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    phone.goto(base)
    phone.locator("#field-target").select_option("3")
    phone.locator("#field-step").tap()
    expect(phone.locator("#field-log")).to_have_text("Found 3 after visiting 1 node.")
    expect(phone.locator("#field-reset")).not_to_be_focused()
    phone.locator("#field-reset").tap()
    expect(phone.locator("#field-step")).to_be_enabled()
    expect(phone.locator("#field-step")).not_to_be_focused()
    phone.get_by_role("button", name="Linux on a phone").tap()
    expect(phone.locator("#field-list")).to_be_hidden()
    expect(phone.get_by_role("link", name="Run the interactive replay at Pocket Lab")).to_be_visible()
    phone.get_by_role("button", name="Traverse a linked list").tap()
    expect(phone.locator("#field-log")).to_have_text("Start at the head.")
    browser.close()
    print("Field Lab completion and reset keep keyboard focus useful without moving touch focus")
