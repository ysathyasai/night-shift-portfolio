/* The garage enhances the page; routes and the portfolio never wait for the renderer. */
(() => {
  const state = document.body;
  const start = document.getElementById("start-driving");
  const indicator = document.getElementById("garage-load-status");
  const welcomeStatus = document.getElementById("garage-welcome-status");
  const mobileTour = document.getElementById("tour-mobile");
  const mobileControls = matchMedia("(max-width: 760px), (pointer: coarse)");
  const raceLoad = document.getElementById("race-load");
  const wanted = () => state.dataset.station === "home" && state.dataset.homeView === "garage";
  const ready = () => state.classList.contains("world-ready");
  let world, pending = 0, dead = false;

  function mark(name) { globalThis.performance?.mark?.(name); }
  function unavailable() {
    if (dead) return;
    dead = true;
    state.dataset.engineUnavailable = "true";
    state.classList.remove("world-ready");
    state.dataset.roaming = "false";
    welcomeStatus.hidden = true;
    indicator.textContent = "3D is unavailable here. All projects and contact details are still accessible.";
    indicator.hidden = false;
    start.hidden = true;
    raceLoad.disabled = true;
    window.dispatchEvent(new Event("nightshift:world-unavailable"));
  }
  function engine() {
    if (dead) return Promise.reject(Error("3D unavailable"));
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
      import("./world.mjs?v=garage-first").catch(failed);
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
    if (!wanted() || dead) return;
    if (!ready()) {
      welcomeStatus.textContent = "Opening the 3D garage…";
      welcomeStatus.hidden = false;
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
    } catch {}
  }
  window.addEventListener("nightshift:viewchange", syncView);
  syncView();

  // Direct station links never start the engine; these activities opt in on click.
  const tourNext = document.getElementById("tour-next");
  for (const button of [tourNext, raceLoad, ...document.querySelectorAll("[data-drive-start]")]) {
    button.addEventListener("click", async event => {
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
