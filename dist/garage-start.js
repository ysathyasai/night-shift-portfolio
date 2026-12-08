/* The garage enhances the page; routes and the portfolio never wait for the renderer. */
(() => {
  const state = document.body;
  const indicator = document.getElementById("garage-load-status");
  const welcomeStatus = document.getElementById("garage-welcome-status");
  const film = document.getElementById("arrival-film");
  const skipReveal = document.getElementById("arrival-skip");
  const signal = document.getElementById("garage-signal-text");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const mobileTour = document.getElementById("tour-mobile");
  const mobileControls = matchMedia("(max-width: 760px), (pointer: coarse)");
  const raceLoad = document.getElementById("race-load");
  const tourNext = document.getElementById("tour-next");
  const stationLaunchers = [tourNext, raceLoad, ...document.querySelectorAll("[data-drive-start]")];
  const stationFallback = document.getElementById("station-engine-fallback");
  const fallbackLink = document.getElementById("station-engine-fallback-link");
  const recover = document.getElementById("wreck-recover");
  recover.addEventListener("click", () => {
    const focused = document.activeElement === recover;
    document.getElementById("cart-reset").click();
    if (focused) document.getElementById("content").focus({preventScroll:true});
  });
  const wanted = () => state.dataset.station === "home" && state.dataset.homeView === "garage" && state.dataset.driveRequested === "true";
  const ready = () => state.classList.contains("world-ready");
  let world, pending = 0, dead = false, revealDone = false, revealTimer;

  function hideReveal() {
    clearTimeout(revealTimer);
    const restore = document.activeElement === skipReveal;
    film.hidden = true;
    delete film.dataset.phase;
    delete state.dataset.garageReveal;
    if (restore) document.getElementById("content").focus({preventScroll:true});
  }
  function showReveal(phase) {
    film.dataset.phase = phase;
    state.dataset.garageReveal = phase;
    signal.textContent = phase === "loading" ? "Starting engine" : "Garage open";
    film.hidden = false;
  }
  skipReveal.addEventListener("click", () => {
    revealDone = true;
    hideReveal();
  });
  reducedMotion.addEventListener?.("change", () => {
    if (reducedMotion.matches) hideReveal();
  });

  function mark(name) { globalThis.performance?.mark?.(name); }
  function unavailable() {
    if (dead) return;
    dead = true;
    hideReveal();
    state.dataset.engineUnavailable = "true";
    state.classList.remove("world-ready");
    state.dataset.roaming = "false";
    welcomeStatus.hidden = true;
    indicator.textContent = "3D is unavailable here. All projects and contact details are still accessible.";
    indicator.hidden = false;
    const moveFocus = state.dataset.station !== "home" &&
      stationLaunchers.includes(document.activeElement);
    for (const button of stationLaunchers) button.disabled = true;
    stationFallback.hidden = false;
    if (moveFocus) fallbackLink.focus();
    window.dispatchEvent(new Event("nightshift:world-unavailable"));
  }
  function engine() {
    if (dead) return Promise.reject(Error("3D unavailable"));
    window.nightShiftExhibitStyles?.("drive");
    if (ready()) return Promise.resolve();
    return world ??= new Promise((resolve, reject) => {
      let settled = false;
      const wait = new MutationObserver(() => { if (ready()) settle(); });
      const failed = () => settle(Error("engine unavailable"));
      const timeout = setTimeout(failed, 15000);
      function settle(error) {
        if (settled) return;
        settled = true;
        wait.disconnect();
        clearTimeout(timeout);
        window.removeEventListener("nightshift:renderer-failed", failed);
        if (error) {
          unavailable();
          reject(error);
        } else {
          mark("nightshift:world-ready");
          resolve();
        }
      }
      wait.observe(state, {attributes:true, attributeFilter:["class"]});
      window.addEventListener("nightshift:renderer-failed", failed, {once:true});
      import("./world.mjs?v=fastest-record1").catch(failed);
    });
  }
  window.addEventListener("nightshift:renderer-failed", unavailable);
  function syncMobileTour() { mobileTour.hidden = !mobileControls.matches; }
  syncMobileTour();
  mobileControls.addEventListener?.("change", syncMobileTour);
  mobileTour.addEventListener("click", () => {
    if (wanted() && ready()) window.dispatchEvent(new Event("nightshift:next-tour"));
  });

  mark("nightshift:projects-usable");
  async function syncView() {
    const request = ++pending;
    welcomeStatus.hidden = true;
    if (!wanted() || dead) { hideReveal(); return; }
    if (!ready()) {
      welcomeStatus.textContent = "Opening the 3D garage…";
      welcomeStatus.hidden = false;
      if (!revealDone && !reducedMotion.matches && film.hidden) showReveal("loading");
    }
    try {
      // Allow the static controls and art to paint before initializing Three.js.
      await new Promise(resolve => setTimeout(resolve, 0));
      if (request !== pending || !wanted()) return;
      mark("nightshift:start-request");
      await engine();
      if (request !== pending || !wanted()) return;
      welcomeStatus.hidden = true;
      if (state.dataset.roaming !== "true") window.dispatchEvent(new Event("nightshift:start-drive"));
      mark("nightshift:drive-usable");
      if (!film.hidden && film.dataset.phase === "loading") {
        if (!reducedMotion.matches) {
          revealDone = true;
          showReveal("ready");
          revealTimer = setTimeout(hideReveal, 900);
        } else hideReveal();
      }
    } catch {}
  }
  window.addEventListener("nightshift:viewchange", syncView);
  syncView();

  // Direct station links never start the engine; these activities opt in on click.
  for (const button of stationLaunchers) {
    button.addEventListener("click", async event => {
      if (dead) return;
      if (ready() && button !== raceLoad) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (button.getAttribute("aria-busy") === "true") return;
      const request = ++pending, panel = state.dataset.station;
      const oldLabel = button.textContent;
      button.setAttribute("aria-busy", "true");
      button.textContent = "Opening the garage…";
      try {
        await engine();
        if (request !== pending || state.dataset.station !== panel) return;
        if (button === raceLoad) {
          await globalThis.nightShiftRace?.();
          if (request !== pending || state.dataset.station !== panel) return;
          if (document.activeElement === raceLoad && state.classList.contains("keyboard"))
            document.querySelector("#race-options button")?.focus({preventScroll:true});
          raceLoad.hidden = true;
        } else if (button === tourNext) window.dispatchEvent(new Event("nightshift:next-tour"));
        else button.click();
      } catch {
        button.textContent = "3D unavailable";
        button.disabled = true;
        document.getElementById("world-status").textContent = "The 3D scene is unavailable. Use Projects, About, and Contact to keep browsing.";
      } finally {
        if (!button.disabled) button.textContent = oldLabel;
        button.setAttribute("aria-busy", "false");
      }
    }, {capture:true});
  }
})();
