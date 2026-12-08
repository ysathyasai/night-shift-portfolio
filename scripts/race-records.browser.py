"""The Signal Run board refreshes course records when revisited in the same tab."""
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
    context = browser.new_context(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
    board_page, other = context.new_page(), context.new_page()
    errors = []
    board_page.on("pageerror", lambda error: errors.append(str(error)))
    board_page.goto(base + "#lookout")
    board_page.get_by_role("button", name="Load race courses").tap()
    rows = board_page.locator("#race-options .race-course-meta")
    expect(rows).to_have_count(2, timeout=20000)
    expect(rows.nth(0)).to_contain_text("No best time yet")
    other.goto(base + "#portfolio")
    other.evaluate("""() => {
       localStorage.setItem("nightshift.signal-run.best.v1.sprint",
         JSON.stringify({ms:7000,splits:[1000,2000,3000,4000,5000,6000,7000]}));
    }""")

    board_page.get_by_role("link", name="Close station").tap()
    expect(board_page.locator("#lookout")).to_be_hidden()
    board_page.evaluate("location.hash='#lookout'")
    expect(rows.nth(0)).to_contain_text("Best 0:07.00")
    expect(rows.nth(1)).to_contain_text("No best time yet")
    expect(board_page.locator("#race-hud")).to_be_hidden()
    assert not errors, errors
    browser.close()
    print("Signal Run board reads the latest saved sprint best when revisited")
