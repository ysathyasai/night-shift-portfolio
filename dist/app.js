"use strict";
const pages = new Map([...document.querySelectorAll("[data-page]")].map(p => [p.dataset.page,p]));
const nav = [...document.querySelectorAll("[data-nav]")];
const main = document.querySelector("main");
document.querySelector("#start-driving").addEventListener("click",()=>{
  if (document.activeElement?.id==="start-driving") main.focus({preventScroll:true});
  location.hash="play";
});
let activePage = "";
let homeView = document.body.dataset.homeView || "portfolio";
let explicitGarage = location.hash === "#play";
let returnTarget = null;
let portfolioScroll = 0;
let shouldFocusSwitch = false;
const garageViewLink = document.querySelector("#garage-view-link");
const portfolioViewLink = document.querySelector("#portfolio-view-link");
const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
const dataPreference = matchMedia("(prefers-reduced-data: reduce)");
const prefersPortfolio = () => navigator.connection?.saveData || motionPreference.matches || dataPreference.matches;
const isKeyboard = () => document.body.classList.contains("keyboard");
const visible = target => target?.isConnected && !target.closest("[inert],[hidden]") &&
  target.getClientRects().length && getComputedStyle(target).visibility === "visible";
document.addEventListener("click",event=>{
  const link=event.target.closest?.('a[href^="#"]');
  const dest=link?.getAttribute("href")?.slice(1).split("/")[0];
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (dest === "home" && link.classList.contains("wordmark") && activePage === "home") {
    event.preventDefault();
    if (homeView === "portfolio") window.scrollTo(0,0);
  }
  if ((dest === "play" || dest === "portfolio") && activePage === "home") shouldFocusSwitch = isKeyboard();
  if(activePage!=="home" || !dest || dest==="home" || !pages.has(dest)) return;
  returnTarget=link.closest(".retro-rail") ? document.querySelector(".retro-menu") : link;
},true);
function focusStation(name) {
  if (name !== "home") {
    document.querySelector("#station-id").focus({preventScroll:true});
    return;
  }
  const trigger = document.querySelector(".retro-menu");
  const fallback = visible(trigger) ? trigger : main;
  (visible(returnTarget) ? returnTarget : fallback).focus({preventScroll:true});
}
const drawer = document.querySelector("#drawer");
const drawerBody = document.querySelector("#drawer-body");
const stationLabels = {chat:"12 / AI TERMINAL",projects:"01 / WORKBENCH",writing:"02 / BOOKSHELF",about:"03 / OBSERVATORY",contact:"04 / CONTACT",links:"05 / LINK YARD",garage:"06 / BUILD GARAGE",radio:"07 / RADIO BOOTH",field:"08 / FIELD LAB",lookout:"09 / SIGNAL RUN",pocket:"10 / POCKET LAB",chess:"11 / CHESS ARCADE",journey:"PERSONAL LOG / MY JOURNEY"};
const closeStation = drawer.querySelector(".close");
const fallbackGallery = document.querySelector("#projects .studyhub-case .studyhub-gallery");
let workbench, realignProject;
matchMedia("(orientation: landscape)").addEventListener?.("change", () => realignProject?.());
function openProject(note, focusCase) {
  let alignedAt;
  const scroll = () => {
    if (location.hash !== "#projects/" + note) return;
    const project = document.getElementById("project-" + note);
    if (!project) return;
    // Keep the reader's progress as the HTML case gains its styles and controls.
    if (project.contains(document.activeElement) && document.activeElement.matches("a,button,input")) return;
    const offset = alignedAt === undefined ? 0 : drawerBody.scrollTop - alignedAt;
    project.scrollIntoView({block:"start"});
    alignedAt = drawerBody.scrollTop;
    if (offset) drawerBody.scrollTop += offset;
    if (focusCase && document.activeElement?.id === "station-id") {
      const title = project.querySelector("h3");
      if (title) {
        title.tabIndex = -1;
        title.focus({preventScroll:true});
      }
    }
  };
  if (note) {
    // Only realign on rotation if the reader is still at the opening heading.
    realignProject = () => { if (drawerBody.scrollTop === alignedAt) scroll(); };
    // Let Workbench's hashchange handler replace a previous case before focusing.
    setTimeout(scroll, 0);
    const styles = document.querySelector('link[href^="workbench.css"]');
    if (styles && !styles.sheet) styles.addEventListener("load", scroll, {once:true});
  }
  workbench ??= import("./workbench.mjs?v=case-focus1").catch(() => {
    // Route keeps the native gallery scoped to the selected project.
    workbench = null;
  });
  if (note) workbench.then(scroll);
}
function route(focus = true) {
  const [hash, note] = location.hash.slice(1).split("/");
  const name = pages.has(hash) ? hash : "home";
  window.nightShiftExhibitStyles?.(name);
  const from = activePage;
  const changed = name !== from;
  const priorView = homeView;
  const priorDrive = document.body.dataset.driveRequested;
  const saved = history.state?.nightShiftView;
  if (hash === "play") { homeView = "garage"; explicitGarage = true; }
  else if (hash === "portfolio") { homeView = "portfolio"; explicitGarage = false; }
  else if (saved) ({homeView, explicitGarage} = saved);
  else if (name !== "home" && !from) { homeView = "portfolio"; explicitGarage = false; }
  if ((prefersPortfolio() && !explicitGarage) || document.body.hasAttribute("data-engine-unavailable"))
    homeView = "portfolio";
  if (saved?.homeView !== homeView || saved?.explicitGarage !== explicitGarage)
    history.replaceState({...history.state,nightShiftView:{homeView,explicitGarage}}, "");

  if (from === "home" && priorView === "portfolio" && (changed || homeView !== priorView)) portfolioScroll = window.scrollY;
  // While Workbench loads, avoid painting StudyHub evidence for another selected case.
  if (name === "projects" && fallbackGallery && !pages.get(name).classList.contains("wb-ready"))
    fallbackGallery.hidden = Boolean(note && note !== "studyhub");
  for (const [key, value] of pages) value.hidden = key !== name;
  document.body.dataset.station = name;
  document.body.dataset.homeView = homeView;
  document.body.dataset.driveRequested = String(homeView === "garage" && explicitGarage);
  const rendering = name === "home" && homeView === "garage";
  for (const [link, active] of [[garageViewLink, homeView === "garage"], [portfolioViewLink, homeView === "portfolio"]]) {
    if (active) link.setAttribute("aria-current","true");
    else link.removeAttribute("aria-current");
  }
  if (document.body.hasAttribute("data-engine-unavailable")) garageViewLink.hidden = true;
  closeStation.href = homeView === "garage" ? (explicitGarage ? "#play" : "#home") : "#portfolio";
  drawer.hidden = name === "home";
  if (name !== "home") document.querySelector("#station-id").textContent = stationLabels[name];
  for (const link of nav) {
    if (link.dataset.nav === name) link.setAttribute("aria-current","page");
    else link.removeAttribute("aria-current");
  }
  activePage = name;
  if (changed) {
    if (name !== "home") drawerBody.scrollTop = 0;
    window.dispatchEvent(new CustomEvent("stationchange",{detail:name}));
    if (focus && isKeyboard()) focusStation(name);
    if (name === "home") returnTarget = null;
  }
  if (changed || priorView !== homeView || priorDrive !== document.body.dataset.driveRequested || !focus) {
    window.dispatchEvent(new CustomEvent("nightshift:viewchange",{detail:{name,homeView}}));
    if (name === "home" && focus && !rendering) {
      requestAnimationFrame(() => {
        if (activePage === "home" && homeView === "portfolio") window.scrollTo(0,portfolioScroll);
      });
    }
  }
  if (focus && shouldFocusSwitch) {
    shouldFocusSwitch = false;
    if (name === "home") {
      const target = document.querySelector(".retro-menu");
      if (visible(target)) target.focus({preventScroll:true});
    }
  }
  realignProject = null;
  if (name === "projects") openProject(note, changed && focus && isKeyboard());
  if (note && name === "writing") {
    const target = document.getElementById("note-" + note);
    if (target?.tagName === "DETAILS") {target.open = true;target.scrollIntoView({block:"start"});}
  }
}
window.addEventListener("keydown",event=>{
  if(event.key==="Tab")document.body.classList.add("keyboard");
  if(event.key==="Escape" && !drawer.hidden && !event.defaultPrevented){
    event.preventDefault();location.hash=closeStation.hash;
  }
});
window.addEventListener("pointerdown",()=>document.body.classList.remove("keyboard"));
function fallback() {
  const hadGarageFocus = document.activeElement?.closest(".garage-welcome,.world-controls") ||
    document.activeElement === garageViewLink;
  route(false);
  if (hadGarageFocus && !visible(document.activeElement)) {
    const trigger = document.querySelector(".retro-menu");
    (visible(trigger) ? trigger : main).focus({preventScroll:true});
  }
}
window.addEventListener("nightshift:world-unavailable", fallback);
motionPreference.addEventListener?.("change", fallback);
dataPreference.addEventListener?.("change", fallback);
navigator.connection?.addEventListener?.("change", fallback);
// Keep the deadline alive through the response body, including on older browsers.
async function fetchJSON(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {...options, signal:controller.signal});
    if (!response.ok) throw new Error("HTTP " + response.status);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}
const ghUser = "ysathyasai";
const repoEndpoint = "https://api.github.com/users/" + ghUser + "/repos";
const repoList = document.querySelector("#repo-list"), repoState = document.querySelector("#repo-state"), filter = document.querySelector("#repo-filter"), refresh = document.querySelector("#repo-refresh");
let repoData = [], fetching = false, refreshed = 0, source = "";
const repoCache = "ysrepos-v1";
function getCache() { try { return JSON.parse(sessionStorage.getItem(repoCache)); } catch { return null; } }
function saveCache(items) { try { sessionStorage.setItem(repoCache,JSON.stringify({items,time:Date.now()})); } catch {} }
function cleanRepo(row) {
  if (!row || typeof row.name !== "string" || !/^[\w.-]{1,100}$/.test(row.name)) return null;
  return { name:row.name, description:typeof row.description === "string" ? row.description : "", language:typeof row.language === "string" ? row.language : "", date:typeof row.created_at === "string" ? row.created_at : "", fork:row.fork === true, archived:row.archived === true };
}
function renderRepos() {
  repoList.replaceChildren();
  const query = filter.value.trim().toLowerCase();
  const rows = repoData.filter(r => (r.name+" "+r.description+" "+r.language).toLowerCase().includes(query));
  for (const r of rows) {
    const li = document.createElement("li"), a = document.createElement("a");
    a.className = "project-link"; a.href = "https://github.com/" + ghUser + "/" + encodeURIComponent(r.name);
    a.textContent = r.name; li.append(a);
    if (r.description) { const p = document.createElement("p"); p.textContent = r.description; li.append(p); }
    const meta = [r.language,r.fork ? "Fork" : "",r.archived ? "Archived" : ""].filter(Boolean).join(" · ");
    if (meta) {const span = document.createElement("span"); span.className="stack"; span.textContent=meta; li.append(span);}
    repoList.append(li);
  }
  if (!fetching) repoState.textContent = rows.length + " of " + repoData.length + " public repositories · " + source;
}
async function loadRepos(force = false) {
  if (fetching || (!force && Date.now()-refreshed < 300000)) return;
  const saved = getCache();
  if (!force && saved && Array.isArray(saved.items) && Date.now()-saved.time < 300000) {
    repoData = saved.items; refreshed = saved.time; source = "GitHub · cached for five minutes"; renderRepos(); return;
  }
  fetching = true; refresh.disabled=true; repoState.textContent = "Fetching public repositories from GitHub…";
  try {
    const all = [];
    for (let page = 1; page <= 100; page++) {
      const rows = await fetchJSON(repoEndpoint+"?type=owner&sort=created&direction=desc&per_page=100&page="+page,{headers:{Accept:"application/vnd.github+json"}},8500);
      if (!Array.isArray(rows)) throw new Error("Invalid GitHub response");
      all.push(...rows.filter(r=>r?.private!==true).map(cleanRepo).filter(Boolean));
      if (rows.length < 100) break;
    }
    repoData = [...new Map(all.map(r=>[r.name,r])).values()];
    refreshed=Date.now(); source="Live from GitHub"; saveCache(repoData);
  } catch {
    if (refreshed || Array.isArray(saved?.items)) {
      if (!refreshed) repoData=saved.items;
      source="Showing the last loaded list. GitHub is unavailable.";
    }
    else { repoData=[]; source="GitHub is unavailable. Use the GitHub link or retry."; }
  } finally { fetching=false; refresh.disabled=false; renderRepos(); }
}
filter.addEventListener("input",renderRepos);
refresh.addEventListener("click",()=>loadRepos(true));
document.addEventListener("workbench:archive",()=>loadRepos());
window.addEventListener("hashchange",()=>route());

// The reading and driving paths do not need the chat UI or its source catalog.
let chatModule;
let chatOpener;
const chatLoadStatus = document.querySelector("#chat-load-status");
const chatLoadFallback = document.querySelector("#chat-load-fallback");
let chatStyle;
function loadChatStyle() {
  return chatStyle ??= new Promise(resolve => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "portfolio-chat.css?v=chat-on-demand1";
    // Keep the native dialog and inline form usable on a slow or failed request.
    const deadline = setTimeout(finish, 1200);
    function finish() { clearTimeout(deadline); resolve(); }
    link.addEventListener("load", finish, {once:true});
    link.addEventListener("error", finish, {once:true});
    document.getElementById("chat-style-slot").before(link);
  });
}
const loadChat = () => chatModule ??= Promise.all([
  loadChatStyle(),
  import("./portfolio-chat.mjs?v=own-compat1"),
]).then(([,module]) => module);
async function loadChatStation() {
  chatLoadStatus.hidden = false;
  chatLoadStatus.textContent = "Loading Dude…";
  try {
    await loadChat();
    chatLoadStatus.hidden = true;
  } catch {
    chatLoadStatus.textContent = "The chat couldn’t load.";
    chatLoadFallback.hidden = false;
  }
}
window.addEventListener("stationchange", event => {
  if (chatOpener) {
    chatOpener.launcher.removeAttribute("aria-busy");
    chatOpener = undefined;
  }
  if (event.detail === "chat") void loadChatStation();
});
document.querySelector("#chat-load-retry").addEventListener("click", () => location.reload());
if (typeof document.querySelector("#portfolio-chat").showModal === "function") {
  for (const launcher of document.querySelectorAll("[data-chat-launch]")) {
    launcher.hidden = false;
    launcher.addEventListener("click", async () => {
      if (activePage === "chat" || chatOpener) return;
      const origin = location.hash;
      const request = {launcher};
      chatOpener = request;
      launcher.setAttribute("aria-busy", "true");
      try {
        const {openChat} = await loadChat();
        if (chatOpener === request && location.hash === origin) openChat(launcher);
      } catch {
        if (chatOpener === request && location.hash === origin) location.hash = "chat";
      } finally {
        if (chatOpener === request) {
          launcher.removeAttribute("aria-busy");
          chatOpener = undefined;
        }
      }
    });
  }
}
route(false);

const form = document.querySelector("#contact-form"), submit = document.querySelector("#contact-submit"), formStatus=document.querySelector("#form-status"), formInfo=document.querySelector("#contact-info");
const endpoint=globalThis.PORTFOLIO_CONFIG?.formEndpoint || "";
if (/^https:\/\/formspree\.io\/f\/[a-z0-9]+$/i.test(endpoint)) {
  form.action=endpoint; form.method="post"; submit.disabled=false;
  formInfo.textContent="Your name, email and message are sent through Formspree so I can reply.";
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    if (submit.disabled || !form.reportValidity()) return;
    submit.disabled=true; formStatus.textContent="Sending…";
    try {
      const sent=new FormData(form);
      const payload=await fetchJSON(endpoint,{method:"POST",body:sent,headers:{Accept:"application/json"}},15000);
      if(payload?.ok!==true) throw new Error("Submission not confirmed");
      // These fields contain text only. Compare snapshots, including changes without input events.
      const current=Array.from(new FormData(form)), previous=Array.from(sent);
      const unchanged=current.length===previous.length &&
        current.every(([name,value],i)=>name===previous[i][0] && value===previous[i][1]);
      if (unchanged) {
        form.reset(); formStatus.textContent="Message sent. Thanks for reaching out!";
      } else {
        formStatus.textContent="Your earlier message was sent. Your new edits haven’t been sent.";
      }
    } catch { formStatus.textContent="Delivery couldn’t be confirmed. Your draft is still here. Try again or email me directly."; }
    finally { submit.disabled=false; }
  });
} else {
  form.addEventListener("submit",event=>event.preventDefault());
}

// Only show a real portrait that the site owner has supplied and approved.
const portrait=document.querySelector("#profile-portrait");
const photoPath=globalThis.PORTFOLIO_CONFIG?.profilePhoto || "";
if(portrait && /^assets\/[a-z0-9._-]+\.(avif|webp|png|jpe?g)$/i.test(photoPath)){
  const picture=portrait.querySelector("img");
  picture.addEventListener("load",()=>{portrait.hidden=false;},{once:true});
  const loadPortrait = () => {
    if (!picture.hasAttribute("src")) picture.src=photoPath;
    if(picture.complete && picture.naturalWidth) portrait.hidden=false;
  };
  picture.addEventListener("error",()=>picture.removeAttribute("src"));
  window.addEventListener("stationchange",event=>{
    if(event.detail==="about") loadPortrait();
  });
  if(activePage==="about") loadPortrait();
  let direction=1,animation;
  const animateButton=portrait.querySelector("button");
  const canAnimate=()=>!motionPreference.matches && typeof picture.animate==="function";
  function syncPortraitControl(){
    const available=canAnimate();
    if(!available){
      animation?.cancel();
      animation=null;
      if(document.activeElement===animateButton)picture.focus({preventScroll:true});
    }
    animateButton.hidden=!available;
  }
  syncPortraitControl();
  motionPreference.addEventListener?.("change",syncPortraitControl);
  animateButton.addEventListener("click",()=>{
    if(!canAnimate())return;
    direction*=-1;animation?.cancel();
    animation=picture.animate([
      {transform:"perspective(500px) rotateY(0) rotateZ(0)"},
      {transform:"perspective(500px) rotateY("+direction*18+"deg) rotateZ("+direction*5+"deg)",offset:.31},
      {transform:"perspective(500px) rotateY("+-direction*6+"deg) rotateZ("+-direction*2+"deg)",offset:.67},
      {transform:"perspective(500px) rotateY(0) rotateZ(0)"}
    ],{duration:640,easing:"ease-out"});
  });
}
