"""Check the skip/cancel path and one compact Menu in a locally served build."""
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
    for width, height, touch in [(1920, 910, False), (320, 640, True)]:
        page = browser.new_page(viewport={"width": width, "height": height}, has_touch=touch, is_mobile=touch)
        pending = []
        page.route("**/world.mjs?*", lambda route: pending.append(route))
        page.goto(base, wait_until="domcontentloaded")
        expect(page.locator(".garage-welcome")).to_be_visible()
        page.get_by_role("button", name="Start engine", exact=True).click()
        film = page.locator("#arrival-film")
        expect(film).to_have_attribute("data-phase", "loading")
        expect(film).to_be_visible()
        expect(page.locator(".garage-welcome")).to_be_hidden()
        menu = page.get_by_role("button", name="Menu", exact=True)
        mast = page.locator(".mast").bounding_box()
        btn = menu.bounding_box()
        assert btn["y"] >= mast["y"] and btn["y"] + btn["height"] <= mast["y"] + mast["height"]
        if touch:
            menu.tap()
        else:
            menu.hover()
        nav = page.get_by_role("navigation", name="Portfolio navigation")
        expect(nav).to_be_visible()
        expect(nav.get_by_role("link", name="AI Terminal")).to_be_visible()
        nav.get_by_role("link", name="Projects", exact=True).click()
        expect(page.locator("#drawer")).to_be_visible()
        expect(film).to_be_hidden()
        assert len(pending) == 1
        pending.pop().continue_()
        page.get_by_role("link", name="Close station").click()
        expect(page.locator("body")).to_have_attribute("data-roaming", "true", timeout=15000)
        expect(film).to_be_hidden()
        expect(page.locator(".garage-welcome")).to_be_hidden()
        page.close()

    for skip in (True, False):
        page = browser.new_page()
        pending = []
        page.route("**/world.mjs?*", lambda route: pending.append(route))
        page.goto(base, wait_until="domcontentloaded")
        expect(page.locator(".garage-welcome")).to_be_visible()
        page.get_by_role("button", name="Start engine", exact=True).click()
        film = page.locator("#arrival-film")
        expect(film).to_have_attribute("data-phase", "loading")
        if skip:
            page.get_by_role("button", name="Skip reveal").click()
            expect(film).to_be_hidden()
        while not pending:
            page.wait_for_timeout(25)
        pending.pop().continue_()
        expect(page.locator("body")).to_have_attribute("data-roaming","true", timeout=15000)
        if not skip and film.is_visible():
            expect(page.locator(".garage-welcome")).to_be_hidden()
        expect(film).to_be_hidden()
        expect(page.locator(".garage-welcome")).to_be_hidden()
        page.close()
    print("Original reveal: natural finish, immediate skip, delayed-engine navigation and Menu bounds pass.")
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
    page.add_init_script("""
      window.firstGarageDraw = null;
      const getContext = HTMLCanvasElement.prototype.getContext;
      const seen = new WeakSet();
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        const ctx = getContext.call(this, type, ...args);
        if (type === "webgl2" && ctx && !seen.has(ctx)) {
          seen.add(ctx);
          const clear = ctx.clear;
          ctx.clear = function(...values) {
            const world = document.querySelector("#world");
            if (world?.contains(ctx.canvas) && window.firstGarageDraw === null) {
              window.firstGarageDraw = {
                roaming: document.body.dataset.roaming,
                camera: world.dataset.camera,
              };
            }
            return clear.apply(this, values);
          };
        }
        return ctx;
      };
    """)
    page.goto(base, wait_until="domcontentloaded")
    assert page.evaluate("window.firstGarageDraw") is None
    page.get_by_role("button", name="Start engine", exact=True).tap()
    page.wait_for_function("window.firstGarageDraw !== null")
    assert page.evaluate("window.firstGarageDraw") == {"roaming": "true", "camera": "middle"}
    expect(page.locator("#arrival-film")).to_be_hidden()
    page.close()
    print("First garage draw uses the playing camera; no hidden overview is submitted.")
