"""Exercise chat on a real browser with the newer AbortSignal helpers removed."""
import argparse

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("url", help="URL of served dist/ or site-output/")
parser.add_argument("--chromium", help="Custom Chromium binary")
args = parser.parse_args()
base = args.url.rstrip("/") + "/"

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=args.chromium, args=["--no-sandbox"])
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
    errors, traffic = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("""
      AbortSignal.any = undefined;
      AbortSignal.timeout = undefined;
      window.chatTest = { started: [], aborted: [], deadlineCount: 0, active: new Set(), accelerate: true };
      const originalFetch = fetch.bind(window);
      const originalSetTimeout = setTimeout.bind(window);
      const originalClearTimeout = clearTimeout.bind(window);
      window.setTimeout = (callback, delay, ...args) => {
        if (delay !== 20000) return originalSetTimeout(callback, delay, ...args);
        chatTest.deadlineCount++;
        const id = originalSetTimeout(() => {
          chatTest.active.delete(id);
          callback(...args);
        }, chatTest.accelerate ? 60 : delay);
        chatTest.active.add(id);
        return id;
      };
      window.clearTimeout = id => {
        chatTest.active.delete(id);
        originalClearTimeout(id);
      };
      window.fetch = (url, init) => {
        if (url !== "/api/portfolio-chat") return originalFetch(url, init);
        const question = JSON.parse(init.body).question;
        if (!["What is the StudyHub header timeout?", "What is the StudyHub body timeout?",
               "What about StudyHub modal cancellation?", "What about StudyHub station cancellation?"].includes(question))
          return originalFetch(url, init);
        chatTest.started.push(question);
        const wait = () => new Promise((resolve, reject) => {
          init.signal.addEventListener("abort", () => {
            chatTest.aborted.push(question);
            reject(new DOMException("Aborted", "AbortError"));
          }, {once: true});
        });
        if (question === "What is the StudyHub body timeout?") {
          return Promise.resolve({ ok: true, headers: new Headers({"Content-Type": "application/json"}), json: wait });
        }
        return wait();
      };
    """)

    def mock_api(route):
        question = route.request.post_data_json["question"]
        traffic.append(question)
        if question == "What is the connection status?":
            route.fulfill(status=503, json={"code": "not-configured"})
        else:
            route.fulfill(json={"answer": "StudyHub is a team project.", "sourceIds": ["studyhub"]})

    page.route("**/api/portfolio-chat", mock_api)
    page.goto(base + "#chat")
    station = page.locator("#chat")
    assert page.evaluate("typeof AbortSignal.any + '/' + typeof AbortSignal.timeout") == "undefined/undefined"

    def ask(root, question):
        root.get_by_role("textbox", name="Your question").fill(question)
        root.get_by_role("button", name="Ask", exact=True).click()

    ask(station, "Who are you?")
    expect(station.get_by_text("I’m Dude, the AI guide to Yejju Sathya Sai’s public portfolio.", exact=True)).to_be_visible()
    assert not traffic and page.evaluate("chatTest.deadlineCount") == 0
    ask(station, "Who worked on StudyHub?")
    expect(station.get_by_text("Dude · AI", exact=True)).to_be_visible()
    assert traffic == ["Who worked on StudyHub?"]
    assert page.evaluate("chatTest.active.size") == 0

    header_timeout = "What is the StudyHub header timeout?"
    body_timeout = "What is the StudyHub body timeout?"
    for i, question in enumerate([header_timeout, body_timeout], 1):
        ask(station, question)
        expect(station.get_by_text("Dude · offline guide", exact=True)).to_have_count(i)
        expect(station.get_by_role("button", name="Ask", exact=True)).to_have_attribute("aria-disabled", "false")
    assert page.evaluate("chatTest.aborted") == [header_timeout, body_timeout]
    assert page.evaluate("chatTest.active.size") == 0

    page.evaluate("chatTest.accelerate = false")
    station_cancel = "What about StudyHub station cancellation?"
    ask(station, station_cancel)
    page.wait_for_function("chatTest.started.length === 3")
    page.get_by_role("link", name="Close station").click()
    page.wait_for_function("chatTest.aborted.length === 3 && chatTest.active.size === 0")
    assert page.evaluate("chatTest.aborted.at(-1)") == station_cancel

    page.goto(base + "#portfolio")
    launcher = page.locator("#home").get_by_role("button", name="Ask the portfolio")
    launcher.click()
    dialog = page.get_by_role("dialog", name="Ask Dude")
    expect(dialog.get_by_role("log")).to_be_empty()
    modal_cancel = "What about StudyHub modal cancellation?"
    ask(dialog, modal_cancel)
    page.wait_for_function("chatTest.started.length === 4")
    dialog.get_by_role("button", name="Close", exact=True).click()
    expect(dialog).to_be_hidden()
    page.wait_for_function("chatTest.aborted.length === 4 && chatTest.active.size === 0")
    assert page.evaluate("chatTest.aborted.at(-1)") == modal_cancel
    expect(launcher).to_be_focused()

    launcher.click()
    expect(dialog.get_by_role("log")).to_be_empty()
    ask(dialog, "What is the connection status?")
    expect(dialog.get_by_text("Dude · offline guide", exact=True)).to_have_count(1)
    ask(dialog, "What college does the owner attend?")
    expect(dialog.get_by_text("Dude · offline guide", exact=True)).to_have_count(2)
    assert traffic == ["Who worked on StudyHub?", "What is the connection status?"]
    assert page.evaluate("chatTest.active.size") == 0
    assert not errors, errors
    browser.close()
    print("No AbortSignal helpers: live and offline replies, identity, header/body deadline, and station/dialog cancellation passed")
