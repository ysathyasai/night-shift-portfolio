"""Optional Playwright smoke test: serve dist, then pass its URL and Chromium binary."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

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
        expect(page.locator('#arrival-film')).to_be_hidden(timeout=5000)

    for width, height, touch in [(1280, 800, False), (390, 844, True), (320, 640, True), (740, 390, True)]:
        page = browser.new_page(viewport={"width": width, "height": height}, has_touch=touch, is_mobile=touch)
        errors, sent = [], []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("request", lambda r: sent.append(r.url))
        page.goto(base, wait_until="domcontentloaded")
        expect(page.locator(".garage-welcome")).to_be_visible()
        expect(page.get_by_role("heading", name="Yejju Sathya Sai", exact=True)).to_be_visible()
        expect(page).to_have_title("Yejju Sathya Sai")

        work_cta = page.locator(".garage-welcome").get_by_role("link", name="View my work")
        expect(work_cta).to_have_css("text-shadow", "none")
        assert work_cta.bounding_box()["y"] + work_cta.bounding_box()["height"] <= height - 12
        assert not any("three.module" in url or "world.mjs" in url for url in sent), sent
        assert not any(any(css in u for css in ("workbench.css", "maker.css", "journey.css", "chess-play.css")) for u in sent), sent
        expect(page.locator("#sound-toggle")).to_have_attribute("aria-pressed", "false")
        page.get_by_role("button", name="Start engine", exact=True).click()
        ready(page)
        expect(page.locator("#sound-toggle")).to_have_attribute("aria-pressed", "true")

        expect(page.locator(".garage-welcome")).to_be_hidden()
        expect(page.get_by_role("link", name="Skip to StudyHub")).to_have_count(0)
        expect(page.get_by_role("group", name="Workshop controls")).to_be_visible()
        expect(page.get_by_role("button", name="Enter Workbench")).to_be_enabled()
        if touch:
            expect(page.get_by_role("group", name="Move the cart")).to_be_visible()
        else:
            lights = page.locator("#headlights")
            expect(lights).to_have_accessible_name("Lights on")
            lights.click()
            expect(lights).to_have_accessible_name("Lights off")
            expect(lights).to_have_attribute("aria-pressed", "false")
            lights.click()
            expect(lights).to_have_attribute("aria-pressed", "true")
        assert page.locator('#world').get_attribute("data-camera") == "middle"
        assert page.locator("#world").get_attribute("data-overview") == "local"
        assert "Sound on" in page.locator("#sound-toggle").text_content()
        assert not any(any(dep in url for dep in ("city.mjs", "shore.mjs", "race-overlay.mjs", "workbench.mjs", "studyhub-tools", "chess-engine")) for url in sent), sent

        nav = page.locator(".retro-rail")
        dock = page.get_by_role("button", name="Menu", exact=True)
        expect(dock).to_have_attribute("aria-expanded", "false")
        expect(nav).to_be_hidden()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        mast = page.locator(".mast").bounding_box()
        menu_button = dock.bounding_box()
        assert menu_button["y"] >= mast["y"] and menu_button["y"] + menu_button["height"] <= mast["y"] + mast["height"]
        expect(page.locator(".mast .wordmark")).to_be_hidden()
        assert abs(mast["width"] - menu_button["width"]) <= 1
        assert 0 <= menu_button["x"] and menu_button["x"] + menu_button["width"] <= width
        assert page.locator(".mast").evaluate(
            "(el) => getComputedStyle(el).backgroundColor === 'rgba(0, 0, 0, 0)' && getComputedStyle(el).borderBottomWidth === '0px'"
        )

        if args.screenshots:
            args.screenshots.mkdir(exist_ok=True, parents=True)
            page.screenshot(path=str(args.screenshots / f"garage-{width}.png"), timeout=15000)
        if touch:
            dock.tap()
        else:
            dock.hover()
        expect(dock).to_have_attribute("aria-expanded", "true")
        expect(nav).to_be_visible()
        for label in ["Projects", "About", "Contact", "Static portfolio", "3D garage"]:
            assert nav.get_by_role("link", name=label, exact=True).is_visible()
        assert nav.get_by_role("link", name="3D garage", exact=True).get_attribute("aria-current") == "true"
        panel = nav.bounding_box()
        assert panel["x"] >= 0 and panel["x"] + panel["width"] <= width + 1
        assert panel["y"] + panel["height"] <= height + 1
        heights = [(a.inner_text(),a.bounding_box()["height"]) for a in nav.get_by_role("link").all()]
        assert all(h >= 43.9 for _, h in heights), heights
        if args.screenshots:
            page.screenshot(path=str(args.screenshots / f"menu-{width}.png"), timeout=15000)
        if touch:
            dock.tap()
        else:
            page.mouse.move(10, 200)
        expect(dock).to_have_attribute("aria-expanded", "false")

        def open_menu():
            if dock.get_attribute("aria-expanded") != "true":
                dock.tap() if touch else dock.click()
            expect(nav).to_be_visible()

        drive = page.locator("#world")
        before = float(drive.get_attribute("data-cart-z"))
        if touch:
            pad = page.get_by_role("button", name="Move forward", exact=True).bounding_box()
            x, y = [round(pad[a] + pad[b] / 2) for a, b in [("x", "width"), ("y", "height")]]
            cdp = page.context.new_cdp_session(page)
            cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
        else:
            page.keyboard.down("w")
        try:
            page.wait_for_function(
                "(x)=> Number(document.querySelector('#world').dataset.cartZ) < x - 0.10",
                arg=before, polling=50, timeout=7000,
            )
        finally:
            if touch:
                cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
                cdp.detach()
            else:
                page.keyboard.up("w")
        if not touch:
            page.keyboard.press("c")
            assert drive.get_attribute("data-camera") == "close"
            page.keyboard.press("c")
            assert drive.get_attribute("data-camera") == "high"
            page.keyboard.press("c")
            assert drive.get_attribute("data-camera") == "middle"
        else:
            picker = page.get_by_role("combobox", name="Camera view")
            for option in ("high", "close", "middle"):
                page.get_by_role("button", name="Options", exact=True).tap()
                expect(picker).to_be_visible()
                if args.screenshots and option == "high":
                    page.screenshot(path=str(args.screenshots / f"camera-picker-{width}.png"))
                picker.select_option(option)
                expect(drive).to_have_attribute("data-camera",option)
                expect(picker).to_be_hidden()
            if width == 390:
                # Rotation crosses the 760px breakpoint while the pointer stays coarse.
                page.set_viewport_size({"width": height, "height": width})
                expect(page.locator("#drive-extra")).to_be_hidden()
                expect(page.locator("#tour-mobile")).to_be_visible()
                assert page.locator("#world-use").bounding_box()["height"] >= 44
                page.locator("#drive-options").tap()
                expect(page.locator("#tour-control")).to_be_hidden()
                expect(picker).to_have_value("middle")
                page.locator("#drive-options").tap()
                page.locator("#orbit-reset").tap()
                page.get_by_role("button", name="Close map").tap()
                expect(page.locator("#district-map")).to_be_hidden()
                page.set_viewport_size({"width": width, "height": height})

        open_menu()
        nav.get_by_role("link", name="AI Terminal").click()
        terminal = page.locator("#chat")
        expect(terminal.get_by_role("heading", name="AI Terminal")).to_be_visible()
        expect(terminal.get_by_role("textbox", name="Your question")).to_be_visible()
        assert not page.locator("#portfolio-chat").is_visible()
        page.get_by_role("link", name="Close station").click()
        ready(page)

        open_menu()
        expect(nav.get_by_role("link", name="StudyHub", exact=True)).to_have_count(0)
        nav.get_by_role("link", name="Projects", exact=True).click()
        drawer = page.locator("#drawer")
        drawer.get_by_role("heading", name="StudyHub", exact=True).wait_for()
        drawer.locator(".wb-casefile#project-studyhub").wait_for()
        assert any("workbench.css" in u for u in sent), sent
        assert page.url.endswith("#projects")
        assert drawer.get_by_role("button", name="Ask the portfolio").is_visible()
        page.go_back(wait_until="domcontentloaded")
        ready(page)
        assert float(drive.get_attribute("data-cart-z")) < before
        page.go_forward(wait_until="domcontentloaded")
        assert page.url.endswith("#projects")
        drawer.get_by_role("link", name="Close station").click()
        ready(page)
        assert page.url.endswith("#play")
        assert float(drive.get_attribute("data-cart-z")) < before
        open_menu()
        nav.get_by_role("link", name="Static portfolio", exact=True).click()
        page.locator('#home').wait_for()
        assert page.url.endswith("#portfolio")
        assert not page.locator('#world').is_visible()
        expect(page.get_by_role("link", name="Yejju Sathya Sai, portfolio home", exact=True)).to_be_visible()
        page.go_back(wait_until="domcontentloaded")
        ready(page)
        assert not errors, errors
        print(f"{width}×{height}: welcome → garage, input, three cameras, single menu, case study, AI Terminal and history passed", flush=True)
        page.close()

    page = browser.new_page(viewport={"width":390,"height":780})
    page.goto(base+"#portfolio")
    trigger = page.get_by_role("button",name="Menu",exact=True)
    for _ in range(6):
        if page.evaluate("document.activeElement.matches('.retro-menu')"):
            break
        page.keyboard.press("Tab")
    assert page.evaluate("document.activeElement.matches('.retro-menu')")
    expect(trigger).to_have_attribute("aria-expanded","true")
    page.keyboard.press("Tab")
    assert page.evaluate("document.activeElement.id === 'garage-view-link'")
    page.keyboard.press("Escape")
    expect(trigger).to_have_attribute("aria-expanded","false")
    assert page.evaluate("document.activeElement.matches('.retro-menu')")
    page.close()
    print("Keyboard menu focus, Tab navigation, and Escape return passed",flush=True)

    audio_page = browser.new_page(viewport={"width":1280,"height":800})
    audio_page.goto(base)
    expect(audio_page.locator("#sound-toggle")).to_have_attribute("aria-pressed","false")
    audio_page.get_by_role("button",name="Start engine",exact=True).click()
    ready(audio_page)
    expect(audio_page.locator("#sound-toggle")).to_have_attribute("aria-pressed","true")
    audio_page.locator("#sound-toggle").click()
    expect(audio_page.locator("#sound-toggle")).to_have_attribute("aria-pressed","false")
    audio_page.goto(base)
    audio_page.get_by_role("button",name="Start engine",exact=True).click()
    ready(audio_page)
    expect(audio_page.locator("#sound-toggle")).to_have_attribute("aria-pressed","false")
    audio_page.locator("#sound-toggle").click()
    expect(audio_page.locator("#sound-toggle")).to_have_attribute("aria-pressed","true")
    audio_page.goto(base+"#portfolio")
    expect(audio_page.locator("#sound-toggle")).to_have_attribute("aria-pressed","false")
    audio_page.goto(base+"#play")
    ready(audio_page)
    expect(audio_page.locator("#sound-toggle")).to_have_attribute("aria-pressed","false")
    audio_page.keyboard.press("w")
    expect(audio_page.locator("#sound-toggle")).to_have_attribute("aria-pressed","true")
    audio_page.close()
    print("Audio waits for a gesture, remembers mute, and stops on leaving the garage",flush=True)

    for suffix in ["#projects/studyhub", "#about", "#contact", "#chat", "#lookout", "#portfolio"]:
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

    for route, selector, styles in (
        ("projects/studyhub", "#projects .wb-shell", ("workbench.css",)),
        ("journey", "#journey-mount .jy-manifest", ("journey.css",)),
        ("pocket", "#pocket .maker-panel", ("maker.css",)),
        ("chess", "#chess .ch-live-board", ("maker.css", "chess-play.css")),
    ):
        page = browser.new_page()
        page.goto(base + "#" + route, wait_until="load")
        expect(page.locator(selector).first).to_be_visible()
        loaded = page.evaluate("Array.from(document.styleSheets, sheet=>sheet.href).filter(Boolean)")
        assert all(any(name in href for href in loaded) for name in styles), (route, loaded)
        page.close()
    print("Exhibit styles stay off the welcome page and load on direct routes", flush=True)

    for width, height in [(1280, 800), (820, 900), (390, 844), (320, 640)]:
        page = browser.new_page(viewport={"width":width,"height":height},has_touch=width<800,is_mobile=width<800)
        requested=[]
        page.on("request",lambda request: requested.append(request.url))
        page.goto(base+"#portfolio",wait_until="load")
        intro=page.locator(".folio-intro-copy")
        promo=page.locator("#play-promo")
        grid=page.locator("#selected-work")
        expect(intro.get_by_role("heading",name="Yejju Sathya Sai")).to_be_visible()
        expect(promo.get_by_role("heading",name="Take the night shift.")).to_be_visible()
        expect(promo.locator("a[href='#play']")).to_be_visible()
        expect(page.locator(".folio-work-grid > .folio-work-item")).to_have_count(4)
        assert grid.locator(".folio-work-item h3 a").evaluate_all("(links)=>links.map(link=>link.hash)") == [
            "#projects/studyhub", "#projects/termux", "#projects/impactvault", "#projects/chess",
        ]
        assert not intro.get_by_text("StudyHub", exact=True).count()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        intro_rect,promo_rect,grid_rect=intro.bounding_box(),promo.bounding_box(),grid.bounding_box()
        if width>=820:
            assert promo_rect["x"]>=intro_rect["x"]+intro_rect["width"]-2
        else:
            assert promo_rect["y"]>=intro_rect["y"]+intro_rect["height"]-2
        assert grid_rect["y"]>=promo_rect["y"]+promo_rect["height"]-2
        assert not any("world.mjs" in u or "/vendor/three" in u for u in requested)
        grid.locator("a[href='#projects/studyhub']").click()
        expect(page.locator("#drawer").get_by_role("heading",name="StudyHub",exact=True)).to_be_visible()
        assert page.url.endswith("#projects/studyhub")
        page.close()
    print("Static visual and four project peers verified at desktop, tablet and narrow touch widths",flush=True)

    phase = browser.new_page(viewport={"width":390,"height":844},has_touch=True,is_mobile=True)
    phase.goto(base+"#portfolio")
    expect(phase.locator("#sound-toggle")).to_have_attribute("aria-pressed","false")
    phase.locator("#play-promo a[href='#play']").tap()
    ready(phase)
    expect(phase.locator("#sound-toggle")).to_have_attribute("aria-pressed","true")
    phase.close()
    print("Static garage CTA starts audio with a real touch gesture",flush=True)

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
        if protector in ["missing WebGL", "blocked engine"]:
            page.get_by_role("button", name="Start engine", exact=True).click()
        page.locator("#home").wait_for()
        page.locator("#selected-work a[href='#projects/studyhub']").wait_for()
        if protector in ["reduced motion", "Save-Data", "reduced data"]:
            assert not any("world.mjs" in u for u in sent)
            page.get_by_role("button",name="Menu",exact=True).click()
            page.get_by_role("link",name="3D garage",exact=True).click()
            ready(page)
        else:
            assert page.locator("#garage-load-status").is_visible()
            expect(page.locator("#sound-toggle")).to_have_attribute("aria-pressed", "false")
            page.get_by_role("button",name="Menu",exact=True).click()
            assert not page.locator("#garage-view-link").is_visible()
            page.locator("#selected-work a[href='#projects/studyhub']").click()
            page.locator("#drawer .wb-casefile#project-studyhub").wait_for()
        print(f"{protector}: fallback + links passed", flush=True)
        page.close()
    browser.close()
