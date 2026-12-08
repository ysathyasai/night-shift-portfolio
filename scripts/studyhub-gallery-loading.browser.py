"""StudyHub evidence is still available, without downloading it for other case routes."""
import argparse
from urllib.parse import urlparse
from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
args = parser.parse_args()
base = args.url.rstrip("/") + "/"
assets = {"studyhub-dashboard.webp", "studyhub-tools.webp"}


def scene(browser, width, *, block_workbench=False, javascript=True):
    page = browser.new_page(viewport={"width": width, "height": 844}, is_mobile=width < 760,
                            has_touch=width < 760, java_script_enabled=javascript)
    page.route("https://api.github.com/users/ysathyasai/repos?**", lambda route: route.fulfill(
        json=[{"name": "fixture-repo"}], headers={"Access-Control-Allow-Origin": "*"},
    ))
    if block_workbench:
        page.route("**/workbench.mjs?*", lambda route: route.abort())
    images = set()

    def request(event):
        name = urlparse(event.url).path.rsplit("/", 1)[-1]
        if name in assets:
            images.add(name)

    page.on("request", request)
    return page, images


def check_gallery(gallery):
    expect(gallery).to_be_visible()
    pictures = gallery.get_by_role("img")
    expect(pictures).to_have_count(2)
    for picture in pictures.all():
        picture.scroll_into_view_if_needed()
        assert picture.evaluate("image => image.decode().then(() => image.naturalWidth)") == 960
    links = gallery.get_by_role("link", name="View full", exact=False).all()
    assert {link.get_attribute("href") for link in links} == {"assets/" + name for name in assets}


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=args.chromium, args=["--no-sandbox"])
    for width in (390, 1280):
        for slug, title in (("archive", None), ("night-shift", "Night Shift"), ("termux", "Termux Guide")):
            page, images = scene(browser, width)
            page.goto(base + "#projects/" + slug)
            if title is None:
                expect(page.locator("#repo-list").get_by_role("link", name="fixture-repo")).to_be_visible()
            else:
                expect(page.locator(".wb-case").get_by_role("heading", name=title, exact=True)).to_be_visible()
            page.wait_for_load_state("networkidle")
            assert not images, (width, slug, images)

            if title is None:
                page.get_by_role("button", name="Featured work", exact=False).click()
                expect(page).to_have_url(base + "#projects/studyhub")
            else:
                page.get_by_role("button", name="StudyHub", exact=True).click()
            check_gallery(page.locator(".wb-case .studyhub-gallery"))
            assert images == assets
            page.close()

    for width in (390, 1280):
        page, images = scene(browser, width, block_workbench=True)
        page.goto(base + "#projects/chess", wait_until="networkidle")
        expect(page.locator('[id="projects/chess"]')).to_be_in_viewport()
        gallery = page.locator(".studyhub-case .studyhub-gallery")
        assert not images, (width, "blocked Chess fallback", images)
        expect(gallery).to_be_hidden()
        page.evaluate("location.hash = '#projects/studyhub'")
        check_gallery(gallery)
        assert images == assets
        page.evaluate("location.hash = '#projects/chess'")
        expect(gallery).to_be_hidden()
        expect(page.locator('[id="projects/chess"]')).to_be_in_viewport()
        page.close()

        page, images = scene(browser, width)
        pending = []
        page.route("**/workbench.mjs?*", lambda route: pending.append(route))
        with page.expect_request("**/workbench.mjs?*"):
            page.goto(base + "#projects/termux", wait_until="domcontentloaded")
        expect(page.locator('[id="projects/termux"]')).to_be_in_viewport()
        page.evaluate("location.hash = '#projects/chess'")
        expect(page.locator('[id="projects/chess"]')).to_be_in_viewport()
        gallery = page.locator(".studyhub-case .studyhub-gallery")
        expect(gallery).to_be_hidden()
        with page.expect_event("requestfailed", lambda request: urlparse(request.url).path == "/workbench.mjs"):
            pending.pop().abort()
        page.wait_for_load_state("networkidle")
        assert not images, (width, "late failure after switching to Chess", images)
        expect(gallery).to_be_hidden()
        page.close()

    for path, block, javascript in (
        ("#projects", False, True),
        ("#projects/studyhub", False, True),
        ("#projects/studyhub", True, True),
        ("#projects/studyhub", False, False),
    ):
        page, images = scene(browser, 390, block_workbench=block, javascript=javascript)
        page.goto(base + path)
        selector = ".wb-case .studyhub-gallery" if javascript and not block else ".studyhub-case .studyhub-gallery"
        check_gallery(page.locator(selector))
        assert images == assets
        page.close()
    browser.close()
    print("StudyHub screenshots load only where intended, including blocked or delayed Workbench imports")
