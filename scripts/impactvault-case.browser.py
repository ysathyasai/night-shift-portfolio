"""Team-source evidence is available on the interactive and static case routes."""
import argparse
from urllib.parse import urlparse
from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
args = parser.parse_args()
url = args.url.rstrip("/") + "/#projects/impactvault"
team = "https://github.com/Yashwanthkumar-68/ImpactVault"
contract = team + "/blob/65f335178c57fa36dc43122f4d861a47bfe3d778/contracts/contracts/ImpactVault.sol"

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=args.chromium, args=["--no-sandbox"])
    for width, mode in ((320, "enhanced"), (1280, "enhanced"), (390, "fallback"), (390, "no-js")):
        page = browser.new_page(viewport={"width": width, "height": 844}, has_touch=width < 760,
                                is_mobile=width < 760, java_script_enabled=mode != "no-js")
        traffic, errors = [], []
        page.on("request", lambda req: traffic.append(urlparse(req.url).path))
        page.on("pageerror", lambda error: errors.append(str(error)))
        if mode == "fallback":
            page.route("**/workbench.mjs?*", lambda route: route.abort())
        page.goto(url, wait_until="domcontentloaded")
        case = page.locator(".wb-casefile#project-impactvault" if mode == "enhanced" else "article.project#project-impactvault")
        expect(case.get_by_role("heading", name="ImpactVault", exact=True)).to_be_visible()
        expect(case.get_by_role("link", name="View the team source", exact=True)).to_have_attribute("href", team, timeout=1600)
        expect(case.get_by_role("link", name="Inspect the Solidity contract", exact=True)).to_have_attribute("href", contract)
        expect(case.get_by_role("link", name="Read the ImpactVault project post", exact=False)).to_be_visible()
        expect(case.get_by_role("heading", name="What the contract records")).to_be_visible()
        expect(case.get_by_text("doesn’t prove the outcome happened off-chain", exact=False)).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
        if mode == "enhanced":
            case.get_by_role("button", name="Evidence", exact=True).click()
            expect(case.get_by_role("heading", name="Submit evidence")).to_be_visible()
            expect(page.locator("#project-impactvault")).to_have_count(1)
        assert not any("world.mjs" in path or "/vendor/three" in path for path in traffic)
        assert not errors, errors
        page.close()
    browser.close()
    print("ImpactVault: enhanced, blocked-workbench and no-JavaScript cases expose the same public team evidence")
