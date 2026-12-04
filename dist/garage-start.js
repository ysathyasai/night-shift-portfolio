/* The static home and projects are usable without loading the renderer. */
(() => {
  const start = document.getElementById("start-driving");
  const indicator = document.getElementById("garage-load-status");
  const reveal = document.getElementById("arrival-film");
  const signal = document.getElementById("garage-signal-text");
  const mobileTour = document.getElementById("tour-mobile");
  const mobileControls = matchMedia("(max-width: 760px)");
  const raceLoad = document.getElementById("race-load");
  const skip = document.getElementById("arrival-skip");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const onHome = () => document.body.dataset.station === "home";
  let world, pending = 0, revealTimer;
  let starting = false;
  let dead = false;

  function mark(name) { globalThis.performance?.mark?.(name); }
  function busy(message = "") {
    start.setAttribute("aria-busy", message ? "true" : "false");
    indicator.textContent = message;
    indicator.hidden = !message;
  }
  function hideReveal(destination) {
    clearTimeout(revealTimer);
    if (document.activeElement === skip) {
      const focus = destination ?? (!onHome()
        ? document.querySelector("#drawer-body")
        : document.getElementById("orbit-reset"));
      focus?.focus({preventScroll:true});
    }
    reveal.hidden = true;
    delete reveal.dataset.phase;
  }
  function showReveal(phase) {
    reveal.dataset.phase = phase;
    signal.textContent = phase === "loading" ? "Starting engine" : "Garage open";
    reveal.hidden = false;
  }
  function engine() {
    if (document.body.classList.contains("world-ready")) return Promise.resolve();
    return world ??= new Promise((resolve, reject) => {
      const wait = new MutationObserver(() => {
        if (document.body.classList.contains("world-ready")) settle();
      });
      const unavailable = () => settle(Error("engine unavailable"));
      const timeout = setTimeout(unavailable, 25000);
      function settle(error) {
        wait.disconnect();
        clearTimeout(timeout);
        window.removeEventListener("nightshift:world-unavailable", unavailable);
        if (error) reject(error);
        else {
          if (document.activeElement === raceLoad) document.querySelector("#race-options button")?.focus({preventScroll:true});
          raceLoad.hidden = true;
          mark("nightshift:world-ready");
          resolve();
        }
      }
      wait.observe(document.body, {attributes:true, attributeFilter:["class"]});
      window.addEventListener("nightshift:world-unavailable", unavailable, {once:true});
      import("./world.mjs?v=garage2").catch(unavailable);
    }).catch(error => {
      dead = true;
      if (onHome()) busy("The 3D scene couldn’t start. You can still view the projects.");
      start.setAttribute("aria-busy", "false");
      start.disabled = true;
      throw error;
    });
  }
  function syncMobileTour() {
    if (mobileTour) mobileTour.hidden = !mobileControls.matches;
  }
  syncMobileTour();
  mobileControls.addEventListener?.("change", syncMobileTour);
  mobileTour?.addEventListener("click", () => {
    if (onHome() && document.body.classList.contains("world-ready"))
      window.dispatchEvent(new Event("nightshift:next-tour"));
  });

  // Only Start engine or an explicit tour action starts the download.
  mark("nightshift:projects-usable");
  window.addEventListener("stationchange", () => {
    pending++;
    starting = false;
    hideReveal();
    if (!dead) busy();
    else if (onHome()) {
      busy("The 3D scene couldn’t start. You can still view the projects.");
      start.setAttribute("aria-busy", "false");
    }
  });
  start.addEventListener("click", async () => {
    if (dead || starting || !onHome()) return;
    mark("nightshift:start-request");
    const request = ++pending;
    starting = true;
    const cold = !document.body.classList.contains("world-ready");
    if (cold) busy("Opening the garage…");
    if (!motion.matches) showReveal(cold ? "loading" : "ready");
    try {
      await engine();
      if (request !== pending || !onHome()) return;
      busy();
      if (!reveal.hidden && !motion.matches) {
        showReveal("ready");
        revealTimer = setTimeout(hideReveal, 900);
      }
      window.dispatchEvent(new Event("nightshift:start-drive"));
      mark("nightshift:drive-usable");
    } catch {
      if (request === pending && onHome()) hideReveal(document.querySelector('.hero-links a[href="#projects"]'));
    } finally {
      if (request === pending) starting = false;
    }
  });
  skip.addEventListener("click", () => hideReveal(starting ? start : undefined));
  motion.addEventListener?.("change", () => { if (motion.matches) hideReveal(starting ? start : undefined); });

  // Station activities still opt into 3D explicitly, even from direct links.
  const tourNext = document.getElementById("tour-next");
  for (const button of [tourNext, raceLoad, ...document.querySelectorAll("[data-drive-start]")]) {
    button.addEventListener("click", async event => {
      if (document.body.classList.contains("world-ready")) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (button.getAttribute("aria-busy") === "true") return;
      const request = ++pending, panel = document.body.dataset.station;
      const oldLabel = button.textContent;
      button.setAttribute("aria-busy", "true");
      button.textContent = "Opening the garage…";
      try {
        await engine();
        if (request !== pending || document.body.dataset.station !== panel) return;
        if (button === tourNext) window.dispatchEvent(new Event("nightshift:next-tour"));
        else if (button !== raceLoad) button.click();
      } catch {
        button.textContent = "3D unavailable";
        button.disabled = true;
        document.getElementById("world-status").textContent = "The 3D scene is unavailable. Use the station menu to explore.";
      } finally {
        if (!button.disabled) button.textContent = oldLabel;
        button.setAttribute("aria-busy", "false");
      }
    }, {capture:true});
  }
})();
