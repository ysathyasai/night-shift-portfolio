// Night Shift's navigation dock: a progressive disclosure, not a focus trap.
const mast = document.querySelector(".mast");
const rail = mast?.querySelector(":scope > nav");

if (mast && rail) {
  const dock = document.createElement("div");
  dock.className = "retro-dock";

  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "retro-menu";
  trigger.setAttribute("aria-controls", rail.id || (rail.id = "night-station-rail"));
  trigger.setAttribute("aria-expanded", "false");
  trigger.setAttribute("aria-label", "Station menu");

  const led = document.createElement("i");
  led.className = "retro-menu-led";
  led.setAttribute("aria-hidden", "true");
  const label = document.createElement("span");
  label.textContent = "Menu";
  const chevron = document.createElement("i");
  chevron.className = "retro-menu-chevron";
  chevron.setAttribute("aria-hidden", "true");
  trigger.append(led, label, chevron);

  // The explicit pin also makes the difference between a preview and a persistent menu discoverable.
  const pin = document.createElement("button");
  pin.type = "button";
  pin.className = "retro-pin";
  pin.setAttribute("aria-pressed", "false");
  pin.textContent = "Pin open";
  pin.hidden = true;

  rail.before(dock);
  dock.append(trigger, rail);
  rail.append(pin);
  mast.classList.add("retro-ready");
  rail.classList.add("retro-rail");

  const canHover = matchMedia("(any-hover: hover) and (any-pointer: fine)");
  let hovered = false;
  let focusWithin = false;
  let pinned = false;
  let explicitOpen = false;
  let suppressed = false;
  let touch = false;
  let leaveTimer;

  const opened = () => explicitOpen || pinned || (!suppressed && (hovered || focusWithin));

  function render() {
    const show = opened();
    dock.dataset.open = String(show);
    dock.dataset.pinned = String(pinned);
    trigger.setAttribute("aria-expanded", String(show));
    rail.setAttribute("aria-hidden", String(!show));
    rail.inert = !show;
    pin.hidden = touch || !canHover.matches;
    pin.setAttribute("aria-pressed", String(pinned));
    pin.textContent = pinned ? "Unpin" : "Pin open";
  }

  function close({ restoreFocus = false } = {}) {
    clearTimeout(leaveTimer);
    explicitOpen = false;
    pinned = false;
    suppressed = true;
    // Move focus before applying inert, so Escape and the close toggle never strand focus.
    if (restoreFocus && rail.contains(document.activeElement)) trigger.focus({ preventScroll: true });
    render();
  }

  dock.addEventListener("pointerenter", event => {
    if (event.pointerType === "touch" || !canHover.matches) return;
    touch = false;
    clearTimeout(leaveTimer);
    hovered = true;
    suppressed = false;
    render();
  });
  dock.addEventListener("pointerleave", event => {
    if (event.pointerType === "touch") return;
    hovered = false;
    if (!focusWithin) suppressed = false;
    // Briefly retain the open target when crossing the edge of the plastic bezel.
    clearTimeout(leaveTimer);
    leaveTimer = setTimeout(render, 140);
  });
  dock.addEventListener("focusin", event => {
    if (touch) return;
    focusWithin = true;
    if (!dock.contains(event.relatedTarget)) suppressed = false;
    render();
  });
  dock.addEventListener("focusout", event => {
    if (dock.contains(event.relatedTarget)) return;
    focusWithin = false;
    if (!hovered) suppressed = false;
    render();
  });

  trigger.addEventListener("pointerdown", event => {
    touch = event.pointerType === "touch";
    if (touch) {
      // Touch-generated focus is not a hover or a keyboard preview.
      hovered = false;
      focusWithin = false;
    }
  });
  trigger.addEventListener("click", () => {
    if (touch || !canHover.matches) {
      if (explicitOpen) close({ restoreFocus: true });
      else {
        explicitOpen = true;
        suppressed = false;
        render();
      }
    } else if (pinned || explicitOpen) close({ restoreFocus: true });
    else {
      pinned = true;
      suppressed = false;
      render();
    }
  });

  pin.addEventListener("click", () => {
    if (pinned) {
      close({ restoreFocus: true });
    } else {
      pinned = true;
      suppressed = false;
      render();
    }
  });

  rail.addEventListener("click", event => {
    if (!event.target.closest("a[href]")) return;
    // Selecting a route closes a transient menu; a deliberate desktop pin stays open.
    if (!pinned || touch) close({ restoreFocus: true });
  });
  document.addEventListener("pointerdown", event => {
    if (opened() && !dock.contains(event.target) && (!pinned || event.pointerType === "touch")) {
      close({ restoreFocus: true });
    }
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Tab" && touch) {
      // A hardware keyboard may be used after touching a hybrid display.
      touch = false;
      render();
    }
    if (event.key !== "Escape" || !opened() || event.defaultPrevented) return;
    const within = dock.contains(document.activeElement);
    if (!within && !hovered && !explicitOpen && !pinned) return;
    if (!within && document.querySelector("dialog[open]")) return;
    event.preventDefault();
    event.stopPropagation();
    close({ restoreFocus: true });
  }, true);
  canHover.addEventListener("change", () => {
    hovered = false;
    if (!canHover.matches) pinned = false;
    render();
  });
  render();
}
