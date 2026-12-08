"""Exercise keyboard pagination without requesting a real GitHub repository list."""
import argparse
from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
args = parser.parse_args()
url = args.url.rstrip("/") + "/#projects/archive"
fixtures = [
    {"name": f"fixture-{i:02}", "language": "JavaScript", "fork": i % 2 == 1}
    for i in range(19, 0, -1)
]


def opened(browser, *, touch=False):
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=touch, is_mobile=touch)
    traffic, errors = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))

    def repositories(route):
        traffic.append(route.request.method)
        route.fulfill(json=fixtures, headers={"Access-Control-Allow-Origin": "*"})

    page.route("https://api.github.com/users/ysathyasai/repos?**", repositories)
    page.goto(url)
    rows = page.locator("#repo-list li:visible a")
    more = page.get_by_role("button", name="Show more repositories")
    expect(rows).to_have_count(8)
    return page, rows, more, traffic, errors


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=args.chromium, args=["--no-sandbox"])
    page, rows, more, traffic, errors = opened(browser)
    page.locator(".wb-repo-sort").select_option("az")
    expect(rows.first).to_have_text("fixture-01")
    rows.last.focus()
    page.keyboard.press("Tab")
    expect(more).to_be_focused()
    page.keyboard.press("Enter")
    expect(rows).to_have_count(16)
    expect(rows.nth(8)).to_have_text("fixture-09")
    expect(rows.nth(8)).to_be_focused(timeout=1500)
    page.keyboard.press("Tab")
    expect(rows.nth(9)).to_be_focused()
    rows.last.focus()
    page.keyboard.press("Tab")
    expect(more).to_be_focused()
    page.keyboard.press("Space")
    expect(rows).to_have_count(19)
    expect(more).to_be_hidden()
    expect(rows.nth(16)).to_be_focused()
    page.keyboard.press("Tab")
    expect(rows.nth(17)).to_be_focused()

    page.locator(".wb-repo-kind").select_option("forks")
    expect(rows).to_have_count(8)
    more.press("Enter")
    expect(rows).to_have_count(10)
    expect(rows.nth(8)).to_have_text("fixture-17")
    expect(rows.nth(8)).to_be_focused()
    assert traffic == ["GET"] and not errors, (traffic, errors)
    page.close()

    page, rows, more, traffic, errors = opened(browser, touch=True)
    more.tap()
    expect(rows).to_have_count(16)
    expect(more).to_be_visible()
    expect(rows.nth(8)).not_to_be_focused()
    assert traffic == ["GET"] and not errors, (traffic, errors)
    browser.close()
    print("Archive: keyboard focus enters each new batch; sort, filters and touch paging still work")
