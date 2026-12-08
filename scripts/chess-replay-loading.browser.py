"""Keep the folded replay out of the live chess startup and test its own paths."""
import argparse
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
args = parser.parse_args()
base = args.url.rstrip("/") + "/"


def load_fixture(browser, width, *, blocked=None):
    page = browser.new_page(viewport={"width": width, "height": 844}, has_touch=width < 760, is_mobile=width < 760)
    requests = []
    page.on("request", lambda event: requests.append(urlparse(event.url).path))
    if blocked:
        page.route(blocked, lambda route: route.abort())
    return page, requests


def solve(page, replay):
    expect(replay.locator("#chess-board tr")).to_have_count(8)
    replay.locator("#chess-hint").click()
    expect(replay.locator("#chess-status")).to_contain_text("Qh4#")
    replay.locator("#chess-san").fill("Qh4#")
    replay.get_by_role("button", name="Play", exact=True).click()
    expect(replay.locator("#chess-pgn")).to_contain_text("Qh4#")
    with page.expect_download() as downloaded:
        replay.get_by_role("button", name="Download PGN").click()
    assert "Qh4#" in Path(downloaded.value.path()).read_text()
    replay.locator("#chess-undo").click()
    expect(replay.locator("#chess-pgn")).not_to_contain_text("Qh4#")


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=args.chromium, args=["--no-sandbox"])
    for width in (390, 1280):
        page, requests = load_fixture(browser, width)
        page.goto(base + "#chess")
        expect(page.locator("[data-ch-square]")).to_have_count(64)
        replay = page.locator("details.chess-replay")
        page.wait_for_load_state("networkidle")
        assert "/maker.mjs" not in requests, (width, "closed replay fetched maker.mjs")
        expect(replay.locator("#chess-board tr")).to_have_count(0)
        summary = replay.locator("summary")
        if width < 760:
            summary.tap()
        else:
            summary.press("Enter")
        solve(page, replay)
        assert requests.count("/maker.mjs") == 1
        summary.click()
        summary.click()
        expect(replay.locator("#chess-board tr")).to_have_count(8)
        assert requests.count("/maker.mjs") == 1
        page.evaluate("location.hash = '#pocket'")
        pocket = page.locator("#pocket")
        pocket.locator("[data-pocket-step='1']").click()
        expect(pocket.locator("[data-pocket-step='1']")).to_have_attribute("aria-pressed", "true")
        assert requests.count("/maker.mjs") == 1
        page.close()

    page, requests = load_fixture(browser, 390, blocked="**/chess-play.mjs?*")
    page.goto(base + "#chess")
    expect(page.locator("#chess-load-status")).to_contain_text("couldn’t load")
    replay = page.locator("details.chess-replay")
    replay.locator("summary").tap()
    solve(page, replay)
    page.close()

    page, requests = load_fixture(browser, 390, blocked="**/maker.mjs?*")
    page.goto(base + "#chess")
    expect(page.locator("[data-ch-square]")).to_have_count(64)
    replay = page.locator("details.chess-replay")
    replay.locator("summary").tap()
    expect(replay.get_by_role("status")).to_contain_text("Replay couldn’t load")
    expect(replay.locator("#chess-entry")).to_be_hidden()
    expect(page.locator("[data-ch-square]")).to_have_count(64)
    page.close()

    page, requests = load_fixture(browser, 1280)
    page.goto(base + "#pocket")
    expect(page.locator("#pocket-replay")).to_have_attribute("data-ready", "true")
    expect(page.locator("#chess-board tr")).to_have_count(0)
    assert requests.count("/maker.mjs") == 1
    browser.close()
    print("Chess replay loads only when open, handles failure, and shares code with Pocket Lab")
