"use strict";

// Shared by the JSON template and standalone recaps.
window.RecapMotion = {
  create({style = "playful", staggerMs = 160, summaryDelayMs = 300} = {}) {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const played = new WeakSet();
    let observer;
    let activePage;
    let animations = [];

    function stop() {
      observer?.disconnect();
      for (const animation of animations) animation.cancel();
      animations = [];
      activePage?.querySelectorAll(".motion-pending").forEach(element => element.classList.remove("motion-pending"));
    }

    function animate(element, frames, duration, delay = 0) {
      const animation = element.animate(frames, {
        duration, delay, fill: "backwards", easing: "cubic-bezier(0.16, 1, 0.3, 1)"
      });
      animations.push(animation);
    }

    function pop(element, delay, distance = 16) {
      if (style === "calm") {
        animate(element, [{opacity: 0}, {opacity: 1}], 220, delay);
        return;
      }
      animate(element, [
        {opacity: 0, transform: `translateY(${distance}px) scale(.97)`, offset: 0},
        {opacity: 1, transform: "translateY(-2px) scale(1.015)", offset: .62},
        {opacity: 1, transform: "translateY(0) scale(.997)", offset: .82},
        {opacity: 1, transform: "none", offset: 1}
      ], 520, delay);
    }

    function highlight(element, delay) {
      const icon = element.querySelector(".metric-icon");
      const value = element.querySelector(".metric-value");
      const color = getComputedStyle(element).color;
      const muted = getComputedStyle(document.documentElement).getPropertyValue("--muted").trim();
      animate(element, [{color: muted}, {color}], 360, delay);
      if (style === "calm") return;
      if (value) animate(value, [{transform: "scale(1)"}, {transform: "scale(1.08)", offset: .45}, {transform: "scale(1)"}], 540, delay);
      if (!icon) return;
      const metric = element.dataset.metric;
      if (metric === "reposts") {
        icon.querySelectorAll("g").forEach((arrow, i) => {
          const x = i ? -4 : 4;
          animate(arrow, [{transform: "none"}, {transform: `translateX(${x}px)`, offset: .4}, {transform: "none"}], 500, delay + i * 100);
        });
      } else if (metric === "views") {
        animate(icon, [{transform: "scale(.85)", opacity: .5}, {transform: "scale(1.18)", opacity: 1, offset: .55}, {transform: "none", opacity: 1}], 560, delay);
      } else {
        animate(icon, [{transform: "scale(.8) rotate(-8deg)"}, {transform: "scale(1.25) rotate(4deg)", offset: .45}, {transform: "scale(.94)", offset: .72}, {transform: "none"}], 600, delay);
        if (metric === "likes") animate(icon, [{fill: "transparent"}, {fill: color, offset: .45}, {fill: "transparent"}], 600, delay);
      }
    }

    function enter(section) {
      stop();
      activePage = section;
      if (style === "off" || reduced.matches || !Element.prototype.animate || !("IntersectionObserver" in window)) return;
      const targets = [...section.querySelectorAll("[data-highlight], .tl, .story-note, .share-card, .share-caption, .share-hint, .share-actions")]
        .filter(element => !played.has(element));
      let lastListStart = -Infinity;
      let lastListEnd = 0;
      let lastMetricStart = -Infinity;
      let cardEnd = 0;
      for (const target of targets) {
        if (!target.hasAttribute("data-highlight")) target.classList.add("motion-pending");
      }
      observer = new IntersectionObserver(entries => {
        const visible = entries.filter(entry => entry.isIntersecting)
          .sort((a, b) => targets.indexOf(a.target) - targets.indexOf(b.target));
        for (const {target} of visible) {
          if (played.has(target)) continue;
          played.add(target);
          observer.unobserve(target);
          const now = performance.now();
          target.classList.remove("motion-pending");
          if (target.matches("[data-highlight]")) {
            const delay = Math.max(0, Math.min(500, lastMetricStart + 240 - now));
            highlight(target, delay);
            lastMetricStart = now + delay;
          } else if (target.matches(".tl")) {
            const delay = Math.max(0, Math.min(640, lastListStart + staggerMs - now));
            pop(target, delay);
            lastListStart = now + delay;
            lastListEnd = now + delay + 520;
          } else if (target.matches(".story-note")) {
            // Fast scrolling may skip rows; leave their text available on return.
            section.querySelectorAll(".tl.motion-pending").forEach(row => {
              if (row.getBoundingClientRect().bottom <= target.getBoundingClientRect().top) {
                row.classList.remove("motion-pending");
                played.add(row);
                observer.unobserve(row);
              }
            });
            const delay = Math.max(summaryDelayMs, lastListEnd + summaryDelayMs - now);
            animate(target, [{opacity: 0}, {opacity: 1}], 280, delay);
          } else if (target.matches(".share-card")) {
            pop(target, 0, 10);
            cardEnd = now + 520;
          } else {
            const delay = Math.max(0, cardEnd - now);
            animate(target, [{opacity: 0}, {opacity: 1}], 240, delay);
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
