import { answerLimit, guideReply, hasContactDetails, portfolioSources, questionLimit, quickReply, sourceIds } from "./portfolio-guide.mjs?v=studyhub-source1";

const dialog = document.querySelector("#portfolio-chat");
const close = dialog.querySelector("#chat-close");
const body = dialog.querySelector("#chat-body");
const shell = dialog.querySelector(".chat-shell");
const stationMount = document.querySelector("#chat-station-mount");
const log = dialog.querySelector("#chat-log");
const status = dialog.querySelector("#chat-status");
const form = dialog.querySelector("#chat-form");
const input = dialog.querySelector("#chat-question");
const send = dialog.querySelector("#chat-send");
const suggestions = [...dialog.querySelectorAll("[data-question]")];

let openedBy;
let pending;
let staticOnly = false;
let atStation = false;
// Cycle the delivery style without storing messages or sending chat history.
let nextReplyStyle = 0;
const isOpen = () => dialog.open || atStation;
const quickLabel = "Dude · prewritten";
const requestTimeoutMs = 20_000;
const followTailWithinPx = 32;

function updateBusy(value) {
  // aria-disabled keeps the currently focused button reachable.
  for (const button of [send, ...suggestions]) button.setAttribute("aria-disabled", String(value));
  status.textContent = value ? "Checking the portfolio…" : "";
}

function addMessage(label, text, ids = [], { outgoing = false } = {}) {
  // Follow an incoming reply only if the reader is already near the end.
  const followTail = outgoing || body.scrollHeight - body.clientHeight - body.scrollTop <= followTailWithinPx;
  const item = document.createElement("article");
  item.className = "chat-message";
  const title = document.createElement("p");
  title.className = "chat-speaker";
  title.textContent = label;
  const copy = document.createElement("p");
  copy.className = "chat-copy";
  copy.textContent = text;
  item.append(title, copy);

  const approved = sourceIds(ids);
  if (approved.length) {
    const nav = document.createElement("nav");
    nav.className = "chat-sources";
    nav.setAttribute("aria-label", "Answer sources");
    for (const id of approved) {
      const link = document.createElement("a");
      link.href = portfolioSources[id].href;
      link.textContent = portfolioSources[id].title;
      nav.append(link);
    }
    item.append(nav);
  }
  if (log.children.length >= 16) log.firstElementChild.remove();
  log.append(item);
  if (followTail) body.scrollTop = body.scrollHeight;
}

async function ask(raw) {
  const question = raw.trim();
  if (pending) return;
  if (!question || raw.length > questionLimit) {
    status.textContent = "Enter a question of 500 characters or fewer.";
    input.focus();
    return;
  }
  if (hasContactDetails(question)) {
    status.textContent = "Remove email addresses or phone numbers before asking.";
    input.focus();
    return;
  }
  input.value = "";
  status.textContent = "";
  addMessage("You", question, [], { outgoing: true });
  const quick = quickReply(question);
  if (quick) {
    addMessage(quickLabel, quick.answer, quick.sourceIds);
    return;
  }
  const request = { controller: new AbortController(), canceled: false, deadline: undefined };
  pending = request;
  updateBusy(true);
  let reply;
  let label = "Dude · AI";
  try {
    if (staticOnly || !/^https?:$/.test(location.protocol)) throw new Error("Static site");
    const replyStyle = (nextReplyStyle++ % 4).toString();
    // Keep the deadline active while reading the response body too. A deadline
    // should show the offline guide; leaving the chat should show nothing.
    request.deadline = setTimeout(() => request.controller.abort(), requestTimeoutMs);
    const response = await fetch("/api/portfolio-chat", {
      method: "POST",
      mode: "same-origin",
      credentials: "omit",
      cache: "no-store",
      headers: { "Content-Type": "application/json", "X-Portfolio-Reply-Style": replyStyle },
      signal: request.controller.signal,
      body: JSON.stringify({ question }),
    });
    // Some static hosts return a custom HTML page instead of a JSON 404.
    const isJson = response.headers.get("content-type")?.includes("application/json");
    if (!isJson || !response.ok) {
      if ([404, 405].includes(response.status) || (response.ok && !isJson)) staticOnly = true;
      if (isJson && response.status === 503 && (await response.json()).code === "not-configured") staticOnly = true;
      throw new Error("Gemini unavailable");
    }
    const answer = await response.json();
    if (typeof answer.answer !== "string" || !answer.answer.trim() || answer.answer.length > answerLimit) throw new Error("Invalid answer");
    reply = answer;
    if (answer.mode === "prewritten") label = quickLabel;
  } catch {
    if (request.canceled) return;
    reply = guideReply(question);
    label = "Dude · offline guide";
  } finally {
    clearTimeout(request.deadline);
    if (pending === request) {
      pending = undefined;
      updateBusy(false);
    }
  }
  if (!request.canceled && isOpen()) addMessage(label, reply.answer, reply.sourceIds);
}

function clearChat() {
  if (pending) {
    pending.canceled = true;
    clearTimeout(pending.deadline);
    pending.controller.abort();
  }
  pending = undefined;
  updateBusy(false);
  form.reset();
  log.replaceChildren();
  body.scrollTop = 0;
}

function closeChat(restoreFocus = true) {
  if (!dialog.open) return;
  clearChat();
  dialog.close();
  if (restoreFocus) {
    const origin = openedBy?.closest("[inert]") ? document.querySelector(".retro-menu") : openedBy;
    if (origin?.getClientRects().length) origin.focus({preventScroll: true});
  }
}

function setStation(active) {
  if (atStation === active) return;
  if (dialog.open) closeChat(false);
  clearChat();
  atStation = active;
  const mount = active ? stationMount : shell;
  mount.append(body, form);
}
window.addEventListener("stationchange", (event) => {
  if (dialog.open) closeChat(false);
  setStation(event.detail === "chat");
});
setStation(document.body.dataset.station === "chat");
form.addEventListener("submit", (event) => {
  event.preventDefault();
  void ask(input.value);
});
for (const button of suggestions) button.addEventListener("click", () => void ask(button.dataset.question));
log.addEventListener("click", (event) => {
  const link = event.target.closest("a");
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (atStation) return; // Normal station navigation, not a modal dismissal.
  event.preventDefault();
  const hash = link.hash;
  closeChat();
  location.hash = hash;
});

export function openChat(launcher) {
  if (atStation || dialog.open) return;
  openedBy = launcher;
  dialog.showModal();
  // Don't summon the on-screen keyboard until visitors choose to type.
  close.focus({preventScroll: true});
}

if (typeof dialog.showModal === "function") {
  close.addEventListener("click", () => closeChat());
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeChat();
  });
  dialog.addEventListener("keydown", (event) => {
    // Keep Escape from closing a station and movement keys from reaching the drive.
    if (event.key === "Tab") document.body.classList.add("keyboard");
    event.stopPropagation();
  });
}
