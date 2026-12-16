/* Curated, source-linked case studies. Demonstration data is deliberately synthetic. */
const projects = [
  {
    id: "studyhub", name: "StudyHub", kind: "Team capstone", suffix: "studyhub",
    line: "One place to plan a week of college.",
    detail: "StudyHub brings notes, deadlines, and class schedules together instead of keeping them in separate apps.",
    stack: ["Flutter", "Dart", "Firebase"],
    url: "https://github.com/ysathyasai/StudyHub/blob/e53620ae6825f1dae29e317c0f546e87a1995b6b/lib/main.dart", urlLabel: "Flutter startup",
    evidence: "https://github.com/ysathyasai/StudyHub/releases/tag/StudyHub",
    evidenceLabel: "Android release",
    preview: "Reconstructed interface · sample data · not the live app",
    sections: [
      {tab:"Notes", title:"Notes by subject", type:"study-notes", comment:"The project documents note organization and editing as part of its first milestone."},
      {tab:"Tasks", title:"Assignments and tasks", type:"study-tasks", comment:"Track deadlines alongside your notes and timetable. Tick the examples to try the interaction."},
      {tab:"Timetable", title:"Schedule for Monday", type:"study-timetable", comment:"The timetable is part of the completed foundation. These classes are examples."},
    ],
  },
  {
    id: "night-shift", name: "Night Shift", kind: "Interactive web portfolio", suffix: "night-shift",
    line: "A portfolio you can drive through, with a fast way straight to the work.",
    detail: "I wanted people to explore a small night city, without making anyone play a game to read my projects. The same work is available from the station menu and the 3D-free Projects view.",
    stack: ["JavaScript", "Three.js", "Canvas"],
    url: "https://github.com/ysathyasai/night-shift-portfolio", urlLabel: "Read the Night Shift source",
  },
  {
    id: "termux", name: "Termux Guide", kind: "Open-source documentation", suffix: "termux",
    line: "An Android phone can be a small Linux lab.",
    detail: "I wrote a practical reference for setting up Termux, finding common packages, and building a development environment on Android. The docs are organized by setup, tool, and language so readers can go straight to what they need.",
    stack: ["Android", "Shell", "Linux"],
    url: "https://github.com/ysathyasai/Termux", urlLabel: "Open source repository",
    evidence: "https://github.com/ysathyasai/Termux/blob/main/Guide.md",
    evidenceLabel: "Read the setup guide",
    preview: "Documentation walkthrough · commands are displayed, not run",
    sections: [
      {tab:"Setup", title:"Update the package lists", type:"command", code:"pkg update", comment:"Start with the basic environment before adding a language runtime."},
      {tab:"Tooling", title:"Install Git", type:"command", code:"pkg install git", comment:"The guide explains developer tooling independently of any specific language."},
      {tab:"Python", title:"Add a language runtime", type:"command", code:"pkg install python\npython --version", comment:"Use the language guides to go from installation to a working interpreter."},
    ],
  },
  {
    id: "impactvault", name: "ImpactVault", kind: "Monad Blitz team prototype", suffix: "impactvault",
    line: "Show what happens after a donation.",
    detail: "Our hackathon prototype links donation activity on Monad Testnet with submitted evidence and community attestations. An on-chain record can make activity traceable; it cannot by itself prove that an outcome happened off-chain.",
    stack: ["Solidity", "Monad Testnet", "Next.js", "IPFS"],
    url: "https://www.linkedin.com/posts/ysathyasai_monad-monadblitz-web3-activity-7496897983679168512-qZP3", urlLabel: "Read the ImpactVault project post",
    preview: "Conceptual flow · no wallet or transactions here",
    sections: [
      {tab:"Donate", title:"Record campaign activity", type:"flow", step:1, comment:"The original prototype uses MetaMask and MON on Monad Testnet."},
      {tab:"Evidence", title:"Submit evidence", type:"flow", step:2, comment:"A cryptographic fingerprint lets the prototype refer to submitted evidence."},
      {tab:"Review", title:"Review and attest", type:"flow", step:3, comment:"Community attestations are separate from the original transfer record."},
    ],
  },
  {
    id: "chess", name: "Terminal Chess", kind: "Python mini-project", suffix: "terminal-chess",
    line: "Play chess without taking your hands off the keyboard.",
    detail: "I built a terminal game around python-chess. You enter algebraic notation; the library validates moves and handles the rules. Undo lets you revise a move, and a finished game can be saved as PGN.",
    stack: ["Python", "python-chess", "PGN"],
    url: "https://github.com/ysathyasai/Chess-Mini-Python-Project", urlLabel: "Open source repository",
    evidence: "https://github.com/ysathyasai/Chess-Mini-Python-Project/blob/main/chess_game.py",
    evidenceLabel: "Read the Python source",
    preview: "Illustrated move sequence · use Chess Arcade to play a full game",
    playUrl: "#chess",
    sections: [
      {tab:"Play e4", title:"Enter a move: e4", type:"board", code:"1. e4", comment:"The white king’s pawn moves from e2 to e4. The original program checks move legality."},
      {tab:"Undo", title:"Undo the last move", type:"board", code:"undo", comment:"The pawn returns to e2. The original game accepts the undo command."},
      {tab:"PGN", title:"Review a PGN example", type:"command", code:'[Result "*"]\n\n1. e4 e5 *', comment:"PGN stores moves in algebraic notation. This is an illustrative fragment; the original game can export game history."},
    ],
  },
];

const preferences = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
const start = () => {
  const page = document.querySelector("#projects");
  const archive = page?.querySelector(".repos");
  const original = page && Array.from(page.children).filter(el => el.matches(".feature, .projects, .archive"));
  if (!page || !archive || !original?.length || page.classList.contains("wb-ready")) return;
  const proofById = new Map(original
    .filter(entry => entry.id === "project-studyhub" || entry.id === "project-night-shift")
    .map(entry => [entry.id, entry]));
  const impactProof = page.querySelector("#project-impactvault .impactvault-proof");
  const shell = document.createElement("div");
  shell.className = "wb-shell";
  shell.innerHTML = `
    <div class="wb-shellbar"><span class="wb-indicator" aria-hidden="true"></span><b>Night Shift / Project console</b><span class="wb-station">01</span></div>
    <div class="wb-mode" role="group" aria-label="Workbench view">
      <button type="button" data-wb-view="featured" aria-pressed="true" aria-controls="wb-featured">Featured work <span aria-hidden="true">${String(projects.length).padStart(2,"0")}</span></button>
      <button type="button" data-wb-view="archive" aria-pressed="false" aria-controls="wb-archive">Repository archive</button>
    </div>
    <div class="wb-featured" id="wb-featured">
      <div class="wb-projects" role="group" aria-label="Featured projects">
        ${projects.map((project, index) => `<button type="button" data-wb-project="${project.id}" aria-pressed="false"><span aria-hidden="true">0${index+1}</span> ${project.name}</button>`).join("")}
      </div>
      <div class="wb-case"></div>
    </div>
    <div class="wb-archive" id="wb-archive"></div>
  `;
  const featured = shell.querySelector(".wb-featured");
  const archiveView = shell.querySelector(".wb-archive");
  const caseArea = shell.querySelector(".wb-case");
  const priorFocus = page.querySelector("article[id^='project-'] :focus");
  const priorCase = priorFocus?.closest("article").id;
  page.insertBefore(shell, original[0]);
  archiveView.append(archive); // Move the existing live feed, preserving its listeners and IDs.
  for (const entry of original) {
    entry.hidden = true; // Leave readable fallback markup for browsers without JavaScript.
    if (entry.id) entry.removeAttribute("id");
    for (const duplicate of entry.querySelectorAll("[id^='project-']")) duplicate.removeAttribute("id");
  }
  page.classList.add("wb-ready");
  let index = -1;

  function changeView(view) {
    const showingFeatured = view !== "archive";
    featured.hidden = !showingFeatured;
    archiveView.hidden = showingFeatured;
    if (!showingFeatured) document.dispatchEvent(new Event("workbench:archive"));
    shell.querySelectorAll("[data-wb-view]").forEach(button =>
      button.setAttribute("aria-pressed", String(button.dataset.wbView === view)));
  }

  function featureMarkup(section) {
    if (section.type === "study-notes")
      return `<div class="wb-sample-record"><b>C++ data structures</b><span>Linked lists: follow each next pointer.</span></div>
        <div class="wb-sample-record"><b>Operating systems</b><span>Threads share an address space.</span></div>`;
    if (section.type === "study-tasks")
      return `<div class="wb-sample-record wb-sample-check"><label><input type="checkbox"> Finish recursion exercises</label><label><input type="checkbox"> Review networking notes</label></div>`;
    if (section.type === "study-timetable")
      return `<div class="wb-sample-record"><b>09:00</b><span>Data structures lab</span></div>
        <div class="wb-sample-record"><b>11:00</b><span>Operating systems</span></div>`;
    if (section.type === "flow") {
      return `<ol class="wb-pipeline" aria-label="Project flow">${["Donate","Evidence","Review"].map((label, offset) =>
        `<li${offset + 1 === section.step ? ' aria-current="step"' : ""}><span aria-hidden="true">0${offset+1}</span>${label}</li>`).join("")}</ol>`;
    }
    if (section.type === "board") {
      const ranks = section.code === "undo" ? ["· · · · ·","· · · · ·","· · · · ·","♙ ♙ ♙ ♙ ♙"] : ["· · · · ·","· · ♙ · ·","· · · · ·","♙ ♙ · ♙ ♙"];
      return `<div class="wb-chess"><pre aria-hidden="true"><code>${ranks.map((rank,i) => (5-i)+"  "+rank).join("\n")}\n   c d e f g</code></pre><code class="wb-move">${section.code}</code></div>`;
    }
    return `<pre class="wb-code"><code>${section.type === "command" ? section.code : ""}</code></pre>`;
  }

  function selectProject(nextIndex) {
    index = nextIndex;
    const project = projects[index];
    const proof = proofById.get(`project-${project.id}`);
    const studyhubCase = project.id === "studyhub" && proof;
    shell.querySelectorAll("[data-wb-project]").forEach(button =>
      button.setAttribute("aria-pressed", String(button.dataset.wbProject === project.id)));
    caseArea.innerHTML = `
      <article class="wb-casefile" id="project-${project.id}" aria-labelledby="wb-case-title">
        <div class="wb-command" aria-hidden="true"><span>nightshift:~</span> <span>$</span> open ${project.suffix}</div>
        <div class="wb-casehead"><span class="label">${project.kind}</span>
          <h3 id="wb-case-title" tabindex="-1">${project.name}</h3>
        </div>
        ${studyhubCase ? '<div class="wb-role-slot"></div>' : ""}
        <p class="wb-tagline">${project.line}</p>
        <p class="wb-detail">${project.detail}</p>
        <ul class="wb-stack" aria-label="Technologies">${project.stack.map(label => `<li>${label}</li>`).join("")}</ul>
        <div class="wb-proof"></div>
        ${project.sections ? `<section class="wb-demo" aria-label="${project.name} walkthrough">
          <p class="wb-demo-label">${project.preview}</p>
          <div class="wb-step-list" role="group" aria-label="Walkthrough steps">${project.sections.map((section, i) =>
            `<button type="button" data-wb-step="${i}" aria-pressed="false">${section.tab}</button>`).join("")}</div>
          <div class="wb-sample"></div>
        </section>` : ""}
        ${studyhubCase ? "" : `<div class="wb-links">${project.playUrl ? `<a href="${project.playUrl}">Play Chess Arcade <span aria-hidden="true">↗</span></a>` : ""}<a href="${project.url}">${project.urlLabel} <span aria-hidden="true">↗</span></a>${project.evidence ?
          `<a href="${project.evidence}">${project.evidenceLabel} <span aria-hidden="true">↗</span></a>` : ""}</div>`}
      </article>
    `;
    if (proof) {
      const target = caseArea.querySelector(".wb-proof");
      const role = studyhubCase && proof.querySelector(".studyhub-role");
      if (role) caseArea.querySelector(".wb-role-slot").append(role.cloneNode(true));
      const selectors = studyhubCase
        ? [".studyhub-implementation", ".studyhub-contributions", ".studyhub-proof-links", ".studyhub-gallery"]
        : [".build-decisions", ".night-shift-art"];
      for (const selector of selectors) {
        const piece = proof.querySelector(selector);
        if (piece) {
          const copy = piece.cloneNode(true);
          if (selector === ".studyhub-gallery") copy.hidden = false;
          target.append(copy);
        }
      }
    }
    if (project.id === "impactvault" && impactProof)
      caseArea.querySelector(".wb-proof").append(impactProof.cloneNode(true));
    if (!project.sections) return;
    function selectStep(step) {
      const section = project.sections[step];
      if (!section) return;
      caseArea.querySelectorAll("[data-wb-step]").forEach(button =>
        button.setAttribute("aria-pressed", String(Number(button.dataset.wbStep) === step)));
      const sample = caseArea.querySelector(".wb-sample");
      sample.innerHTML = `<h4>${section.title}</h4>${featureMarkup(section)}<p>${section.comment}</p>`;
      sample.classList.toggle("wb-sample-light", section.type.startsWith("study"));
      if (!preferences?.matches) sample.animate?.([{opacity:.64,transform:"translateY(3px)"},{opacity:1,transform:"translateY(0)"}], {duration:160,easing:"ease-out"});
    }
    caseArea.querySelector(".wb-step-list").addEventListener("click", event => {
      const button = event.target.closest("[data-wb-step]");
      if (button) selectStep(Number(button.dataset.wbStep));
    });
    selectStep(0);
  }

  function setAddress(slug) {
    const hash = "#projects" + (slug ? "/" + slug : "");
    if (location.hash.startsWith("#projects") && location.hash !== hash)
      history.pushState(history.state, "", hash);
  }

  shell.querySelector(".wb-mode").addEventListener("click", event => {
    const button = event.target.closest("[data-wb-view]");
    if (!button) return;
    const view = button.dataset.wbView;
    changeView(view);
    if (view === "featured" && index < 0) selectProject(0);
    setAddress(view === "archive" ? "archive" : projects[index].id);
  });
  shell.querySelector(".wb-projects").addEventListener("click", event => {
    const button = event.target.closest("[data-wb-project]");
    if (!button) return;
    const next = projects.findIndex(item => item.id === button.dataset.wbProject);
    if (next < 0) return;
    if (next !== index) selectProject(next);
    setAddress(button.dataset.wbProject);
  });
  function onRoute() {
    const [pageName, slug] = location.hash.slice(1).split("/");
    if (pageName !== "projects") return;
    if (slug === "archive") return changeView("archive");
    const match = projects.findIndex(item => item.id === slug);
    changeView("featured");
    const next = Math.max(0, match);
    if (next !== index) selectProject(next);
  }
  onRoute();
  // Keyboard readers may already be using the HTML case when this module arrives.
  if (priorFocus && caseArea.firstElementChild?.id === priorCase) {
    const replacement = priorFocus.matches("a")
      ? Array.from(caseArea.querySelectorAll("a")).find(link => link.href === priorFocus.href)
      : caseArea.querySelector("h3");
    replacement?.focus({preventScroll:true});
    if (priorFocus.matches("a")) replacement?.scrollIntoView({block:"center"});
  }
  window.addEventListener("hashchange", onRoute);
  enhanceArchive(archive);
};

function enhanceArchive(archive) {
  const tools = archive.querySelector(".repo-tools");
  const list = archive.querySelector("#repo-list");
  const status = archive.querySelector("#repo-state");
  const search = archive.querySelector("#repo-filter");
  if (!tools || !list || !search || !status) return;
  archive.classList.add("wb-repository");
  // Keep the native, auto-updated repository data source. Sort/filter only its displayed rows.
  const filters = document.createElement("div");
  filters.className = "wb-repo-filters";
  filters.innerHTML = `
    <label>Include <select class="wb-repo-kind"><option value="all">All repositories</option><option value="original">Original repositories</option><option value="forks">Forks only</option></select></label>
    <label>Sort <select class="wb-repo-sort"><option value="new">Newest first</option><option value="az">Name A–Z</option></select></label>
  `;
  tools.after(filters);
  const summary = document.createElement("p");
  summary.className = "wb-archive-message";
  summary.setAttribute("role", "status");
  status.after(summary);
  const more = document.createElement("button");
  more.type = "button";
  more.className = "wb-more";
  more.hidden = true;
  more.textContent = "Show more repositories";
  list.after(more);
  const kind = filters.querySelector(".wb-repo-kind");
  const sort = filters.querySelector(".wb-repo-sort");
  const pageSize = 8;
  let limit = pageSize;
  const recorded = new WeakMap();
  let seen = 0;
  const observe = () => observer.observe(list, {childList:true});
  function paint() {
    observer.disconnect();
    const rows = Array.from(list.children);
    rows.forEach(row => { if (!recorded.has(row)) recorded.set(row, seen++); });
    rows.sort(sort.value === "az"
      ? (a,b) => a.querySelector("a")?.textContent.localeCompare(b.querySelector("a")?.textContent ?? "", undefined, {sensitivity:"base"}) ?? 0
      : (a,b) => recorded.get(a)-recorded.get(b));
    const filterKind = kind.value || "all";
    let selected = 0;
    for (const row of rows) {
      const tags = (row.querySelector(".stack")?.textContent ?? "").split(" · ");
      const isFork = tags.includes("Fork");
      const relevant = filterKind === "all" || (filterKind === "forks" ? isFork : !isFork);
      row.hidden = !relevant || ++selected > limit;
      list.append(row);
    }
    summary.hidden = !rows.length && (!search.value || /unavailable|fetching/i.test(status.textContent));
    summary.textContent = selected ? `Showing ${Math.min(selected, limit)} of ${selected} matching repositories.` : "No repositories match these filters.";
    more.hidden = selected <= limit;
    observe();
  }
  const observer = new MutationObserver(paint);
  const reFilter = () => { limit = pageSize; paint(); };
  sort.addEventListener("change", reFilter);
  kind.addEventListener("change", reFilter);
  search.addEventListener("input", reFilter);
  more.addEventListener("click", event => {
    const priorLimit = limit;
    limit += pageSize;
    paint();
    // Keyboard activation starts at the new links, which precede this button in tab order.
    // On the last batch, move focus before the now-hidden control strands it.
    if (event.detail === 0 || more.hidden)
      Array.from(list.children).filter(row => !row.hidden)[priorLimit]?.querySelector("a")?.focus();
  });
  paint();
}
if (typeof document !== "undefined") start();
