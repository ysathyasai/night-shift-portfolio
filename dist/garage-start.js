/* Projects don't depend on the garage or renderer. The home initially paints
   a small illustration, then wakes the 3D engine once that frame is visible. */
(() => {
  const start = document.getElementById("start-driving");
  const indicator = document.getElementById("garage-load-status");
  const reveal = document.getElementById("arrival-film");
  const skip = document.getElementById("arrival-skip");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const onHome = () => document.body.dataset.station === "home";
  let world, pending = 0, revealTimer, queued = false;
  let dead = false;

  function mark(name) { globalThis.performance?.mark?.(name); }
  function busy(message = "") {
    start.setAttribute("aria-busy", message ? "true" : "false");
    indicator.textContent = message;
    indicator.hidden = !message;
  }
  function hideReveal() {
    clearTimeout(revealTimer);
    if (document.activeElement === skip && !onHome()) document.querySelector("#drawer-body")?.focus({preventScroll:true});
    else if (document.activeElement === skip) document.getElementById("orbit-reset")?.focus({preventScroll:true});
    reveal.hidden = true;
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
  function warmHomeAfterPaint() {
    if (!onHome() || queued || world || dead) return;
    queued = true;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      queued = false;
      if (onHome()) engine().catch(() => {});
    }));
  }

  // A deferred script runs after the plain portfolio links and app routing.
  // It is safe to enter work immediately; direct hashes don't load Three.js.
  mark("nightshift:projects-usable");
  warmHomeAfterPaint();
  window.addEventListener("stationchange", () => {
    pending++;
    hideReveal();
    if (!dead) busy();
    warmHomeAfterPaint();
  });
  start.addEventListener("click", async () => {
    if (dead || !onHome()) return;
    mark("nightshift:start-request");
    const request = ++pending;
    if (!document.body.classList.contains("world-ready")) busy("Opening the garage…");
    try {
      await engine();
      if (request !== pending || !onHome()) return;
      busy();
      if (!motion.matches) {
        reveal.hidden = false;
        revealTimer = setTimeout(hideReveal, 900);
      }
      window.dispatchEvent(new Event("nightshift:start-drive"));
      mark("nightshift:drive-usable");
    } catch { /* The Projects link stays usable. */ }
  });
  skip.addEventListener("click", hideReveal);
  motion.addEventListener?.("change", () => { if (motion.matches) hideReveal(); });

  // On direct station visits, an explicit tour action may opt into 3D.
  document.getElementById("tour-next").addEventListener("click", async event => {
    if (document.body.classList.contains("world-ready")) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const request = ++pending, panel = document.body.dataset.station;
    const tourButton = event.currentTarget;
    tourButton.setAttribute("aria-busy", "true");
    try {
      await engine();
      if (request === pending && document.body.dataset.station === panel) {
        window.dispatchEvent(new Event("nightshift:next-tour"));
      }
    } catch {
      document.getElementById("world-status").textContent = "The 3D tour is unavailable. Use the station menu to explore.";
    } finally {
      tourButton.setAttribute("aria-busy", "false");
    }
  }, {capture:true});
})();
