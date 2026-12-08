"""Check that delayed portfolio replies follow the reader rather than moving them."""
import argparse
from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
args = parser.parse_args()
base = args.url.rstrip("/") + "/"
long_answer = " ".join(["Synthetic response for testing the reading position."] * 16)

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=args.chromium, args=["--no-sandbox"])
    for mode in ("station", "modal"):
        page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
        pending, requests, errors = [], [], []
        page.on("pageerror", lambda err: errors.append(str(err)))

        def respond(route):
            question = route.request.post_data_json["question"]
            requests.append(question)
            if "held fixture" in question:
                pending.append(route)
            else:
                route.fulfill(json={"answer": long_answer, "sourceIds": []})

        page.route("**/api/portfolio-chat", respond)
        page.goto(base + ("#chat" if mode == "station" else "#portfolio"))
        if mode == "modal":
            page.locator("#home").get_by_role("button", name="Ask the portfolio").tap()
        panel = page.locator("#chat" if mode == "station" else "#portfolio-chat")
        question = panel.get_by_role("textbox", name="Your question")
        send = panel.get_by_role("button", name="Ask", exact=True)
        body = panel.locator(".chat-body")
        replies = panel.get_by_text("Dude · AI", exact=True)

        def submit(text):
            question.fill(text)
            send.tap()

        def gap():
            return body.evaluate("node => node.scrollHeight - node.clientHeight - node.scrollTop")

        for n in range(3):
            submit(f"Please explain synthetic criterion {n}")
            expect(replies).to_have_count(n + 1)
        assert gap() <= 2
        body.evaluate("node => { node.scrollTop = 80; }")
        submit("Please explain the first held fixture")
        expect(send).to_have_attribute("aria-disabled", "true")
        expect(panel.locator(".chat-message").last).to_be_in_viewport()
        body.evaluate("node => { node.scrollTop = 80; }")
        before = body.evaluate("node => node.scrollTop")
        assert before >= 70
        assert len(pending) == 1
        pending[0].fulfill(json={"answer": "First answer. " + long_answer, "sourceIds": ["studyhub"]})
        expect(replies).to_have_count(4)
        after = body.evaluate("node => node.scrollTop")
        assert abs(after - before) <= 2, (mode, "reader was moved", before, after)
        assert panel.get_by_role("link", name="StudyHub case study", exact=True).get_attribute("href") == "#projects/studyhub"

        submit("Please explain the second held fixture")
        expect(send).to_have_attribute("aria-disabled", "true")
        body.evaluate("node => { node.scrollTop = node.scrollHeight - node.clientHeight - 8; }")
        assert 6 <= gap() <= 10
        assert len(pending) == 2
        pending[1].fulfill(json={"answer": "Second answer. " + long_answer, "sourceIds": []})
        expect(replies).to_have_count(5)
        assert gap() <= 2, (mode, "did not follow while close to bottom")
        assert len(requests) == 5 and not errors, (requests, errors)
        page.close()

    browser.close()
    print("Dude: delayed replies preserve reading position and follow when already near the end")
