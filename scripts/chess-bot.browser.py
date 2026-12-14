"""Play every bot preset through the public Chess Arcade on desktop and touch."""
import argparse

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
args = parser.parse_args()

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=args.chromium, args=["--no-sandbox"])
    for width in (1280, 320):
        touch = width == 320
        page = browser.new_page(viewport={"width": width, "height": 800}, has_touch=touch, is_mobile=touch)
        requests, errors = [], []
        page.on("request", lambda request: requests.append(request.url))
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(args.url.rstrip("/") + "/#chess", wait_until="domcontentloaded")
        root = page.locator("#live-chess")
        status = root.locator("#ch-live-status")
        mode = root.get_by_label("Opponent")
        counter = root.locator(".ch-counter")
        sq = lambda pos: root.locator(f"[data-ch-square='{pos}']")
        click = lambda locator: locator.tap() if touch else locator.click()
        undo = root.get_by_role("button", name="Undo", exact=True)
        expect(mode).to_have_value("local")
        click(sq("d2"))
        click(sq("d4"))
        expect(status).to_have_text("Black to move.")
        assert not any("/vendor/chess-opponent/" in path for path in requests)
        for level in ("400", "1000", "1500", "1800"):
            mode.select_option(level)
            click(sq("e2"))
            click(sq("e4"))
            expect(counter).to_have_text("(2 half-moves)", timeout=12000)
            expect(status).to_contain_text("White to move.")
            expect(sq("e4")).to_be_focused()
            click(undo)
            expect(counter).to_have_text("")
            expect(sq("e2")).to_have_accessible_name("e2, White pawn")
        assert page.locator("#drawer-body").evaluate("(d)=>d.scrollWidth<=d.clientWidth+1")
        assert any("/vendor/chess-opponent/stockfish-19-lite-single.wasm" in path for path in requests)
        # Synchronous click and switch guarantee the reply arrives after cancellation.
        root.evaluate("""root => {
          root.querySelector('[data-ch-square="e2"]').click();
          root.querySelector('[data-ch-square="e4"]').click();
          const select = root.querySelector('#ch-mode');
          select.value='local';
          select.dispatchEvent(new Event('change'));
        }""")
        expect(status).to_have_text("Black to move.")
        expect(counter).to_have_text("(1 half-moves)")
        mode.select_option("1800")
        expect(counter).to_have_text("(2 half-moves)", timeout=12000)
        if not touch:
            # One more turn on the same worker, using the typed-move path.
            entry = root.get_by_label("Type a move")
            entry.fill("Nf3")
            entry.press("Enter")
            expect(counter).to_have_text("(4 half-moves)", timeout=12000)
            with page.expect_download() as download:
                click(root.get_by_role("button", name="Download PGN", exact=True))
            assert download.value.suggested_filename == "night-shift-chess.pgn"
        click(root.get_by_role("button", name="New game", exact=True))
        click(root.get_by_role("button", name="Start new game", exact=True))
        expect(counter).to_have_text("")
        page.reload(wait_until="domcontentloaded")
        expect(mode).to_have_value("local")
        expect(status).to_have_text("Game restored. Black to move.")
        expect(sq("d4")).to_have_accessible_name("d4, White pawn")
        assert not errors, errors
        page.close()
    page = browser.new_page()
    page.route("**/stockfish-19-lite-single.wasm", lambda route: route.abort())
    page.goto(args.url.rstrip("/") + "/#chess", wait_until="domcontentloaded")
    root = page.locator("#live-chess")
    mode = root.get_by_label("Opponent")
    mode.select_option("1800")
    root.locator("[data-ch-square=e2]").click()
    root.locator("[data-ch-square=e4]").click()
    expect(root.locator("#ch-live-status")).to_contain_text("Bot unavailable", timeout=17000)
    mode.select_option("local")
    expect(root.locator("#ch-live-status")).to_have_text("White to move.")
    browser.close()
print("All bot presets, undo, cancellation, reset and two-player resume passed on desktop and emulated mobile.")
