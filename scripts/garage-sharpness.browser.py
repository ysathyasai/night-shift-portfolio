"""Verify parked resolution recovery with synthetic render-call samples in Chromium."""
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
    # Keep the full-detail path (width > 760), but make its software WebGL
    # framebuffer inexpensive on a shared CI runner. The samples, not its FPS,
    # are what this test controls.
    page = browser.new_page(viewport={"width": 800, "height": 480}, device_scale_factor=2)
    page.add_init_script("""Object.defineProperty(navigator, "hardwareConcurrency", {value: 8});
      Object.defineProperty(navigator, "deviceMemory", {value: 8});
      window.testRenderCost = 7;
    """)

    def control_cost(route):
        response = route.fetch()
        code = response.text()
        marker = "sample(ms,moving){"
        assert marker in code
        code = code.replace(marker, marker + "ms=window.testRenderCost;", 1)
        route.fulfill(response=response, body=code)

    page.route("**/quality.mjs*", control_cost)
    page.goto(base + "#play", wait_until="domcontentloaded")
    world = page.locator("#world")
    expect(page.locator("body")).to_have_attribute("data-roaming", "true", timeout=15000)
    expect(page.locator("#arrival-film")).to_be_hidden()
    expect(world).to_have_attribute("data-camera", "middle")
    expect(world).to_have_attribute("data-display-quality", "full")
    expect(world).to_have_attribute("data-render-scale", "1.75")
    page.evaluate("window.testRenderCost = 45")
    page.keyboard.down("w")
    try:
        page.wait_for_function(
            "Number(document.querySelector('#world').dataset.renderScale) < 1.75", timeout=12000,
        )
        page.evaluate("window.testRenderCost = 7")
    finally:
        page.keyboard.up("w")
    page.wait_for_function("Number(document.querySelector('#world').dataset.cartSpeed) === 0", timeout=15000)
    # Recovery takes 18 parked samples. Give the real draw loop time to
    # produce them on a CPU-only runner without weakening the scale check.
    expect(world).to_have_attribute("data-render-scale", "1.75", timeout=45000)
    expect(world).to_have_attribute("data-camera", "middle")
    expect(page.locator("body")).to_have_attribute("data-roaming", "true")
    browser.close()
    print("Heavy samples reduced backing scale; parked draws recovered without leaving Middle drive.")
