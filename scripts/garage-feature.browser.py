"""The featured case must be readable from the garage without starting 3D."""
import argparse

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
args = parser.parse_args()
base = args.url.rstrip("/") + "/"


def check_case(page):
    expect(page).to_have_url(base + "#projects/studyhub")
    case = page.locator(".wb-casefile#project-studyhub")
    expect(case.get_by_role("heading", name="StudyHub")).to_be_in_viewport(ratio=.99)
    expect(case.locator(".studyhub-role")).to_be_in_viewport(ratio=.99)
    assert page.locator("#drawer-body").evaluate("el => el.scrollWidth <= el.clientWidth + 1")


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=args.chromium)
    for width, height in [(1366, 768), (360, 780), (320, 568)]:
        touch = width < 760
        page = browser.new_page(viewport={"width": width, "height": height}, is_mobile=touch,
                                has_touch=touch, device_scale_factor=3 if touch else 1)
        requests, errors = [], []
        page.on("request", lambda req: requests.append(req.url))
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.goto(base)
        link = page.get_by_role("link", name="StudyHub Read case study")
        expect(link).to_be_in_viewport(ratio=.99)
        assert link.bounding_box()["height"] >= 44
        assert not any("workbench." in url for url in requests)
        link.tap() if touch else link.click()
        check_case(page)
        if touch:
            page.set_viewport_size({"width": height, "height": width})
            check_case(page)
            page.get_by_role("link", name="Close station").tap()
            link.tap()
            check_case(page)
        page.go_back()
        expect(link).to_be_visible()
        if touch:
            # Simulate twice the root text size, including the shortest landscape panel.
            page.evaluate("document.documentElement.style.fontSize = '32px'")
            if width == 320:
                page.add_style_tag(content="body { font-family: 'DejaVu Sans', system-ui; }")
            for w, h in [(height, width), (width, height)]:
                page.set_viewport_size({"width": w, "height": h})
                assert link.evaluate("el => el.scrollWidth <= el.clientWidth + 1")
                link.tap()
                title = page.locator(".wb-casefile#project-studyhub h3")
                expect(title).to_be_in_viewport(ratio=.99)
                assert page.locator(".drawer-header").evaluate("el => el.scrollWidth <= el.clientWidth + 1")
                assert page.locator("#drawer-body").evaluate("el => el.scrollWidth <= el.clientWidth + 1")
                page.get_by_role("link", name="Close station").tap()
                expect(link).to_be_visible()
        assert not any("world.mjs" in url or "/vendor/three" in url for url in requests)
        assert not errors, errors
        page.close()
    print("StudyHub opens in one action, including on rotated phones, without 3D", flush=True)

    # Exercise the real Tab order from page load, before the expanding menu.
    for mode in ("garage", "reduced", "no-js"):
        page = browser.new_page(viewport={"width": 360, "height": 780},
                                reduced_motion="reduce" if mode == "reduced" else "no-preference",
                                java_script_enabled=mode != "no-js")
        page.goto(base)
        page.keyboard.press("Tab")
        expect(page.get_by_role("link", name="Skip to projects")).to_be_focused()
        page.keyboard.press("Tab")
        shortcut = page.get_by_role("link", name="Skip to StudyHub")
        expect(shortcut).to_be_focused()
        expect(shortcut).to_be_in_viewport(ratio=.99)
        page.keyboard.press("Enter")
        expect(page).to_have_url(base + "#projects/studyhub")
        if mode != "no-js":
            expect(page.locator("#wb-case-title")).to_be_focused()
        case = page.locator("#project-studyhub")
        expect(case.get_by_role("group", name="StudyHub app screenshots")).to_be_visible()
        page.keyboard.press("Tab")
        expect(case.get_by_role("link", name="Flutter startup")).to_be_focused()
        if mode != "no-js":
            page.keyboard.press("Escape")
            expect(shortcut).to_be_focused()
        page.close()
    print("Two Tabs reach StudyHub on garage, reduced-motion and no-JavaScript entry", flush=True)

    for mode in ("ready", "delayed", "blocked"):
        page = browser.new_page()
        pending = []
        if mode == "delayed":
            page.route("**/workbench.mjs?*", lambda route: pending.append(route))
        elif mode == "blocked":
            page.route("**/workbench.mjs?*", lambda route: route.abort())
        page.goto(base)
        page.locator("#start-driving").focus()
        page.keyboard.press("Tab")
        sign = page.locator(".workbench-sign")
        expect(sign).to_be_focused()
        page.keyboard.press("Enter")
        case = page.locator("#project-studyhub")
        if mode == "ready":
            check_case(page)
            page.get_by_role("button", name="Termux Guide").click()
            page.keyboard.press("Escape")
            expect(sign).to_be_visible()
            page.locator("#start-driving").focus()
            page.keyboard.press("Tab")
            page.keyboard.press("Enter")
            check_case(page)
        else:
            expect(page.locator(".studyhub-case#project-studyhub")).to_be_visible()
        expect(case.get_by_role("heading", name="StudyHub")).to_be_focused()
        page.keyboard.press("Tab")
        proof = case.get_by_role("link", name="Flutter startup")
        expect(proof).to_be_focused()
        if mode == "delayed":
            pending[0].continue_()
            expect(page.locator(".wb-casefile#project-studyhub")).to_be_visible()
            expect(proof).to_be_focused()
            expect(proof).to_be_in_viewport()
        page.keyboard.press("Escape")
        expect(sign).to_be_focused()
        page.close()
    print("Keyboard entry, evidence and focus return work with ready, late and blocked Workbench")
    browser.close()
