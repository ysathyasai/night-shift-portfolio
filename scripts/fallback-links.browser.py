"""Follow the public deep links with JS disabled or the Workbench module blocked."""
import argparse
from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
args = parser.parse_args()
base = args.url.rstrip("/") + "/"

cases = {
    "projects/studyhub": "StudyHub",
    "projects/night-shift": "Night Shift",
    "projects/termux": "Termux Guide",
    "projects/impactvault": "ImpactVault",
    "projects/chess": "Terminal Chess",
    "projects/archive": "Repository index",
    "writing/local-ai": "Local AI on an Android phone",
    "writing/chess": "Building terminal chess in Python",
    "writing/dsa": "Starting my DSA journey",
}

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=args.chromium, args=["--no-sandbox"])
    for width, height in [(1280, 800), (390, 844)]:
        page = browser.new_page(java_script_enabled=False, viewport={"width": width, "height": height})
        for route, title in cases.items():
            page.goto(base + "#" + route, wait_until="load")
            target = page.locator(f'[id="{route}"]')
            expect(target).to_contain_text(title)
            box = target.bounding_box()
            assert box and 0 <= box["y"] < height, (route, box)
        page.goto(base + "#portfolio", wait_until="load")
        card = page.locator('.folio a[href="#projects/chess"]')
        card.click()
        expect(page).to_have_url(base + "#projects/chess")
        expect(page.locator('[id="projects/chess"]')).to_be_in_viewport()
        page.goto(base + "#pocket", wait_until="load")
        note = page.locator('#pocket a[href="#writing/local-ai"]')
        note.click()
        expect(page).to_have_url(base + "#writing/local-ai")
        summary = page.locator('[id="writing/local-ai"]')
        expect(summary).to_be_in_viewport()
        summary.click()
        expect(page.locator("#note-local-ai")).to_have_attribute("open", "")
        page.close()

    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
    page.route("**/workbench.mjs?*", lambda route: route.abort())
    page.goto(base + "#portfolio", wait_until="domcontentloaded")
    expect(page.locator(".folio")).to_be_visible()
    page.locator('.folio a[href="#projects/chess"]').click()
    expect(page.locator("#project-chess")).to_be_visible()
    expect(page.locator('[id="projects/chess"]')).to_be_in_viewport()
    page.goto(base + "#projects/archive", wait_until="domcontentloaded")
    expect(page.locator("#project-archive")).to_be_in_viewport()
    page.goto(base + "#writing/chess", wait_until="domcontentloaded")
    expect(page.locator("#note-chess")).to_have_attribute("open", "")
    expect(page.locator("#note-chess")).to_be_in_viewport()
    browser.close()
    print("Desktop and mobile native deep links, article disclosure and blocked Workbench route passed")
