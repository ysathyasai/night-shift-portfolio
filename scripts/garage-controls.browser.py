"""Exercise touch controls at normal and enlarged text sizes, including rotation."""
import argparse
from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
args = parser.parse_args()


def check_targets(controls, size):
    # Playwright scrolls before tapping. Check for clipping and overlap first.
    problems = controls.evaluate_all("""elements => elements.flatMap(el => {
        const box = el.getBoundingClientRect();
        const center = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        const label = document.createRange();
        label.selectNodeContents(el);
        const text = label.getBoundingClientRect();
        const spill = el.tagName === 'BUTTON' && (text.x < box.x - .5 || text.right > box.right + .5);
        if (!el.contains(center) || box.width < 44 || box.height < 44 || spill)
            return [el.id || el.outerHTML];
        return [];
    })""")
    assert not problems, (size, problems)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=args.chromium)
    page = browser.new_page(viewport={"width": 360, "height": 780}, has_touch=True, is_mobile=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    # On a stationary phone, allow the immediate camera and one settled frame.
    # Count actual color-buffer clears before any input or resizing.
    page.add_init_script("""{
        window.startupPaints = 0;
        const gl = WebGL2RenderingContext.prototype, clear = gl.clear;
        gl.clear = function(mask) {
            if (this.canvas.parentElement?.id === "viewport" && (mask & this.COLOR_BUFFER_BIT))
                window.startupPaints++;
            return clear.call(this, mask);
        };
    }""")
    page.goto(args.url.rstrip("/") + "/#play", wait_until="domcontentloaded")
    expect(page.locator("body")).to_have_attribute("data-roaming", "true", timeout=20000)
    expect(page.locator("#arrival-film")).to_be_hidden(timeout=7000)
    page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
    paints = page.evaluate("window.startupPaints")
    assert 1 <= paints <= 2, paints
    options = page.locator("#drive-options")
    controls = page.locator("#drive-options, .drive-bar button:visible")
    panel = page.locator("#district-map")
    select = panel.get_by_label("Drive to a stop")
    close = panel.get_by_role("button", name="Close map")
    submit = panel.get_by_role("button", name="Set route", exact=True)
    directions = page.get_by_role("region", name="Driving directions")

    for width, height in [(360, 780), (780, 360), (320, 568), (568, 320)]:
        page.set_viewport_size({"width": width, "height": height})
        for font_size in (16, 32):
            size = (width, height, font_size)
            page.evaluate("size => document.documentElement.style.fontSize = size + 'px'", font_size)
            expect(page.locator("#world")).to_have_attribute("data-camera", "middle")
            expect(controls).to_have_count(9)
            check_targets(controls, size)
            options.tap()
            expect(page.locator("#drive-camera")).to_be_visible()
            page.locator("#route-picker-open").tap()
            expect(select).to_be_focused()
            assert panel.evaluate("el => el.scrollWidth <= el.clientWidth"), size
            check_targets(panel.locator("select, #route-picker button, button[aria-label='Close map']"), size)

            if font_size == 16:
                close.tap()
                expect(options).to_be_focused()
            else:
                submit.tap()
                expect(directions).to_contain_text("Pocket Lab")
                check_targets(controls, size)
                page.get_by_role("button", name="Clear driving route").tap()
                expect(directions).to_be_hidden()
            expect(panel).to_be_hidden()

    # From the starting point a held forward arrow reaches the Workbench.
    options.tap()
    page.locator("#route-picker-open").tap()
    select.select_option("projects")
    submit.tap()
    expect(directions).to_contain_text("Workbench")
    pad = page.locator('[data-drive="forward"]').bounding_box()
    finger = {"x": pad["x"] + pad["width"] / 2, "y": pad["y"] + pad["height"] / 2}
    session = page.context.new_cdp_session(page)
    session.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [finger]})
    try:
        expect(directions).to_have_attribute("data-phase", "arrived", timeout=12000)
    finally:
        session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        session.detach()
    check_targets(directions.locator("button"), size)
    directions.get_by_role("button", name="Open stop").tap()
    expect(page.locator("#wb-case-title")).to_have_text("StudyHub")
    assert not errors, errors
    browser.close()
    print("Driving controls, map and directions fit four touch sizes at 100% and 200% text")
