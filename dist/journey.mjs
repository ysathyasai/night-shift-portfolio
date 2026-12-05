const stops = Object.freeze([
  {
    date:"2025-04-14", label:"14 APR 2025", tag:"First builds", title:"Chess, without leaving the terminal",
    summary:"I built a Python chess game you can play with algebraic notation.",
    detail:"I used python-chess for move validation and the board rules. The program can undo a move and save game history as PGN.",
    links:[
      ["Read the project write-up","https://medium.com/@ysathyasai/i-built-a-fully-functional-terminal-chess-game-in-python-because-why-not-b309b1b05b6c"],
      ["See the code","https://github.com/ysathyasai/Chess-Mini-Python-Project"],
    ],
  },
  {
    date:"2025-05-09", label:"09 MAY 2025", tag:"Linux on Android", title:"A language model running on my phone",
    summary:"I tried Tiny LLaMA locally on Android, with Termux, Debian, and Ollama.",
    detail:"The write-up records the setup and the performance limits I ran into on the phone. It was an experiment, not an app release.",
    links:[
      ["Read the experiment notes","https://medium.com/@ysathyasai/my-phone-was-melting-oh-wait-its-just-tiny-llama-running-in-termux-22b632e88efd"],
    ],
  },
  {
    date:"2025-11-23", label:"23 NOV 2025", tag:"Team capstone", title:"Development and documentation on StudyHub",
    summary:"Our capstone brought notes, tasks, and a timetable into one Flutter app.",
    detail:"The date marks the public repository’s initial commit, not when we began the capstone. I contributed to development and wrote the setup, build, and usage guides.",
    links:[
      ["Read my StudyHub case study","#projects/studyhub"],
      ["Inspect the notes service","https://github.com/ysathyasai/StudyHub/blob/e53620ae6825f1dae29e317c0f546e87a1995b6b/lib/services/note_service.dart"],
    ],
  },
  {
    date:"2026-11-09", label:"09 NOV 2026", tag:"Open-source docs", title:"A contributor improved the Termux guide",
    summary:"I merged a community README improvement into my Termux reference.",
    detail:"The repository organizes setup by tool, language, and use case. The merged pull request is credited to GitHub contributor webbrain-one.",
    links:[
      ["See the merged pull request","https://github.com/ysathyasai/Termux/pull/2"],
      ["Browse the guide","https://github.com/ysathyasai/Termux/blob/main/Guide.md"],
    ],
  },
  {
    date:"2026-11-18", label:"18 NOV 2026", tag:"Practice log", title:"Day 0 of data structures in C++",
    summary:"I wrote down a plan to practice algorithms deliberately and track my mistakes.",
    detail:"The original post’s title says Java, but its roadmap and practice setup are in C++. I’m starting with fundamentals and complexity before moving into more advanced problems.",
    links:[
      ["Read the Day 0 post","https://dev.to/ysathyasai/day-0-starting-my-dsa-journey-with-java-time-to-level-up-b7o"],
    ],
  },
  {
    label:"NOW", tag:"Education", title:"Second-year CSM student",
    summary:"I’m studying at VNRVJIET in Hyderabad and concentrating on data structures in C++.",
    detail:"I’m looking for software internships where I can build, document, and learn on a team.",
    links:[
      ["Read my profile","#about"],
      ["Get in touch","#contact"],
    ],
  },
]);

function mount(root) {
  if (!root || root.dataset.journeyReady === "true") return;
  root.dataset.journeyReady = "true";
  const map = document.createElement("section");
  map.className = "jy-manifest";
  map.setAttribute("aria-label","Milestone timeline");
  const station = (stop,index) => {
    const timing = stop.date ? `<time datetime="${stop.date}">${stop.label}</time>` : `<span>${stop.label}</span>`;
    return `<li class="jy-stop${stop.date ? "" : " jy-now"}">
      <span class="jy-mark" aria-hidden="true">${String(index+1).padStart(2,"0")}</span>
      <details class="jy-record">
        <summary>
          <span class="jy-route">${timing}<span class="jy-tag">${stop.tag}</span></span>
          <span class="jy-title">${stop.title}</span>
          <span class="jy-summary">${stop.summary}</span>
          <span class="jy-arrow" aria-hidden="true"></span>
        </summary>
        <div class="jy-details">
          <p>${stop.detail}</p>
          <ul class="jy-evidence">${stop.links.map(([text,url])=>`<li><a href="${url}">${text}${url.startsWith("https:") ? ' <span aria-hidden="true">↗</span>' : ""}</a></li>`).join("")}</ul>
        </div>
      </details>
    </li>`;
  };
  map.innerHTML = `<div class="jy-board">
      <span class="jy-board-name"><i aria-hidden="true"></i> Night Shift / Route log</span>
      <span class="jy-board-count">${String(stops.length).padStart(2,"0")} stops</span>
    </div>
    <p class="jy-key">Earlier builds <span aria-hidden="true">→</span> current work. Open any stop for the source.</p>
    <ol class="jy-track" tabindex="-1">${stops.map(station).join("")}</ol>`;
  root.append(map);
}
if (typeof document !== "undefined") mount(document.getElementById("journey-mount"));
