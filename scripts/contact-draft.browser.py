"""Keep contact edits made while an earlier, mocked submission is pending."""
import argparse
from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
args = parser.parse_args()

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=args.chromium, args=["--no-sandbox"])
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/config.js", lambda route: route.fulfill(
        content_type="application/javascript",
        body='globalThis.PORTFOLIO_CONFIG={formEndpoint:"https://formspree.io/f/testfixture"};',
    ))
    requests = []
    page.route("https://formspree.io/**", lambda route: requests.append(route))
    page.goto(args.url.rstrip("/") + "/#contact")
    name = page.locator("#contact-name")
    email = page.locator("#contact-email")
    message = page.locator("#contact-message")
    submit = page.locator("#contact-submit")
    status = page.locator("#form-status")

    name.fill("Fixture")
    email.fill("fixture@example.com")
    message.fill("Initial synthetic draft")
    submit.tap()
    expect(status).to_have_text("Sending…")
    expect(submit).to_be_disabled()
    message.fill("Revised synthetic draft")
    # There need not be an input event for the current field values to change.
    name.evaluate("(field) => { field.value = 'Updated fixture'; }")
    assert len(requests) == 1 and requests[0].request.method == "POST"
    assert "Initial synthetic draft" in requests[0].request.post_data
    assert "Revised synthetic draft" not in requests[0].request.post_data
    assert "Updated fixture" not in requests[0].request.post_data

    def accept(route):
        route.fulfill(json={"ok": True}, headers={"Access-Control-Allow-Origin": "*"})

    accept(requests[0])
    expect(message).to_have_value("Revised synthetic draft", timeout=1500)
    expect(name).to_have_value("Updated fixture")
    expect(email).to_have_value("fixture@example.com")
    expect(status).to_have_text("Your earlier message was sent. Your new edits haven’t been sent.")
    expect(submit).to_be_enabled()
    assert len(requests) == 1

    with page.expect_request("https://formspree.io/**"):
        submit.tap()
    page.wait_for_function("document.querySelector('#contact-submit').disabled")
    assert len(requests) == 2 and requests[1].request.method == "POST"
    assert "Revised synthetic draft" in requests[1].request.post_data
    assert "Updated fixture" in requests[1].request.post_data
    accept(requests[1])
    expect(status).to_contain_text("Message sent")
    for field in (name, email, message):
        expect(field).to_have_value("")
    expect(submit).to_be_enabled()
    assert len(requests) == 2 and not errors, errors
    browser.close()
    print("Contact: in-flight edits preserved; explicit resend delivers and clears the unchanged draft")
