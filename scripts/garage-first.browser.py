"""Optional Playwright smoke test: serve dist, then pass its URL and Chromium binary."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url", help="Page URL for the served dist entry point")
parser.add_argument("--chromium", help="Custom Chromium binary")
parser.add_argument("--screenshots", type=Path)
args = parser.parse_args()
base = args.url.rstrip("/") + "/"

with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path=args.chromium,
        args=["--no-sandbox", "--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"],
    )

    def ready(page):
        page.locator('body[data-roaming="true"]').wait_for(state="attached", timeout=20000)

    for width, height, touch in [(1280, 800, False), (390, 844, True), (320, 640, True), (740, 390, True)]:
        page = browser.new_page(viewport={"width": width, "height": height}, has_touch=touch, is_mobile=touch)
        errors, sent = [], []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("request", lambda r: sent.append(r.url))
        page.goto(base, wait_until="domcontentloaded")
        ready(page)
        assert page.evaluate("document.activeElement === document.body")
        assert page.locator('#world').get_attribute("data-camera") == "high"
        assert page.locator("#world").get_attribute("data-overview") == "local"
        assert "Sound off" in page.locator("#sound-toggle").text_content()
        assert not any(any(dep in url for dep in ("city.mjs", "shore.mjs", "race-overlay.mjs", "workbench.mjs", "studyhub-tools", "chess-engine")) for url in sent), sent

        nav = page.get_by_role("navigation", name="Portfolio", exact=True)
        for label in ["Projects", "About", "Contact", "Portfolio view"]:
            assert nav.get_by_role("link", name=label, exact=True).is_visible()
        switch = page.locator("#view-switch")
        dock = page.get_by_role("button", name="Station menu")
        switch_box, dock_box = switch.bounding_box(), dock.bounding_box()
        assert switch_box["x"] + switch_box["width"] <= dock_box["x"] + .5, (switch_box, dock_box)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        if args.screenshots:
            args.screenshots.mkdir(exist_ok=True, parents=True)
            page.screenshot(path=str(args.screenshots / f"garage-{width}.png"), timeout=15000)

        drive = page.locator("#world")
        before = float(drive.get_attribute("data-cart-z"))
        if touch:
            pad = page.get_by_role("button", name="Move forward", exact=True).bounding_box()
            x, y = [round(pad[a] + pad[b] / 2) for a, b in [("x", "width"), ("y", "height")]]
            cdp = page.context.new_cdp_session(page)
            cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
            page.wait_for_timeout(300)
            cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        else:
            page.keyboard.down("w")
            page.wait_for_timeout(300)
            page.keyboard.up("w")
        page.wait_for_function("(x)=> Number(document.querySelector('#world').dataset.cartZ) < x - 0.10", arg=before)
        if not touch:
            page.keyboard.press("c")
            assert drive.get_attribute("data-camera") == "close"
            page.keyboard.press("c")
            assert drive.get_attribute("data-camera") == "high"

        launch = page.locator(".garage-welcome").get_by_role("button", name="Ask the portfolio")
        launch.click()
        dialog = page.get_by_role("dialog", name="Ask the portfolio")
        assert dialog.is_visible() and page.evaluate("document.activeElement.id") == "chat-close"
        box = dialog.bounding_box()
        assert box["x"] >= 0 and box["y"] >= 0 and box["x"] + box["width"] <= width and box["y"] + box["height"] <= height
        dialog.get_by_role("button", name="Close", exact=True).click()
        assert not dialog.is_visible()
        assert page.evaluate("document.activeElement.matches('[data-chat-launch]')")

        page.get_by_role("link", name="StudyHub case study").click()
        drawer = page.locator("#drawer")
        drawer.get_by_role("heading", name="StudyHub", exact=True).wait_for()
        drawer.locator(".wb-casefile#project-studyhub").wait_for()
        assert page.url.endswith("#projects/studyhub")
        assert drawer.get_by_role("button", name="Ask the portfolio").is_visible()
        page.go_back(wait_until="domcontentloaded")
        ready(page)
        assert float(drive.get_attribute("data-cart-z")) < before
        page.go_forward(wait_until="domcontentloaded")
        assert page.url.endswith("#projects/studyhub")
        drawer.get_by_role("link", name="Close station").click()
        ready(page)
        assert page.url.endswith("#play")
        assert float(drive.get_attribute("data-cart-z")) < before
        switch.click()
        page.locator('#home').wait_for()
        assert page.url.endswith("#portfolio")
        assert not page.locator('#world').is_visible()
        page.go_back(wait_until="domcontentloaded")
        ready(page)
        assert not errors, errors
        print(f"{width}×{height}: auto garage, input, high camera, one-tap case study, modal and history passed", flush=True)
        page.close()

    for suffix in ["#projects/studyhub", "#about", "#contact", "#lookout", "#portfolio"]:
        page = browser.new_page()
        sent = []
        page.on("request", lambda r: sent.append(r.url))
        page.goto(base + suffix)
        page.wait_for_timeout(150)
        assert not any("world.mjs" in u or "/vendor/three" in u or "/race-overlay" in u for u in sent), sent
        if suffix == "#projects/studyhub":
            page.locator("#drawer .wb-casefile#project-studyhub").wait_for()
            page.get_by_role("link", name="Close station").click()
            assert page.url.endswith("#portfolio")
        elif suffix == "#lookout":
            page.get_by_role("button",name="Load race courses").click()
            page.get_by_role("button",name="Start Field Sprint").click()
            ready(page)
            assert page.locator("#race-hud").is_visible()
            page.get_by_role("button",name="Exit to race board").click()
            page.locator('#lookout').wait_for()
        page.close()
    print("Cold project, about, contact, race and portfolio deep links avoid 3D; explicit race launch passed", flush=True)

    for protector in ["reduced motion", "Save-Data", "reduced data", "missing WebGL", "blocked engine"]:
        page = browser.new_page(reduced_motion="reduce" if protector == "reduced motion" else "no-preference")
        sent = []
        page.on("request", lambda r: sent.append(r.url))
        if protector == "Save-Data":
            page.add_init_script("Object.defineProperty(Navigator.prototype,'connection',{get:()=>({saveData:true})});")
        if protector == "reduced data":
            page.add_init_script("""const original=window.matchMedia;window.matchMedia=query=>
              query.includes('prefers-reduced-data')?{matches:true,addEventListener(){}}:original.call(window,query);""")
        if protector == "missing WebGL":
            page.add_init_script("""const original=HTMLCanvasElement.prototype.getContext;
              HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:original.call(this,type,...args)};""")
        if protector == "blocked engine":
            page.route("**/world.mjs?*", lambda route: route.abort())
        page.goto(base)
        page.locator("#home").wait_for()
        page.get_by_role("link",name="Read the StudyHub case study").wait_for()
        if protector in ["reduced motion", "Save-Data", "reduced data"]:
            assert not any("world.mjs" in u for u in sent)
            page.locator("#view-switch").click()
            ready(page)
        else:
            assert page.locator("#garage-load-status").is_visible()
            assert not page.locator("#view-switch").is_visible()
            page.get_by_role("link",name="Read the StudyHub case study").click()
            page.locator("#drawer .wb-casefile#project-studyhub").wait_for()
        print(f"{protector}: fallback + links passed", flush=True)
        page.close()
    browser.close()
