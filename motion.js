(() => {
  "use strict";

  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  const finePointer = window.matchMedia?.("(hover: hover) and (pointer: fine)").matches ?? false;
  const timeouts = new WeakMap();

  function magnet(button) {
    if (button.dataset.motionMagnetReady || !finePointer || reduced) return;
    button.dataset.motionMagnetReady = "true";
    button.classList.add("motion-magnetic");
    button.addEventListener("pointermove", event => {
      if (event.pointerType !== "mouse") return;
      const rect = button.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - .5;
      const y = (event.clientY - rect.top) / rect.height - .5;
      button.style.setProperty("--motion-x", `${x * 7}px`);
      button.style.setProperty("--motion-y", `${y * 5}px`);
      button.style.setProperty("--motion-rx", `${-y * 3}deg`);
      button.style.setProperty("--motion-ry", `${x * 4}deg`);
    });
    button.addEventListener("pointerleave", () => {
      ["--motion-x", "--motion-y", "--motion-rx", "--motion-ry"].forEach(name => button.style.removeProperty(name));
    });
  }

  function glideTabs(holder) {
    if (!holder || holder.dataset.motionTabsReady) return;
    holder.dataset.motionTabsReady = "true";
    holder.classList.add("motion-tabs");
    const indicator = document.createElement("span");
    indicator.className = "motion-tab-indicator";
    indicator.setAttribute("aria-hidden", "true");
    holder.prepend(indicator);
    const update = () => {
      if (!indicator.isConnected) holder.prepend(indicator);
      const active = holder.querySelector(".menu-tab.active");
      if (!active) { indicator.style.width = "0px"; return; }
      indicator.style.width = `${active.offsetWidth}px`;
      indicator.style.height = `${active.offsetHeight}px`;
      indicator.style.transform = `translate3d(${active.offsetLeft}px,${active.offsetTop}px,0)`;
    };
    new MutationObserver(update).observe(holder, {childList:true,subtree:true,attributes:true,attributeFilter:["class"]});
    holder.addEventListener("click", event => { if (event.target.closest(".menu-tab")) requestAnimationFrame(update); });
    window.addEventListener("resize", update, {passive:true});
    requestAnimationFrame(update);
  }

  function attachHold(button) {
    if (button.dataset.motionHoldReady) return;
    button.dataset.motionHoldReady = "true";
    button.classList.add("motion-hold");
    button.setAttribute("aria-description", button.dataset.holdHelp || "Press and hold for one second to confirm");
    const state = {timer:0, start:0, progress:0, active:false, fired:false, allowProgrammatic:false, pointerId:null};
    const duration = Math.max(850, Math.min(1200, Number(button.dataset.holdDuration) || 1000));
    const label = button.dataset.holdLabel || "Hold to confirm";
    const paint = value => {
      state.progress = Math.max(0, Math.min(1, value));
      button.style.setProperty("--hold-progress", `${state.progress * 100}%`);
    };
    const finish = () => {
      if (!state.active || state.fired) return;
      state.active = false;
      state.fired = true;
      clearInterval(state.timer);
      paint(1);
      button.classList.remove("is-holding");
      button.classList.add("is-confirmed");
      button.dataset.holdLabel = "Confirmed";
      state.allowProgrammatic = true;
      button.click();
      state.allowProgrammatic = false;
      window.setTimeout(() => {
        if (!button.isConnected) return;
        button.classList.remove("is-confirmed");
        button.dataset.holdLabel = label;
        paint(0);
      }, 1000);
    };
    const start = event => {
      if (button.disabled || state.active || state.fired) return;
      if (event.type === "keydown" && event.repeat) return;
      if (event.type === "keydown" && event.key !== " " && event.key !== "Enter") return;
      if (event.type === "pointerdown" && event.button !== 0) return;
      event.preventDefault();
      state.active = true;
      state.start = performance.now();
      state.pointerId = event.pointerId ?? null;
      button.classList.add("is-holding");
      button.dataset.holdLabel = label;
      paint(0);
      clearInterval(state.timer);
      state.timer = window.setInterval(() => {
        const progress = (performance.now() - state.start) / duration;
        paint(progress);
        if (progress >= 1) finish();
      }, 24);
      if (event.type === "pointerdown" && button.setPointerCapture && event.pointerId !== undefined) {
        try { button.setPointerCapture(event.pointerId); } catch { /* Pointer capture is optional. */ }
      }
    };
    const release = event => {
      if (event.type === "keyup" && event.key !== " " && event.key !== "Enter") return;
      if (!state.active) {
        if (state.fired && (event.type === "pointerup" || event.type === "keyup")) state.fired = false;
        return;
      }
      if (state.pointerId !== null && event.pointerId !== undefined && event.pointerId !== state.pointerId) return;
      state.active = false;
      clearInterval(state.timer);
      button.classList.remove("is-holding");
      const remaining = state.progress;
      const started = performance.now();
      const drain = window.setInterval(() => {
        const elapsed = (performance.now() - started) / 130;
        paint(remaining * (1 - Math.min(1, elapsed)));
        if (elapsed >= 1) clearInterval(drain);
      }, 16);
    };
    button.addEventListener("pointerdown", start);
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("keydown", start);
    button.addEventListener("keyup", release);
    button.addEventListener("blur", release);
    button.addEventListener("click", event => {
      if (state.allowProgrammatic) return;
      if (state.fired) { event.preventDefault(); event.stopImmediatePropagation(); state.fired = false; return; }
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
  }

  function beginProgress(button) {
    if (!button || button.dataset.progressState === "pending") return;
    button.classList.add("motion-progress");
    button.dataset.motionOriginalLabel ||= button.textContent.trim();
    button.dataset.progressState = "pending";
    button.dataset.progressText = "0%";
    button.style.setProperty("--motion-fill-color", getComputedStyle(button).color);
    button.setAttribute("aria-busy", "true");
    button.style.setProperty("--motion-progress", "0%");
    const started = performance.now();
    const tick = () => {
      if (button.dataset.progressState !== "pending") return;
      const percent = Math.min(92, Math.floor(92 * (1 - Math.exp(-(performance.now() - started) / 3600))));
      button.style.setProperty("--motion-progress", `${percent}%`);
      button.dataset.progressText = `${percent}%`;
      timeouts.set(button, window.setTimeout(tick, 180));
    };
    tick();
  }

  function endProgress(button, success = true) {
    if (!button || button.dataset.progressState !== "pending") return;
    clearTimeout(timeouts.get(button));
    button.dataset.progressState = success ? "done" : "error";
    button.style.setProperty("--motion-progress", "100%");
    button.setAttribute("aria-busy", "false");
    window.setTimeout(() => {
      if (!button.isConnected) return;
      button.removeAttribute("data-progress-state");
      button.removeAttribute("data-progress-text");
      button.removeAttribute("aria-busy");
      button.style.removeProperty("--motion-progress");
      button.style.removeProperty("--motion-fill-color");
    }, success ? 520 : 850);
  }

  function setDialogOrigin(dialog, trigger = document.activeElement, point = null) {
    if (!dialog) return;
    const bounds = dialog.getBoundingClientRect();
    const width = bounds.width || Math.min(window.innerWidth * .92, 608);
    const height = bounds.height || Math.min(window.innerHeight * .85, 720);
    const rect = trigger?.getBoundingClientRect?.();
    let x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
    let y = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
    if (point && Number.isFinite(point.x) && Number.isFinite(point.y)) ({x,y} = point);
    const originX = Math.max(0, Math.min(width, x - (window.innerWidth - width) / 2));
    const originY = Math.max(0, Math.min(height, y - (window.innerHeight - height) / 2));
    dialog.style.setProperty("--motion-origin", `${originX}px ${originY}px`);
    dialog.classList.add("motion-dialog");
  }

  function prepareSearch(input) {
    if (!input || input.dataset.motionSearchReady) return;
    input.dataset.motionSearchReady = "true";
    const parent = input.parentElement;
    if (!parent) return;
    const shell = document.createElement("span");
    shell.className = "motion-search-shell";
    const existingIcon = parent.querySelector('[data-lucide="search"]');
    const button = document.createElement("button");
    button.type = "button";
    button.className = "motion-search-trigger";
    button.setAttribute("aria-label", input.getAttribute("aria-label") || input.placeholder || "Search");
    button.setAttribute("aria-expanded", "false");
    button.title = `${input.getAttribute("aria-label") || input.placeholder || "Search"} · Ctrl+K`;
    button.innerHTML = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"></circle><path d="m16 16 4.2 4.2"></path></svg>';
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "motion-search-clear";
    clear.setAttribute("aria-label", "Clear search");
    clear.innerHTML = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"></path></svg>';
    clear.hidden = !input.value;
    const hint = document.createElement("kbd");
    hint.className = "motion-search-hint";
    const shortcut = /Mac|iPhone|iPad/i.test(navigator.platform || "") ? "⌘ K" : "Ctrl K";
    hint.textContent = shortcut;
    button.title = `${input.getAttribute("aria-label") || input.placeholder || "Search"} · ${shortcut}`;
    input.before(shell);
    shell.append(button, input, clear, hint);
    if (existingIcon) existingIcon.remove();
    const open = () => { shell.classList.add("is-open"); button.setAttribute("aria-expanded", "true"); input.focus({preventScroll:true}); };
    const close = () => { shell.classList.remove("is-open"); button.setAttribute("aria-expanded", "false"); };
    button.addEventListener("click", () => shell.classList.contains("is-open") ? input.focus() : open());
    clear.addEventListener("click", () => { input.value = ""; input.dispatchEvent(new Event("input", {bubbles:true})); input.focus(); clear.hidden = true; });
    input.addEventListener("input", () => { clear.hidden = !input.value; });
    input.addEventListener("keydown", event => {
      if (event.key !== "Escape") return;
      if (input.value) { input.value = ""; input.dispatchEvent(new Event("input", {bubbles:true})); }
      else close();
    });
    document.addEventListener("pointerdown", event => {
      if (window.innerWidth > 700 || shell.contains(event.target) || input.value) return;
      close();
    });
    input.addEventListener("blur", () => window.setTimeout(() => {
      if (window.innerWidth <= 700 && !input.value && !shell.contains(document.activeElement)) close();
    }, 100));
    if (input.value) open();
  }

  function setupRange(range) {
    if (range.dataset.motionRangeReady) return;
    range.dataset.motionRangeReady = "true";
    range.classList.add("motion-range");
    const bubble = document.createElement("output");
    bubble.className = "motion-range-bubble";
    bubble.setAttribute("aria-hidden", "true");
    range.insertAdjacentElement("afterend", bubble);
    let previous = 0;
    let previousTime = performance.now();
    range.addEventListener("input", () => {
      const now = performance.now();
      const value = Number(range.value);
      const velocity = (value - previous) / Math.max(1, now - previousTime);
      previous = value;
      previousTime = now;
      bubble.value = range.value;
      bubble.textContent = range.value;
      bubble.style.setProperty("--range-tilt", `${Math.max(-15, Math.min(15, velocity * -12))}deg`);
      bubble.classList.add("is-visible");
    });
    range.addEventListener("change", () => bubble.classList.remove("is-visible"));
  }

  function animateValue(element) {
    if (!element) return;
    const value = element.textContent.trim();
    const previous = element.dataset.motionValue;
    if (value === previous) return;
    element.classList.add("motion-value");
    element.dataset.motionValue = value;
    element.setAttribute("aria-label", value);
    if (!previous || reduced || !/\d/.test(value)) return;
    const oldDigits = [...previous].filter(char => /\d/.test(char)).reverse();
    let digitIndex = 0;
    const visual = document.createElement("span");
    visual.className = "motion-odometer-visual";
    visual.setAttribute("aria-hidden", "true");
    const slots = [];
    [...value].reverse().forEach(char => {
      if (!/\d/.test(char)) {
        const text = document.createElement("span");
        text.textContent = char;
        visual.prepend(text);
        return;
      }
      const oldDigit = oldDigits[digitIndex++];
      if (oldDigit === char) {
        const staticDigit = document.createElement("span");
        staticDigit.textContent = char;
        visual.prepend(staticDigit);
        return;
      }
      const slot = document.createElement("span");
      slot.className = "motion-odometer-digit";
      const stack = document.createElement("span");
      stack.className = "motion-odometer-stack";
      const oldFace = document.createElement("span");
      oldFace.textContent = oldDigit ?? " ";
      const newFace = document.createElement("span");
      newFace.textContent = char;
      stack.append(oldFace,newFace);
      slot.append(stack);
      slots.unshift(slot);
      visual.prepend(slot);
    });
    element.replaceChildren(visual);
    requestAnimationFrame(() => slots.forEach(slot => slot.classList.add("is-rolling")));
  }

  function decode(element) {
    if (!element || element.dataset.motionDecodeReady || reduced) return;
    element.dataset.motionDecodeReady = "true";
    const finalText = element.textContent;
    if (finalText.length > 46) return;
    element.setAttribute("aria-label", finalText);
    element.classList.add("motion-decode");
    const glyphs = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789";
    const start = performance.now();
    const duration = 460;
    const tick = now => {
      const progress = Math.min(1, (now - start) / duration);
      const locked = Math.floor(progress * finalText.length);
      element.textContent = Array.from(finalText).map((char, index) => {
        if (index < locked || !/[A-Za-z]/.test(char)) return char;
        if (Math.random() > .48) return char;
        return glyphs[Math.floor(Math.random() * glyphs.length)];
      }).join("");
      if (progress < 1) requestAnimationFrame(tick);
      else element.textContent = finalText;
    };
    requestAnimationFrame(tick);
  }

  function imageHandoff(root) {
    root.querySelectorAll?.(".menu-card img.menu-product-photo").forEach(image => {
      image.classList.add("motion-image-handoff");
      image.classList.add("motion-skeleton");
      const loaded = () => { image.classList.remove("motion-skeleton"); image.classList.add("is-loaded"); };
      image.addEventListener("load", loaded, {once:true});
      image.addEventListener("error", () => image.classList.remove("motion-skeleton"), {once:true});
      if (image.complete && image.naturalWidth) loaded();
    });
  }

  function setupCarousel(carousel) {
    if (carousel.dataset.motionCarouselReady) return;
    carousel.dataset.motionCarouselReady = "true";
    carousel.classList.add("motion-carousel");
    carousel.tabIndex ||= 0;
    carousel.setAttribute("role", "region");
    carousel.setAttribute("aria-roledescription", "carousel");
    carousel.setAttribute("aria-label", carousel.getAttribute("aria-label") || "Featured Swahili Plate moments. Use left and right arrows to browse.");
    let cards = [];
    const update = () => {
      const center = carousel.scrollLeft + carousel.clientWidth / 2;
      cards.forEach(card => card.classList.toggle("is-active", Math.abs(card.offsetLeft + card.offsetWidth / 2 - center) < card.offsetWidth * .55));
    };
    const observer = "IntersectionObserver" in window ? new IntersectionObserver(entries => entries.forEach(entry => entry.target.classList.toggle("is-active", entry.intersectionRatio >= .65)), {root:carousel,threshold:[.25,.65,.9]}) : null;
    const refresh = () => {
      cards = [...carousel.children].filter(card => card.matches("article"));
      observer?.disconnect();
      cards.forEach((card,index) => { card.setAttribute("role", "group"); card.setAttribute("aria-roledescription", "slide"); card.setAttribute("aria-label", `Featured video ${index + 1} of ${cards.length}`); });
      cards.forEach(card => observer?.observe(card));
      update();
    };
    new MutationObserver(refresh).observe(carousel, {childList:true});
    carousel.addEventListener("scroll", () => requestAnimationFrame(update), {passive:true});
    carousel.addEventListener("keydown", event => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      carousel.scrollBy({left:(event.key === "ArrowRight" ? 1 : -1) * carousel.clientWidth * .72,behavior:reduced ? "auto" : "smooth"});
    });
    carousel.addEventListener("click", event => {
      const direction = event.target.closest("[data-carousel-direction]")?.dataset.carouselDirection;
      if (direction) carousel.scrollBy({left:(direction === "next" ? 1 : -1) * carousel.clientWidth * .72,behavior:reduced ? "auto" : "smooth"});
    });
    refresh();
  }

  function ensureToastStack(toast) {
    let stack = toast.closest(".motion-toast-stack");
    if (stack) return stack;
    stack = document.createElement("div");
    stack.className = "motion-toast-stack";
    toast.before(stack);
    stack.append(toast);
    stack.addEventListener("pointerenter", () => stack.classList.add("is-expanded"));
    stack.addEventListener("pointerleave", () => stack.classList.remove("is-expanded"));
    stack.addEventListener("focusin", () => stack.classList.add("is-expanded"));
    stack.addEventListener("focusout", event => { if (!stack.contains(event.relatedTarget)) stack.classList.remove("is-expanded"); });
    stack.addEventListener("click", () => stack.classList.toggle("is-expanded"));
    return stack;
  }

  function pushToast(toast, previous) {
    if (!toast) return;
    const stack = ensureToastStack(toast);
    if (previous?.message) {
      const shadow = toast.cloneNode(true);
      shadow.classList.add("motion-toast-shadow");
      shadow.removeAttribute("id");
      shadow.querySelectorAll("[id]").forEach(node => node.removeAttribute("id"));
      shadow.removeAttribute("aria-live");
      shadow.setAttribute("aria-hidden", "true");
      shadow.querySelectorAll("button,a,input,select,textarea").forEach(node => node.remove());
      const message = shadow.querySelector("p");
      if (message) message.textContent = previous.message;
      else shadow.textContent = previous.message;
      shadow.dataset.type = previous.type || "info";
      stack.querySelectorAll(".motion-toast-shadow").forEach(node => node.remove());
      stack.insertBefore(shadow, toast);
    }
    const items = [...stack.children];
    items.forEach((item,index) => { if (index < items.length - 2) item.remove(); });
  }

  function addUndoAction(toast, label, callback) {
    let actions = toast.querySelector(".motion-toast-actions");
    if (!actions) { actions = document.createElement("div"); actions.className = "motion-toast-actions"; toast.append(actions); }
    actions.replaceChildren();
    if (!label || typeof callback !== "function") return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "motion-toast-action";
    button.textContent = label;
    button.addEventListener("click", event => { event.stopPropagation(); callback(); });
    actions.append(button);
  }

  function markSuccessToast(toast) {
    if (!toast || reduced || toast.dataset.type !== "success" || toast.querySelector(".motion-check")) return;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 52 52");
    svg.setAttribute("class", "motion-check");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = '<circle cx="26" cy="26" r="23"></circle><path d="m15 27 7 7 15-16"></path>';
    toast.prepend(svg);
  }

  function setupSwipe(shell) {
    if (shell.dataset.motionSwipeReady) return;
    shell.dataset.motionSwipeReady = "true";
    const row = shell.querySelector(".motion-swipe-row");
    const toggle = shell.querySelector(".motion-swipe-toggle");
    if (!row || !toggle) return;
    const setOpen = open => {
      shell.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", `${open ? "Hide" : "Show"} actions for order ${shell.dataset.orderId || ""}`);
      const actions = shell.querySelector(".motion-swipe-actions");
      if (actions) { actions.inert = !open; actions.setAttribute("aria-hidden", String(!open)); }
    };
    const actions = shell.querySelector(".motion-swipe-actions");
    if (actions) { actions.inert = true; actions.setAttribute("aria-hidden", "true"); }
    toggle.addEventListener("click", () => setOpen(!shell.classList.contains("is-open")));
    let startX = 0, startY = 0, pointerId = null, dragging = false;
    row.addEventListener("pointerdown", event => {
      if (event.target.closest("button,a")) return;
      startX = event.clientX; startY = event.clientY; pointerId = event.pointerId; dragging = false;
    });
    row.addEventListener("pointermove", event => {
      if (pointerId !== event.pointerId) return;
      const dx = event.clientX - startX, dy = event.clientY - startY;
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy)) return;
      dragging = true;
      if (dx < -28) setOpen(true);
      if (dx > 28) setOpen(false);
    });
    row.addEventListener("pointerup", event => {
      if (pointerId !== event.pointerId) return;
      pointerId = null;
      if (dragging) {
        const suppress = click => { click.preventDefault(); click.stopImmediatePropagation(); row.removeEventListener("click", suppress, true); };
        row.addEventListener("click", suppress, true);
        window.setTimeout(() => row.removeEventListener("click", suppress, true), 0);
      }
    });
    row.addEventListener("pointercancel", () => { pointerId = null; });
    shell.addEventListener("keydown", event => {
      if (event.key !== "Escape" || !shell.classList.contains("is-open")) return;
      setOpen(false);
      toggle.focus();
    });
    shell.querySelectorAll(".motion-swipe-actions button").forEach(button => button.addEventListener("click", () => setOpen(false)));
  }

  function observe(root = document) {
    root.querySelectorAll?.("[data-magnetic],.add-menu-item,#checkout-submit,#reservation-submit,.header-order-button").forEach(magnet);
    root.querySelectorAll?.("#food-tabs,#drinks-tabs").forEach(glideTabs);
    root.querySelectorAll?.("[data-hold-confirm]").forEach(attachHold);
    root.querySelectorAll?.("#food-search,#drinks-search,#search,#menu-search").forEach(prepareSearch);
    root.querySelectorAll?.("input[type=range]").forEach(setupRange);
    root.querySelectorAll?.(".menu-card img.menu-product-photo").forEach(image => imageHandoff(image.closest(".menu-card")));
    root.querySelectorAll?.("#home-featured-grid").forEach(setupCarousel);
    root.querySelectorAll?.(".motion-swipe-shell").forEach(setupSwipe);
    root.querySelectorAll?.(".menu-item[data-menu-type]").forEach(setupMenuReorder);
    root.querySelectorAll?.("[data-liquid-heart]").forEach(heart);
    root.querySelectorAll?.("[data-theme-toggle]").forEach(setupThemeButton);
    root.querySelectorAll?.(".stat-value,#cart-count,#subtotal,#service-fee,#grand-total").forEach(element => element.classList.add("motion-value"));
  }

  function toggle(button, pressed) {
    if (!button) return;
    button.classList.add("motion-toggle");
    button.setAttribute("aria-pressed", String(Boolean(pressed)));
    button.classList.toggle("is-on", Boolean(pressed));
  }

  function setupThemeButton(button) {
    if (button.dataset.motionThemeReady) return;
    button.dataset.motionThemeReady = "true";
    const key = button.dataset.themeKey;
    const moon = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.3 15.3A8.5 8.5 0 0 1 8.7 3.7 8.5 8.5 0 1 0 20.3 15.3Z"></path></svg>';
    const sun = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"></path></svg>';
    const sync = () => {
      const dark = document.documentElement.dataset.theme === "dark";
      const target = dark ? "light" : "dark";
      button.setAttribute("aria-pressed", String(dark));
      button.setAttribute("aria-label", `Switch to ${target} mode`);
      button.title = `Switch to ${target} mode`;
      const hasLabel = Boolean(button.querySelector("span"));
      button.innerHTML = (dark ? sun : moon) + (hasLabel ? `<span>${dark ? "Day shift" : "Night shift"}</span>` : "");
    };
    document.addEventListener("motion-theme-changed", sync);
    button.addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      expandThemeFrom(button, () => {
        document.documentElement.dataset.theme = next;
        try { localStorage.setItem(key, next); } catch { /* Theme stays active for this visit. */ }
        document.querySelectorAll("[data-theme-toggle]").forEach(node => node.dispatchEvent(new Event("motion-theme-changed")));
      });
    });
    sync();
  }

  function expandThemeFrom(button, apply) {
    if (typeof apply !== "function") return;
    const rect = button?.getBoundingClientRect?.();
    const x = rect ? rect.left + rect.width / 2 : innerWidth / 2;
    const y = rect ? rect.top + rect.height / 2 : innerHeight / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    if (reduced) { apply(); return; }
    document.documentElement.style.setProperty("--theme-x", `${x}px`);
    document.documentElement.style.setProperty("--theme-y", `${y}px`);
    document.documentElement.style.setProperty("--theme-radius", `${radius}px`);
    if (document.startViewTransition) { document.startViewTransition(apply); return; }
    if (typeof document.documentElement.animate !== "function") { apply(); return; }
    const fade = document.documentElement.animate([{opacity:1},{opacity:.82}], {duration:140,easing:"ease-out",fill:"forwards"});
    fade.onfinish = () => {
      apply();
      document.documentElement.animate([{opacity:.82},{opacity:1}], {duration:180,easing:"ease-in",fill:"forwards"});
    };
  }

  function heart(button) {
    if (button.dataset.motionHeartReady) return;
    button.dataset.motionHeartReady = "true";
    button.classList.add("motion-heart");
    const key = `swahili-plate-favorite:${button.dataset.favoriteId || "item"}`;
    const sync = () => {
      const active = localStorage.getItem(key) === "true";
      button.classList.toggle("is-favorite", active);
      button.setAttribute("aria-pressed", String(active));
      button.setAttribute("aria-label", active ? `Remove ${button.dataset.favoriteLabel || "dish"} from saved dishes` : `Save ${button.dataset.favoriteLabel || "dish"}`);
    };
    button.addEventListener("click", () => {
      localStorage.setItem(key, String(button.getAttribute("aria-pressed") !== "true"));
      sync();
    });
    sync();
  }

  function fanout(stack) {
    stack.classList.add("motion-avatar-stack");
    [...stack.children].forEach((child,index) => child.style.setProperty("--avatar-index", String(index)));
  }

  function setupMenuReorder(row) {
    if (row.dataset.motionReorderReady) return;
    row.dataset.motionReorderReady = "true";
    const grip = row.querySelector(".motion-reorder-grip");
    if (!grip) return;
    const move = (from, to) => {
      const type = row.dataset.menuType;
      if (typeof window.moveMenuItem !== "function") return;
      const nextIndex = Math.max(0, Number(to));
      window.moveMenuItem(type, Number(from), nextIndex);
      window.setTimeout(() => document.querySelector(`.menu-item[data-menu-type="${CSS.escape(type)}"][data-menu-index="${nextIndex}"] .motion-reorder-grip`)?.focus(), 0);
    };
    grip.addEventListener("keydown", event => {
      if (event.key === "Escape") { grip.setAttribute("aria-grabbed", "false"); row.classList.remove("motion-dragging"); return; }
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        const grabbed = grip.getAttribute("aria-grabbed") === "true";
        grip.setAttribute("aria-grabbed", String(!grabbed));
        row.classList.toggle("motion-dragging", !grabbed);
        grip.setAttribute("aria-label", `${grabbed ? "Pick up" : "Picked up"} ${row.querySelector(".menu-item-name")?.textContent || "menu item"}`);
        return;
      }
      if (grip.getAttribute("aria-grabbed") !== "true" || !["ArrowUp","ArrowDown"].includes(event.key)) return;
      event.preventDefault();
      const index = Number(row.dataset.menuIndex);
      const sameTypeRows = [...row.parentElement.querySelectorAll(`.menu-item[data-menu-type="${CSS.escape(row.dataset.menuType)}"]`)];
      const position = sameTypeRows.indexOf(row);
      const target = sameTypeRows[position + (event.key === "ArrowDown" ? 1 : -1)];
      if (target) move(index, Number(target.dataset.menuIndex));
    });
    row.addEventListener("dragstart", event => {
      event.dataTransfer?.setData("text/plain", `${row.dataset.menuType}:${row.dataset.menuIndex}`);
      if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
      row.classList.add("motion-dragging");
    });
    row.addEventListener("dragend", () => row.classList.remove("motion-dragging","motion-drop-target"));
    row.addEventListener("dragover", event => { if (event.dataTransfer?.types.includes("text/plain")) { event.preventDefault(); row.classList.add("motion-drop-target"); } });
    row.addEventListener("dragleave", () => row.classList.remove("motion-drop-target"));
    row.addEventListener("drop", event => {
      event.preventDefault();
      row.classList.remove("motion-drop-target");
      const [type,from] = (event.dataTransfer?.getData("text/plain") || "").split(":");
      if (type === row.dataset.menuType && Number.isFinite(Number(from))) move(Number(from), Number(row.dataset.menuIndex));
    });
  }

  function initialize() {
    observe(document);
    const heroTitle = document.querySelector('#home [data-template-id="hero-title"]');
    if (heroTitle) window.setTimeout(() => decode(heroTitle), 180);
    document.addEventListener("click", event => {
      const carouselButton = event.target.closest("[data-carousel-direction]");
      if (carouselButton) {
        const carousel = document.getElementById(carouselButton.getAttribute("aria-controls") || "home-featured-grid");
        if (carousel) carousel.scrollBy({left:(carouselButton.dataset.carouselDirection === "next" ? 1 : -1) * carousel.clientWidth * .72,behavior:reduced ? "auto" : "smooth"});
      }
      const trigger = event.target.closest("[data-motion-dialog]");
      if (!trigger) return;
      const dialog = document.querySelector(trigger.dataset.motionDialog);
      if (dialog) setDialogOrigin(dialog, trigger, event.detail ? {x:event.clientX,y:event.clientY} : null);
    }, true);
    document.addEventListener("keydown", event => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "k") return;
      const input = [...document.querySelectorAll("#food-search,#drinks-search,#search,#menu-search")].find(node => node.getClientRects().length);
      if (!input) return;
      event.preventDefault();
      input.closest(".motion-search-shell")?.classList.add("is-open");
      input.closest(".motion-search-shell")?.querySelector("button")?.setAttribute("aria-expanded", "true");
      input.focus({preventScroll:true});
    });
    const observer = new MutationObserver(records => records.forEach(record => record.addedNodes.forEach(node => {
      if (node.nodeType === Node.ELEMENT_NODE) observe(node);
    })));
    observer.observe(document.body, {childList:true,subtree:true});
  }

  window.SwahiliMotion = Object.freeze({
    beginProgress,
    endProgress,
    setDialogOrigin,
    toggle,
    expandThemeFrom,
    heart,
    fanout,
    animateValue,
    decode,
    pushToast,
    addUndoAction,
    markSuccessToast,
    collapse(element) { element?.classList.add("motion-remove", "is-removing"); },
    handoff: imageHandoff,
    glideTabs,
    magnet,
    hold: attachHold,
    progress(button, promise) {
      beginProgress(button);
      return Promise.resolve(promise).then(value => { endProgress(button,true); return value; }, error => { endProgress(button,false); throw error; });
    }
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initialize, {once:true});
  else initialize();
})();
