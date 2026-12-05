"""Check contact and on-demand archive without newer browser timeout helpers.

Every contact request is intercepted. Nothing is sent to Formspree.
"""
import argparse
from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
args = parser.parse_args()
base = args.url.rstrip("/") + "/"

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=args.chromium, args=["--no-sandbox"])
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
    errors, traffic = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("""
      AbortSignal.timeout = undefined;
      Storage.prototype.setItem = () => { throw new Error("Storage unavailable"); };
      window.fixture = { modes: {}, aborted: [], timers: new Set() };
      const send = fetch.bind(window);
      const later = setTimeout.bind(window);
      const cancel = clearTimeout.bind(window);
      window.setTimeout = (callback, ms, ...args) => {
        if (![8500, 15000].includes(ms)) return later(callback, ms, ...args);
        const id = later(() => { fixture.timers.delete(id); callback(...args); }, 250);
        fixture.timers.add(id);
        return id;
      };
      window.clearTimeout = id => { fixture.timers.delete(id); cancel(id); };
      window.fetch = (url, init) => {
        const key = url.includes("formspree.io") ? "contact" :
          url.includes("api.github.com/users/ysathyasai/repos") ? "archive" : "";
        const mode = fixture.modes[key];
        if (!mode) return send(url, init);
        const wait = () => new Promise((resolve, reject) => {
          init.signal.addEventListener("abort", () => {
            fixture.aborted.push(key);
            reject(new DOMException("Aborted", "AbortError"));
          }, {once: true});
        });
        return mode === "body" ? Promise.resolve({ok: true, json: wait}) : wait();
      };
    """)

    page.route("**/config.js", lambda route: route.fulfill(
        content_type="application/javascript",
        body='globalThis.PORTFOLIO_CONFIG = {formEndpoint:"https://formspree.io/f/testfixture"};',
    ))

    def mock_contact(route):
        req = route.request
        traffic.append(("contact", req.method))
        headers = {"Access-Control-Allow-Origin": "*"}
        if req.method != "POST":
            route.fulfill(status=405, headers=headers)
        elif "Rejected draft" in req.post_data:
            route.fulfill(status=503, json={"ok": False}, headers=headers)
        else:
            assert "Fixture message" in req.post_data
            route.fulfill(json={"ok": True}, headers=headers)

    def mock_archive(route):
        traffic.append(("archive", route.request.method))
        route.fulfill(json=[{"name": "test-repository", "language": "JavaScript"}],
                      headers={"Access-Control-Allow-Origin": "*"})

    page.route("https://formspree.io/**", mock_contact)
    page.route("https://api.github.com/users/ysathyasai/repos?**", mock_archive)

    page.goto(base + "#contact")
    assert page.evaluate("typeof AbortSignal.timeout") == "undefined"
    submit = page.locator("#contact-submit")
    message = page.locator("#contact-message")
    status = page.locator("#form-status")

    def fill(draft):
        page.locator("#contact-name").fill("Fixture")
        page.locator("#contact-email").fill("fixture@example.com")
        message.fill(draft)

    fill("Fixture message")
    submit.click()
    expect(status).to_contain_text("Message sent")
    expect(message).to_have_value("")
    fill("Rejected draft")
    submit.click()
    expect(status).to_contain_text("Your draft is still here")
    expect(message).to_have_value("Rejected draft")
    page.evaluate("fixture.modes.contact = 'body'")
    fill("Timed-out draft")
    submit.click()
    expect(status).to_contain_text("Your draft is still here")
    expect(message).to_have_value("Timed-out draft")
    expect(submit).to_be_enabled()

    page.evaluate("location.hash = '#projects'")
    archive = page.locator('[data-wb-view="archive"]')
    expect(archive).to_be_visible()
    assert traffic == [("contact", "POST"), ("contact", "POST")]
    archive.click()
    listing = page.locator("#repo-list")
    expect(listing.get_by_role("link", name="test-repository")).to_be_visible()
    page.evaluate("fixture.modes.archive = 'headers'")
    page.locator("#repo-refresh").click()
    expect(page.locator("#repo-state")).to_contain_text("Showing the last loaded list")
    expect(listing.get_by_role("link", name="test-repository")).to_be_visible()
    assert traffic == [("contact", "POST"), ("contact", "POST"), ("archive", "GET")]
    assert page.evaluate("fixture.aborted") == ["contact", "archive"]
    assert page.evaluate("fixture.timers.size") == 0
    expect(page.locator("#world")).not_to_have_attribute("data-ready", "true")
    assert not errors, errors
    browser.close()
    print("Older browser: mocked contact success, HTTP failure, body timeout, and archive warm fallback passed")
