"use strict";
const pages = new Map([...document.querySelectorAll("[data-page]")].map(p => [p.dataset.page,p]));
const nav = [...document.querySelectorAll("[data-nav]")];
const main = document.querySelector("main");
let activePage = "";
let returnTarget = null;
let portfolioScroll = 0;
let scrollToTop = false;
const isKeyboard = () => document.body.classList.contains("keyboard");
document.addEventListener("click",event=>{
  const link=event.target.closest?.('a[href^="#"]');
  const dest=link?.getAttribute("href")?.slice(1).split("/")[0];
  if (dest === "home" && link.classList.contains("wordmark")) {
    if (document.body.dataset.roaming === "true") {
      event.preventDefault();
      document.querySelector("#end-driving").click();
    } else if (activePage === "home") window.scrollTo(0,0);
    else {
      scrollToTop = true;
      window.dispatchEvent(new Event("nightshift:leave-station-for-portfolio"));
    }
  }
  if(activePage!=="home" || !dest || dest==="home" || !pages.has(dest)) return;
  returnTarget=link.closest(".retro-rail") ? document.querySelector(".retro-menu") : link;
},true);
function focusStation(name) {
  if (name !== "home") {
    document.querySelector("#station-id").focus({preventScroll:true});
    return;
  }
  const roaming = document.body.dataset.roaming==="true";
  const fallback = roaming ? document.querySelector("#orbit-reset") : document.querySelector("#start-driving");
  const usable = target => target?.isConnected && !target.closest("[inert],[hidden]") &&
    target.getClientRects().length && getComputedStyle(target).visibility==="visible";
  const focus = usable(returnTarget) ? returnTarget : usable(fallback) ? fallback : main;
  focus.focus({preventScroll:true});
}
const drawer = document.querySelector("#drawer");
const drawerBody = document.querySelector("#drawer-body");
const stationLabels = {projects:"01 / WORKBENCH",writing:"02 / BOOKSHELF",about:"03 / OBSERVATORY",contact:"04 / CONTACT",links:"05 / LINK YARD",garage:"06 / BUILD GARAGE",radio:"07 / RADIO BOOTH",field:"08 / FIELD LAB",lookout:"09 / SIGNAL RUN",pocket:"10 / POCKET LAB",chess:"11 / CHESS ARCADE",journey:"PERSONAL LOG / MY JOURNEY"};
function route(focus = true) {
  const [hash, note] = location.hash.slice(1).split("/");
  const name = pages.has(hash) ? hash : "home";
  const from = activePage;
  const changed = name !== from;
  if (changed && from === "home" && document.body.dataset.roaming !== "true")
    portfolioScroll = window.scrollY;
  for (const [key, value] of pages) value.hidden = key !== name;
  document.body.dataset.station = name;
  drawer.hidden = name === "home";
  if (name !== "home") document.querySelector("#station-id").textContent = stationLabels[name];
  for (const link of nav) {
    if (link.dataset.nav === name) link.setAttribute("aria-current","page");
    else link.removeAttribute("aria-current");
  }
  if (changed) {
    if (name !== "home") drawerBody.scrollTop = 0;
    window.dispatchEvent(new CustomEvent("stationchange",{detail:name}));
    if (focus && isKeyboard()) focusStation(name);
    if (name === "home") returnTarget = null;
  }
  activePage = name;
  if (name === "home") {
    if (hash === "play" && document.body.dataset.roaming !== "true") {
      const play = document.getElementById("play");
      play.scrollIntoView({block:"start"});
      if (focus && isKeyboard()) play.focus({preventScroll:true});
    } else if (changed && from && document.body.dataset.roaming !== "true") {
      // A native #home fragment may scroll after hashchange. Restore the
      // portfolio position after that default step, not behind the drawer.
      const y = scrollToTop ? 0 : portfolioScroll;
      requestAnimationFrame(() => {
        if (activePage === "home" && document.body.dataset.roaming !== "true") window.scrollTo(0,y);
      });
    }
    scrollToTop = false;
  }
  if (note && name === "projects") document.getElementById("project-" + note)?.scrollIntoView({block:"start"});
  if (note && name === "writing") {
    const target = document.getElementById("note-" + note);
    if (target?.tagName === "DETAILS") {target.open = true;target.scrollIntoView({block:"start"});}
  }
}
window.addEventListener("keydown",event=>{
  if(event.key==="Tab")document.body.classList.add("keyboard");
  if(event.key==="Escape" && !drawer.hidden && !event.defaultPrevented){
    event.preventDefault();location.hash="home";
  }
});
window.addEventListener("pointerdown",()=>document.body.classList.remove("keyboard"));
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
      const response = await fetch(repoEndpoint+"?type=owner&sort=created&direction=desc&per_page=100&page="+page,{headers:{Accept:"application/vnd.github+json"},signal:AbortSignal.timeout(8500)});
      if (!response.ok) throw new Error("GitHub returned "+response.status);
      const rows = await response.json();
      if (!Array.isArray(rows)) throw new Error("Invalid GitHub response");
      all.push(...rows.filter(r=>r?.private!==true).map(cleanRepo).filter(Boolean));
      if (rows.length < 100) break;
    }
    repoData = [...new Map(all.map(r=>[r.name,r])).values()];
    refreshed=Date.now(); source="Live from GitHub"; saveCache(repoData);
  } catch {
    if (Array.isArray(saved?.items)) { repoData=saved.items; source="Showing the last loaded list. GitHub is unavailable."; }
    else { repoData=[]; source="GitHub is unavailable. Use the GitHub link or retry."; }
  } finally { fetching=false; refresh.disabled=false; renderRepos(); }
}
filter.addEventListener("input",renderRepos);
refresh.addEventListener("click",()=>loadRepos(true));
document.addEventListener("workbench:archive",()=>loadRepos());
window.addEventListener("hashchange",()=>route());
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
      const result=await fetch(endpoint,{method:"POST",body:new FormData(form),headers:{Accept:"application/json"},signal:AbortSignal.timeout(15000)});
      const payload=await result.json();
      if(!result.ok || payload.ok!==true) throw new Error("Submission not confirmed");
      form.reset(); formStatus.textContent="Message sent. Thanks for reaching out!";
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
  picture.src=photoPath;
  if(picture.complete && picture.naturalWidth) portrait.hidden=false;
  let direction=1,animation;
  portrait.addEventListener("click",()=>{
    if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    direction*=-1;animation?.cancel();
    animation=picture.animate([
      {transform:"perspective(500px) rotateY(0) rotateZ(0)"},
      {transform:"perspective(500px) rotateY("+direction*18+"deg) rotateZ("+direction*5+"deg)",offset:.31},
      {transform:"perspective(500px) rotateY("+-direction*6+"deg) rotateZ("+-direction*2+"deg)",offset:.67},
      {transform:"perspective(500px) rotateY(0) rotateZ(0)"}
    ],{duration:640,easing:"ease-out"});
  });
}

// A nod to the first portfolio. Only the tab title changes: hashes are reserved
// for the map and station links, and the signal-bars favicon never changes.
{
  const title=document.title, reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const moods=["🙂","😊","😃","😆","😁","😐","😕","🙁","🫤","😢","🥹","😏","😮","😐"];
  let frame=0,timer;
  const step=()=>{const mood=moods[frame++%moods.length];document.title=mood+" "+title+" "+mood;};
  function sync(){
    clearInterval(timer);
    if(document.hidden||reduced.matches){document.title=title;return;}
    step();timer=setInterval(step,900);
  }
  reduced.addEventListener?.("change",sync);
  document.addEventListener("visibilitychange",sync);
  addEventListener("pagehide",()=>clearInterval(timer));
  addEventListener("pageshow",sync);
  sync();
}
