/* Site behaviour: measured navigation, header state, dialog fallbacks, gallery lightbox, blog filter. */
(() => {
  const d = document;

  // Popover API: load the polyfill only where native support is missing.
  if (!Object.hasOwn(HTMLElement.prototype, "popover")) {
    import("https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js").catch(() => {});
  }

  const isOpen = (el) => {
    try { return el.matches(":popover-open"); } catch { return false; }
  };

  // Navigation: inline when the whole row fits, popover menu when it does not. No fixed breakpoint.
  const header = d.querySelector(".site-header");
  if (header) {
    const inner = header.querySelector(".header-inner");
    const menu = header.querySelector(".site-menu");
    let lastWidth = 0;

    const sync = (force = false) => {
      const width = inner.clientWidth;
      const wasWide = header.classList.contains("is-wide");
      // While collapsed, only remeasure when the header has grown (avoids layout thrash on shrink).
      if (!force && !wasWide && width <= lastWidth) { lastWidth = width; return; }
      lastWidth = width;
      const wasOpen = isOpen(menu);
      header.classList.add("is-measuring", "is-wide");
      menu.removeAttribute("popover");
      const wide = inner.scrollWidth <= inner.clientWidth;
      if (!wide) {
        header.classList.remove("is-wide");
        menu.setAttribute("popover", "auto");
        if (wasOpen && typeof menu.showPopover === "function") menu.showPopover();
      }
      requestAnimationFrame(() => header.classList.remove("is-measuring"));
    };

    const ro = new ResizeObserver(() => sync());
    ro.observe(header);
    ro.observe(menu);
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(() => sync(true));

    // Same-page links (e.g. about.html#contact while on the about page) close the open menu.
    menu.addEventListener("click", (e) => {
      if (e.target.closest("a") && isOpen(menu) && typeof menu.hidePopover === "function") menu.hidePopover();
    });

    const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 24);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  // Invoker Commands fallback (command / commandfor) for older engines.
  if (!("commandForElement" in HTMLButtonElement.prototype)) {
    d.addEventListener("click", (e) => {
      const button = e.target.closest("button[commandfor]");
      if (!button) return;
      const target = d.getElementById(button.getAttribute("commandfor"));
      if (!(target instanceof HTMLDialogElement)) return;
      const command = button.getAttribute("command");
      if (command === "show-modal" && !target.open) target.showModal();
      else if (command === "close") target.close();
    });
  }

  // Light-dismiss fallback where <dialog closedby> is unsupported (Safari).
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    const outside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    for (const dialog of d.querySelectorAll('dialog[closedby="any"]')) {
      let pressedOutside = false;
      dialog.addEventListener("pointerdown", (e) => { pressedOutside = outside(e, dialog); });
      dialog.addEventListener("pointerup", (e) => { if (pressedOutside && outside(e, dialog)) dialog.close(); });
    }
  }

  // Facilities gallery: links open the full image; with script they open the shared lightbox.
  const lightbox = d.getElementById("lightbox");
  if (lightbox) {
    const img = lightbox.querySelector("img");
    const title = lightbox.querySelector(".cap-title");
    const num = lightbox.querySelector(".num");
    for (const link of d.querySelectorAll("[data-lightbox]")) {
      link.addEventListener("click", (e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        img.src = link.getAttribute("href");
        img.alt = link.dataset.alt || "";
        img.width = Number(link.dataset.w);
        img.height = Number(link.dataset.h);
        title.textContent = link.dataset.title;
        num.textContent = link.dataset.num;
        lightbox.showModal();
      });
    }
  }

  // Blog category filter (the controls stay hidden without script).
  const filters = d.querySelector("[data-filters]");
  if (filters) {
    const items = [...d.querySelectorAll("[data-cat]")];
    const status = d.getElementById("filter-status");
    filters.hidden = false;
    filters.addEventListener("click", (e) => {
      const button = e.target.closest("button[data-filter]");
      if (!button) return;
      for (const b of filters.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b === button));
      const value = button.dataset.filter;
      let shown = 0;
      for (const item of items) {
        const show = value === "all" || item.dataset.cat === value;
        item.hidden = !show;
        if (show) shown += 1;
      }
      // Announcement text comes from the page, so each language supplies its own wording.
      status.textContent = shown === 1 ? status.dataset.one : status.dataset.many.replace("{n}", shown);
    });
  }
})();
