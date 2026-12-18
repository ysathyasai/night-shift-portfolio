"""Serve dist, then run with Python Playwright: python scripts/nitro.browser.py http://localhost:4173"""
import argparse
from pathlib import Path
from time import time
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
parser.add_argument("--screenshots", type=Path)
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
          for(const t of ['nitroboost','cratebreak','cartcrash','cartrespawn','cartreset'])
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
    work = page.evaluate("""async () => {
      const world=document.querySelector('#world'), surface=world.querySelector('canvas');
      let writes=0, rays=0;
      const observer=new MutationObserver(records=>{ writes+=records.length; });
      observer.observe(world,{attributes:true,attributeFilter:['data-overview']});
      observer.observe(document.querySelector('#markers'),{subtree:true,attributes:true,attributeFilter:['hidden']});
      // Same settled view painted repeatedly should not rewrite its stable attributes.
      for(let i=0;i<3;i++)dispatchEvent(new Event('nightshift:start-drive'));
      await Promise.resolve();
      observer.disconnect();
      const {Raycaster}=await import('./vendor/three.module.min.js'), proto=Raycaster.prototype;
      const pick=proto.intersectObjects;
      proto.intersectObjects=function(...args){rays++;return pick.apply(this,args);};
      try {
        for(let i=0;i<100;i++)surface.dispatchEvent(new PointerEvent('pointermove',
          {pointerType:'mouse',clientX:440+i,clientY:250}));
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        return {writes,rays};
      }finally{proto.intersectObjects=pick;}
    }""")
    assert work == {"writes":0,"rays":1}, work
    print("Performance: zero redundant stationary overlay writes; 100 hover events coalesce to one raycast",flush=True)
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
    world=page.locator("#world")
    stopped_at=(world.get_attribute("data-cart-x"),world.get_attribute("data-cart-z"))
    assert world.get_attribute("data-cart-state") == "crashed"
    resets=page.evaluate("record.filter(e=>e[0]==='cartreset').length")
    page.keyboard.down("d")
    page.wait_for_timeout(1450)
    page.keyboard.up("d")
    assert world.get_attribute("data-cart-state") == "crashed"
    assert (world.get_attribute("data-cart-x"),world.get_attribute("data-cart-z")) == stopped_at
    assert not page.evaluate("record.some(e=>e[0]==='cartrespawn')")
    if args.screenshots:
        args.screenshots.mkdir(exist_ok=True,parents=True)
        page.screenshot(path=str(args.screenshots / "desktop-wreck.png"))
    page.locator('a[data-marker="projects"]').click()
    page.get_by_role("link",name="Close station").click()
    page.locator('body[data-roaming=true]').wait_for(state="attached")
    assert world.get_attribute("data-cart-state") == "crashed"
    page.keyboard.press("r")
    page.wait_for_function("(n)=>record.filter(e=>e[0]==='cartreset').length===n+1",arg=resets)
    assert world.get_attribute("data-cart-z") == "4.45"
    assert world.get_attribute("data-cart-state") == "driving"
    assert page.evaluate("peak") > 8.7
    assert not errors, errors
    page.close()
    print("Keyboard: W×2 boosts and breaks a crate. Impact stays wrecked and immobilized after 1.45s and across panels; R restores", flush=True)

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
    assert page.locator("#world").get_attribute("data-cart-state") == "falling"
    event(page,"cartrespawn")
    assert not page.evaluate("record.some(e=>e[0]==='cartreset')")
    assert page.locator("#world").get_attribute("data-cart-x") == "-0.40"
    page.close()
    print("Edge: normal drive stays on roof; Up×2 launches off open edge, falls, and respawns", flush=True)

    page = drive(touch=True)
    cdp=page.context.new_cdp_session(page)
    pad=page.get_by_role("button",name="Move forward",exact=True).bounding_box()
    touch_point={"x":round(pad["x"]+pad["width"]/2),"y":round(pad["y"]+pad["height"]/2)}
    def tap(at, end="touchEnd"):
        cdp.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[touch_point],"timestamp":at})
        cdp.send("Input.dispatchTouchEvent",{"type":end,"touchPoints":[],"timestamp":at+.075})
    start = time() - .3
    tap(start, "touchCancel")
    tap(start + .19)
    assert not any(e[0]=="nitroboost" for e in page.evaluate("record"))
    # Start in front of the crate even if the renderer lagged during cancellation.
    page.locator("#cart-reset").tap()
    resets=page.evaluate("record.filter(e=>e[0]==='cartreset').length")
    # Two 75 ms taps, 190 ms apart. Deliver the second late to model a busy frame.
    start = time() - .3
    tap(start)
    page.wait_for_timeout(430)
    tap(start + .19)
    event(page, "nitroboost")
    event(page, "cratebreak")
    assert event(page,"cartcrash")[1]=="impact"
    page.wait_for_timeout(1450)
    assert page.locator("#world").get_attribute("data-cart-state") == "crashed"
    assert not page.evaluate("record.some(e=>e[0]==='cartrespawn')")
    if args.screenshots:
        page.screenshot(path=str(args.screenshots / "touch-wreck.png"))
    page.get_by_role("button",name="Recover truck",exact=True).tap()
    page.wait_for_function("(n)=>record.filter(e=>e[0]==='cartreset').length===n+1",arg=resets)
    assert page.locator("#world").get_attribute("data-cart-z") == "4.45"
    assert page.locator("#world").get_attribute("data-cart-state") == "driving"
    page.close()
    print("Touch cancellation, delayed double-tap, persistent impact and recovery passed", flush=True)

    page = drive(route="#lookout")
    page.get_by_role("button",name="Load race courses").click()
    page.get_by_role("button",name="Start Field Sprint").click()
    page.locator('#race-hud').wait_for()
    double_keyboard(page,"ArrowUp")
    assert not any(e[0]=="nitroboost" for e in page.evaluate("record"))
    assert page.locator('#race-hud').is_visible()
    page.close()
    print("Race: ordinary acceleration still available; boost disabled for timed play", flush=True)
