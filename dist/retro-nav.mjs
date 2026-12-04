// One disclosure for the entire site: hover previews the menu; click or tap toggles it.
const mast = document.querySelector(".mast");
const rail = mast?.querySelector(".site-menu-links");

if (mast && rail) {
  const dock = document.createElement("div");
  dock.className = "retro-dock";

  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "retro-menu";
  trigger.setAttribute("aria-label", "Menu");
  trigger.setAttribute("aria-controls", rail.id ||= "night-station-rail");
  trigger.innerHTML = '<i class="retro-menu-led" aria-hidden="true"></i><span>Menu</span><i class="retro-menu-chevron" aria-hidden="true"></i>';

  rail.before(dock);
  dock.append(trigger, rail);
  mast.classList.add("retro-ready");
  rail.classList.add("retro-rail");

  const canHover = matchMedia("(any-hover: hover) and (any-pointer: fine)");
  let hovered = false, keyboardFocus = false, toggled = false, suppressed = false;
  let leaveTimer;
  const opened = () => toggled || (!suppressed && (hovered || keyboardFocus));

  function render() {
    const show = opened();
    dock.dataset.open = String(show);
    trigger.setAttribute("aria-expanded", String(show));
    rail.setAttribute("aria-hidden", String(!show));
    rail.inert = !show;
  }

  function close(restoreFocus = false) {
    clearTimeout(leaveTimer);
    toggled = false;
    suppressed = true;
    if (restoreFocus && rail.contains(document.activeElement))
      trigger.focus({preventScroll:true});
    render();
  }

  dock.addEventListener("pointerenter", event => {
    if (event.pointerType === "touch" || !canHover.matches) return;
    clearTimeout(leaveTimer);
    hovered = true;
    suppressed = false;
    render();
  });
  dock.addEventListener("pointerleave", event => {
    if (event.pointerType === "touch") return;
    clearTimeout(leaveTimer);
    leaveTimer = setTimeout(() => {
      hovered = false;
      if (!keyboardFocus) suppressed = false;
      render();
    }, 140);
  });

  dock.addEventListener("focusin", event => {
    if (!event.target.matches(":focus-visible")) return;
    keyboardFocus = true;
    if (!dock.contains(event.relatedTarget)) suppressed = false;
    render();
  });
  dock.addEventListener("focusout", event => {
    if (dock.contains(event.relatedTarget)) return;
    keyboardFocus = false;
    if (!toggled) render();
  });

  trigger.addEventListener("pointerdown", event => {
    if (event.pointerType === "touch") {
      hovered = false;
      keyboardFocus = false;
    }
  });
  trigger.addEventListener("click", () => {
    if (toggled) close(true);
    else {
      toggled = true;
      suppressed = false;
      render();
    }
  });

  rail.addEventListener("click", event => {
    if (event.target.closest("a[href],button[data-chat-launch]")) close(true);
  });
  document.addEventListener("pointerdown", event => {
    if (opened() && !dock.contains(event.target)) close(true);
  });
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !opened() || event.defaultPrevented ||
        document.querySelector("dialog[open]")) return;
    event.preventDefault();
    event.stopPropagation();
    close(true);
  }, true);
  canHover.addEventListener("change", () => {
    hovered = false;
    render();
  });
  render();
}
