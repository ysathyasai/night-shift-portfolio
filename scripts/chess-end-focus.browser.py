"""Keep users on a useful control after the typed move form is disabled."""
import argparse
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
args = parser.parse_args()
url = args.url.rstrip("/") + "/#chess"


def play(field, san):
    field.fill(san)
    field.press("Enter")


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=args.chromium, args=["--no-sandbox"])
    for width, moves, ending, result in (
        (390, ("f3", "e5", "g4", "Qh4#"), "checkmate", "0-1"),
        (1280, ("f3", "e5", "g4", "Qh4#"), "checkmate", "0-1"),
        (1280, ("Nf3", "Nf6", "Ng1", "Ng8") * 2, "repetition", "1/2-1/2"),
    ):
        page = browser.new_page(viewport={"width": width, "height": 844}, accept_downloads=True)
        page.goto(url)
        field = page.locator("#ch-live-notice")
        status = page.locator("#ch-live-status")
        undo = page.get_by_role("button", name="Undo", exact=True)
        pgn = page.get_by_role("button", name="Download PGN", exact=True)
        for san in moves[:-1]:
            play(field, san)
            expect(field).to_be_focused()
        play(field, moves[-1])
        expect(status).to_contain_text(ending, ignore_case=True)
        expect(field).to_be_disabled()
        expect(undo).to_be_focused(timeout=1500)
        page.keyboard.press("Tab")
        page.keyboard.press("Tab")
        expect(pgn).to_be_focused()
        with page.expect_download() as saved:
            page.keyboard.press("Enter")
        export = Path(saved.value.path()).read_text(encoding="utf-8")
        assert f'[Result "{result}"]' in export and export.rstrip().endswith(result), export
        page.keyboard.press("Shift+Tab")
        page.keyboard.press("Shift+Tab")
        expect(undo).to_be_focused()
        page.keyboard.press("Enter")
        expect(field).to_be_enabled()
        play(field, moves[-1])
        expect(status).to_contain_text(ending, ignore_case=True)
        expect(undo).to_be_focused()
        page.close()
    browser.close()
    print("Typed checkmate and repetition keep keyboard focus in Chess and retain Undo and PGN")
