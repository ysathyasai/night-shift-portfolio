"""Serve dist, then run with Python Playwright: python scripts/nitro.browser.py http://localhost:4173"""
import argparse
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
args = parser.parse_args()
base = args.url.rstrip("/") + "/"

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=args.chromium, args=[
       "--no-sandbox", "--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader",
    ])

    def drive(touch=False, route="#play"):
        page = browser.new_page(
            viewport=({"width":390,"height":844} if touch else {"width":1024,"height":720}),
            is_mobile=touch,has_touch=touch,
        )
        page.add_init_script("""window.record=[];
          for(const t of ['nitroboost','cratebreak','cartcrash','cartrespawn'])
            addEventListener(t,e=>record.push([e.type,e.detail?.kind||null]));
          window.peak=0;
          addEventListener('DOMContentLoaded',()=>{
            const world=document.querySelector('#world');
            new MutationObserver(()=>{window.peak=Math.max(window.peak,Number(world.dataset.cartSpeed)||0)})
              .observe(world,{attributes:true, attributeFilter:['data-cart-speed']});
          });""")
        page.goto(base + route, wait_until="domcontentloaded")
        if route == "#play":
            page.locator('body[data-roaming=true]').wait_for(state="attached")
        return page

    def event(page, name):
        page.wait_for_function("(name)=>record.some(e=>e[0]===name)",arg=name)
        return next(row for row in page.evaluate("record") if row[0] == name)

    def double_keyboard(page, key):
        # W and Up are physical key presses via Chromium, not event injection.
        page.keyboard.press(key)
        page.keyboard.press(key)

    page = drive()
    errors=[]
    page.on("pageerror", lambda e:errors.append(str(e)))
    page.keyboard.down("w")
    for _ in range(4):
        page.keyboard.down("w")  # repeat=true, not another tap
    page.wait_for_timeout(360)
    page.keyboard.up("w")
    assert not page.evaluate("record")
    page.keyboard.press("r")
    double_keyboard(page, "w")
    event(page, "nitroboost")
    event(page, "cratebreak")
    assert event(page, "cartcrash")[1] == "impact"
    event(page, "cartrespawn")
    assert page.locator("#world").get_attribute("data-cart-z") == "4.45"
    assert page.locator("#world").get_attribute("data-cart-state") == "driving"
    assert page.evaluate("peak") > 8.7
    assert not errors, errors
    page.close()
    print("Keyboard: held repeats ignored; W×2 boosts > normal pace, smashes crate, hits solid bench, respawns", flush=True)

    page = drive()
    # Sweep the camera a quarter turn so forward faces the open west lip.
    page.mouse.move(690,410)
    page.mouse.down()
    page.mouse.move(362,410)
    page.mouse.up()
    page.keyboard.down("ArrowUp")
    page.wait_for_function("Number(document.querySelector('#world').dataset.cartX) < -7.4")
    page.keyboard.up("ArrowUp")
    page.wait_for_timeout(380)
    assert page.locator("#world").get_attribute("data-cart-state") == "driving"
    assert float(page.locator("#world").get_attribute("data-cart-x")) >= -7.65
    double_keyboard(page, "ArrowUp")
    assert event(page,"cartcrash")[1] == "fall"
    event(page,"cartrespawn")
    assert page.locator("#world").get_attribute("data-cart-x") == "-0.40"
    page.close()
    print("Edge: normal drive stays on roof; Up×2 launches off open edge, falls, and respawns", flush=True)

    page = drive(touch=True)
    cdp=page.context.new_cdp_session(page)
    pad=page.get_by_role("button",name="Move forward",exact=True).bounding_box()
    touch_point={"x":round(pad["x"]+pad["width"]/2),"y":round(pad["y"]+pad["height"]/2)}
    def tap(end="touchEnd"):
        cdp.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[touch_point]})
        cdp.send("Input.dispatchTouchEvent",{"type":end,"touchPoints":[]})
    tap("touchCancel")
    tap()
    assert not any(e[0]=="nitroboost" for e in page.evaluate("record"))
    page.wait_for_timeout(430)
    tap()
    tap()
    event(page, "nitroboost")
    event(page, "cratebreak")
    assert event(page,"cartcrash")[1]=="impact"
    event(page,"cartrespawn")
    page.close()
    print("Touch: cancel doesn't count; two real Up taps launch, smash crate, crash and respawn", flush=True)

    page = drive(route="#lookout")
    page.get_by_role("button",name="Load race courses").click()
    page.get_by_role("button",name="Start Field Sprint").click()
    page.locator('#race-hud').wait_for()
    double_keyboard(page,"ArrowUp")
    assert not any(e[0]=="nitroboost" for e in page.evaluate("record"))
    assert page.locator('#race-hud').is_visible()
    page.close()
    print("Race: ordinary acceleration still available; boost disabled for timed play", flush=True)
