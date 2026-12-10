"use strict";

// Shared by the JSON template and standalone recaps.
window.RecapMotion = {
  create({style = "playful", staggerMs = 220, summaryDelayMs = 300} = {}) {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const played = new WeakSet();
    let observer;
    let activePage;
    let animations = [];

    function stop() {
      observer?.disconnect();
      for (const animation of animations) animation.cancel();
      animations = [];
      activePage?.querySelectorAll(".motion-pending, .highlight-waiting").forEach(element => element.classList.remove("motion-pending", "highlight-waiting"));
    }

    function animate(element, frames, duration, delay = 0, easing = "cubic-bezier(0.16, 1, 0.3, 1)") {
      const animation = element.animate(frames, {
        duration, delay, fill: "backwards", easing
      });
      animations.push(animation);
    }

    // Ease each leg separately so deceleration does not swallow the recoil.
    function spring(element, transforms, delay, duration = 960) {
      const offsets = [0, .36, .55, .73, .88, 1];
      const frames = transforms.map((transform, i) => ({
        transform, offset: offsets[i], easing: i ? "ease-in-out" : "cubic-bezier(0.2, 0.75, 0.3, 1)"
      }));
      animate(element, frames, duration, delay, "linear");
    }

    function pop(element, delay, distance = 16) {
      if (style === "calm") {
        animate(element, [{opacity: 0}, {opacity: 1}], 360, delay);
        return;
      }
      animate(element, [{opacity: 0}, {opacity: 1}], 400, delay);
      spring(element, [
        `translateY(${distance}px) scale(.92)`,
        "translateY(-5px) scale(1.035) rotate(.35deg)",
        "translateY(3px) scale(.984) rotate(-.22deg)",
        "translateY(-1.5px) scale(1.012) rotate(.12deg)",
        "translateY(.6px) scale(.997) rotate(-.04deg)",
        "none"
      ], delay);
    }

    function highlight(element, delay) {
      const icon = element.querySelector(".metric-icon");
      const value = element.querySelector(".metric-value");
      const color = getComputedStyle(element).color;
      const muted = getComputedStyle(document.documentElement).getPropertyValue("--muted").trim();
      animate(element, [{color: muted, offset: 0}, {color: muted, offset: .2}, {color, offset: .65}, {color, offset: 1}], 900, delay, "linear");
      if (style === "calm") return;
      if (value) spring(value, ["scale(.96)", "scale(1.16)", "scale(.96)", "scale(1.045)", "scale(.99)", "none"], delay);
      if (!icon) return;
      const metric = element.dataset.metric;
      if (metric === "reposts") {
        icon.querySelectorAll("g").forEach((arrow, i) => {
          const x = i ? -6 : 6;
          spring(arrow, ["none", `translateX(${x}px)`, `translateX(${-x / 2}px)`, `translateX(${x / 4}px)`, `translateX(${-x / 10}px)`, "none"], delay + i * 130);
        });
      } else if (metric === "views") {
        spring(icon, ["scale(.8)", "scale(1.35)", "scale(.92)", "scale(1.1)", "scale(.98)", "none"], delay);
      } else {
        spring(icon, ["scale(.72) rotate(-12deg)", "scale(1.45) rotate(9deg)", "scale(.9) rotate(-6deg)", "scale(1.14) rotate(3deg)", "scale(.98) rotate(-1deg)", "none"], delay);
        if (metric === "likes") animate(icon, [{fill: "transparent", offset: 0}, {fill: color, offset: .36}, {fill: color, offset: .6}, {fill: "transparent", offset: 1}], 960, delay, "linear");
      }
    }

    function enter(section) {
      stop();
      activePage = section;
      if (style === "off" || reduced.matches || !Element.prototype.animate || !("IntersectionObserver" in window)) return;
      const targets = [...section.querySelectorAll("[data-highlight], .tl, .story-note, .share-card, .share-caption, .share-hint, .share-actions")]
        .filter(element => element.hasAttribute("data-highlight") || !played.has(element));
      const entryReadyAt = performance.now() + parseFloat(getComputedStyle(section).transitionDuration) * 1000;
      const popDuration = style === "calm" ? 360 : 960;
      let lastListStart = entryReadyAt - staggerMs;
      let lastListEnd = 0;
      let lastMetricStart = entryReadyAt - 380;
      let cardEnd = 0;
      for (const target of targets) {
        target.classList.add(target.hasAttribute("data-highlight") ? "highlight-waiting" : "motion-pending");
      }
      observer = new IntersectionObserver(entries => {
        const visible = entries.filter(entry => entry.isIntersecting)
          .sort((a, b) => targets.indexOf(a.target) - targets.indexOf(b.target));
        for (const {target} of visible) {
          if (played.has(target) && !target.hasAttribute("data-highlight")) continue;
          played.add(target);
          observer.unobserve(target);
          const now = performance.now();
          target.classList.remove("motion-pending", "highlight-waiting");
          if (target.matches("[data-highlight]")) {
            const delay = Math.max(0, Math.min(1000, lastMetricStart + 380 - now));
            highlight(target, delay);
            lastMetricStart = now + delay;
          } else if (target.matches(".tl")) {
            const delay = Math.max(0, Math.min(1000, lastListStart + staggerMs - now));
            pop(target, delay);
            lastListStart = now + delay;
            lastListEnd = now + delay + popDuration;
          } else if (target.matches(".story-note")) {
            // Fast scrolling may skip rows; leave their text available on return.
            section.querySelectorAll(".tl.motion-pending").forEach(row => {
              if (row.getBoundingClientRect().bottom <= target.getBoundingClientRect().top) {
                row.classList.remove("motion-pending");
                played.add(row);
                observer.unobserve(row);
              }
            });
            const delay = Math.max(summaryDelayMs, entryReadyAt - now, lastListEnd + summaryDelayMs - now);
            animate(target, [{opacity: 0}, {opacity: 1}], 400, delay);
          } else if (target.matches(".share-card")) {
            const delay = Math.max(0, entryReadyAt - now);
            pop(target, delay, 10);
            cardEnd = now + delay + popDuration;
          } else {
            const delay = Math.max(0, cardEnd - now);
            animate(target, [{opacity: 0}, {opacity: 1}], 360, delay);
          }
        }
      }, {root: section, threshold: .15});
      targets.forEach(target => observer.observe(target));
    }

    function preferenceChanged() {
      if (reduced.matches) stop();
    }
    reduced.addEventListener("change", preferenceChanged);
    document.addEventListener("visibilitychange", visibilityChanged);
    function visibilityChanged() {
      if (document.hidden) stop();
    }

    return {
      enter,
      destroy() {
        stop();
        reduced.removeEventListener("change", preferenceChanged);
        document.removeEventListener("visibilitychange", visibilityChanged);
      }
    };
  }
};
