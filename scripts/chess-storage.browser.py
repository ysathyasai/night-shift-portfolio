"""Two shared-storage tabs must not silently replace each other's chess game."""
import argparse
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
args = parser.parse_args()
url = args.url.rstrip("/") + "/#chess"
key = "nightshift-chess-game-v1"


def square(page, coord):
    return page.locator(f'[data-ch-square="{coord}"]')


def move(page, *coords):
    for coord in coords:
        square(page, coord).tap()


def pgn(page):
    with page.expect_download() as file:
        page.get_by_role("button", name="Download PGN", exact=True).tap()
    return Path(file.value.path()).read_text()


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=args.chromium, args=["--no-sandbox"])
    options = {"viewport": {"width": 390, "height": 844}, "has_touch": True,
               "is_mobile": True, "accept_downloads": True}
    context = browser.new_context(**options)
    a, stale = context.new_page(), context.new_page()
    for page in (a, stale):
        page.goto(url)
        expect(square(page, "e2")).to_have_accessible_name("e2, White pawn")

    move(a, "e2", "e4", "e7", "e5")
    move(stale, "d2", "d4")
    expect(square(stale, "d4")).to_have_accessible_name("d4, White pawn")
    assert stale.evaluate("(key) => localStorage.getItem(key)", key) == '["e2e4","e7e5"]', "stale tab overwrote the newer save"
    expect(stale.locator("#ch-save-status")).to_contain_text("Another tab changed the saved game")
    assert "1. d4 *" in pgn(stale)
    stale.get_by_role("button", name="Undo", exact=True).tap()
    expect(square(stale, "d2")).to_have_accessible_name("d2, White pawn")
    move(stale, "c2", "c4")
    stale.get_by_role("button", name="New game", exact=True).tap()
    stale.get_by_role("button", name="Start new game", exact=True).tap()
    expect(stale.locator("#ch-save-status")).to_contain_text("This board wasn’t saved")

    restored = context.new_page()
    restored.goto(url)
    expect(square(restored, "e4")).to_have_accessible_name("e4, White pawn")
    expect(square(restored, "e5")).to_have_accessible_name("e5, Black pawn")
    expect(square(restored, "d4")).to_have_accessible_name("d4, empty")
    assert "1. e4 e5 *" in pgn(restored)
    move(a, "g1", "f3")
    restored.reload()
    expect(square(restored, "f3")).to_have_accessible_name("f3, White knight")
    context.close()

    for method in ("getItem", "setItem"):
        context = browser.new_context(**options)
        context.add_init_script(f"""
          const original = Storage.prototype.{method};
          Storage.prototype.{method} = function (key, ...values) {{
            if (key === "{key}") throw new Error("Storage fixture");
            return original.call(this, key, ...values);
          }};
        """)
        page = context.new_page()
        page.goto(url)
        move(page, "e2", "e4")
        expect(square(page, "e4")).to_have_accessible_name("e4, White pawn")
        expect(page.locator("#ch-save-status")).to_contain_text("This board couldn’t be saved")
        assert "1. e4 *" in pgn(page)
        context.close()
    browser.close()
    print("Chess: newer resume survives a stale move, undo and reset; PGN works without storage")
