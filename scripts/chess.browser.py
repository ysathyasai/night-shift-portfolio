"""Exercise the live Chess Arcade from touch and keyboard in Chromium."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
args = parser.parse_args()
url = args.url.rstrip("/") + "/#chess"
opening = ["a2a4", "h7h5", "a4a5", "h5h4", "a5a6", "h4h3", "a6b7", "h3g2"]

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=args.chromium, args=["--no-sandbox"])
    for width, height in ((1280, 800), (390, 844), (320, 640)):
        touch = width < 760
        page = browser.new_page(viewport={"width": width, "height": height},
                                has_touch=touch, is_mobile=touch)
        errors, requests = [], []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("request", lambda request: requests.append(request.url))
        page.goto(url, wait_until="domcontentloaded")
        root = page.locator("#live-chess")
        board = root.get_by_role("group", name="Chess board")
        status = root.locator("#ch-live-status")
        sq = lambda pos: board.locator(f"[data-ch-square='{pos}']")
        btn = lambda name: root.get_by_role("button", name=name, exact=True)
        expect(board.locator("[data-ch-square]")).to_have_count(64)
        assert board.bounding_box()["width"] <= width
        assert page.locator("#drawer-body").evaluate("(d) => d.scrollWidth <= d.clientWidth + 1")
        expect(board.locator("[tabindex='0']")).to_have_count(1)

        # Count board label writes as a proxy for complete board refreshes.
        board.evaluate("""b => {
          window.chessLabelWrites = 0;
          const original = Element.prototype.setAttribute;
          Element.prototype.setAttribute = function(name, value) {
            if (name === 'aria-label' && b.contains(this) && this.matches('[data-ch-square]'))
              ++window.chessLabelWrites;
            return original.call(this, name, value);
          };
        }""")
        activate = lambda locator: locator.tap() if touch else locator.click()
        if touch:
            activate(sq("e2"))
        else:
            sq("e2").focus()
            page.keyboard.press("Enter")
        expect(sq("e4")).to_have_accessible_name("e4, empty, legal destination")
        select_writes = page.evaluate("window.chessLabelWrites")
        activate(sq("d4"))
        expect(status).to_contain_text("not a legal destination")
        expect(sq("d4")).to_have_attribute("tabindex", "0")
        page.evaluate("window.chessLabelWrites = 0")
        if touch:
            activate(sq("e4"))
        else:
            page.keyboard.press("ArrowRight")
            expect(sq("e4")).to_be_focused()
            assert page.evaluate("window.chessLabelWrites") == 0
            page.keyboard.press("Enter")
        expect(status).to_have_text("Black to move.")
        expect(sq("e4")).to_have_accessible_name("e4, White pawn")
        move_writes = page.evaluate("window.chessLabelWrites")

        activate(btn("New game"))
        confirm = root.get_by_role("group", name="Confirm new game")
        expect(confirm).to_be_visible()
        expect(btn("Keep playing")).to_be_focused()
        if touch:
            activate(btn("Keep playing"))
        else:
            page.keyboard.press("Escape")
        expect(confirm).to_be_hidden(timeout=1500)
        expect(btn("New game")).to_be_focused()
        expect(sq("e4")).to_be_visible()
        assert select_writes == move_writes == 64, (select_writes, move_writes)

        page.reload(wait_until="domcontentloaded")
        expect(status).to_have_text("Game restored. Black to move.")
        activate(btn("Flip board"))
        expect(board.locator("[data-ch-square]").first).to_have_attribute("data-ch-square", "h1")
        with page.expect_download() as downloaded:
            activate(btn("Download PGN"))
        assert downloaded.value.suggested_filename == "night-shift-chess.pgn"
        assert "1. e4" in Path(downloaded.value.path()).read_text()
        activate(btn("Undo"))
        expect(status).to_contain_text("Undid e4")
        expect(sq("e2")).to_have_accessible_name("e2, White pawn")

        page.evaluate("(opening) => localStorage.setItem('nightshift-chess-game-v1', opening)", json.dumps(opening))
        page.reload(wait_until="domcontentloaded")
        activate(sq("b7"))
        activate(sq("a8"))
        queen = root.get_by_role("button", name="Queen", exact=True)
        expect(queen).to_be_focused()
        if touch:
            activate(btn("Cancel"))
        else:
            page.keyboard.press("Escape")
        expect(sq("a8")).to_be_focused()
        expect(sq("b7")).to_have_accessible_name("b7, White pawn")
        activate(sq("b7"))
        activate(sq("a8"))
        activate(btn("Knight"))
        expect(sq("a8")).to_have_accessible_name("a8, White knight")
        activate(btn("New game"))
        activate(btn("Start new game"))
        expect(status).to_have_text("White to move.")
        expect(sq("e2")).to_be_focused()
        expect(btn("Undo")).to_be_disabled()
        assert not errors, errors
        assert not any("world.mjs" in u or "/vendor/three" in u for u in requests), requests
        print(f"{width}×{height}: moves, one board refresh, cancel, restore, PGN and promotion passed", flush=True)
        page.close()
    browser.close()
