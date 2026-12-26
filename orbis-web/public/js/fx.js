"use strict";

(function initFestiveFx() {
  // Mobile nav toggle
  const navToggle = document.getElementById("navToggle");
  const navLinks = document.getElementById("navLinks");
  if (navToggle && navLinks) {
    navToggle.addEventListener("click", () => navLinks.classList.toggle("open"));
  }

  // Highlight active nav link
  const path = window.location.pathname;
  document.querySelectorAll(".nav-links a[href]").forEach((a) => {
    const href = a.getAttribute("href");
    if (href === path || (path === "/" && href === "/")) {
      if (href !== "/portal") a.classList.add("active");
    }
  });

  // Christmas season is active December 1 through December 25 (local time).
  // Starting December 26 at 00:00, the Christmas message and festive FX disappear automatically.
  function isChristmasSeason(date) {
    return date.getMonth() === 11 && date.getDate() >= 1 && date.getDate() <= 25;
  }

  // Build twinkling fairy lights once (shown only during Christmas season)
  function ensureLights() {
    const lightsRow = document.getElementById("lightsRow");
    if (!lightsRow || lightsRow.childElementCount > 0) return;
    const colors = ["red", "gold", "green", "blue"];
    const count = Math.max(12, Math.floor(window.innerWidth / 58));
    for (let i = 0; i < count; i++) {
      const bulb = document.createElement("span");
      bulb.className = "bulb " + colors[i % colors.length];
      bulb.style.animationDelay = `${(i % 6) * 0.35}s`;
      lightsRow.appendChild(bulb);
    }
  }

  // Build falling snowflakes once (shown only during Christmas season)
  function ensureSnow() {
    const snowLayer = document.getElementById("snowLayer");
    if (!snowLayer || snowLayer.childElementCount > 0) return;
    const glyphs = ["❄", "✦", "•", "❅"];
    const flakes = window.innerWidth < 700 ? 18 : 30;
    for (let i = 0; i < flakes; i++) {
      const f = document.createElement("span");
      f.className = "snowflake";
      f.textContent = glyphs[i % glyphs.length];
      f.style.left = `${(i * 3.4 + (i % 5) * 1.3) % 100}%`;
      f.style.fontSize = `${10 + (i % 4) * 4}px`;
      f.style.animationDuration = `${9 + (i % 7) * 2.2}s`;
      f.style.animationDelay = `-${(i % 9) * 1.7}s`;
      snowLayer.appendChild(f);
    }
  }

  function applySeasonAndYear() {
    const now = new Date();
    const year = String(now.getFullYear());
    const xmas = isChristmasSeason(now);

    document.body.classList.toggle("season-regular", !xmas);
    document.body.classList.toggle("season-christmas", xmas);

    if (xmas) {
      ensureLights();
      ensureSnow();
    }

    // Update all dynamic year elements immediately (e.g. 2026 -> 2027 -> ...)
    document.querySelectorAll("[data-year]").forEach((el) => {
      el.textContent = year;
    });

    // Update any seasonal text nodes (swap between Christmas wording and regular wording)
    document.querySelectorAll("[data-xmas-text][data-regular-text]").forEach((el) => {
      const tpl = xmas ? el.getAttribute("data-xmas-text") : el.getAttribute("data-regular-text");
      el.textContent = tpl.replace(/\{year\}/g, year);
    });

    // Update document title if seasonal title attributes are present
    const titleEl = document.querySelector("title[data-xmas-title][data-regular-title]");
    if (titleEl) {
      const tpl = xmas ? titleEl.getAttribute("data-xmas-title") : titleEl.getAttribute("data-regular-title");
      document.title = tpl.replace(/\{year\}/g, year);
    }
  }

  // Compute milliseconds until the next relevant local midnight boundary:
  // Dec 1 00:00 (Christmas starts), Dec 26 00:00 (Christmas ends), or Jan 1 00:00 (year changes).
  function msUntilNextBoundary() {
    const now = new Date();
    const y = now.getFullYear();
    const candidates = [
      new Date(y, 11, 1, 0, 0, 0, 50),
      new Date(y, 11, 26, 0, 0, 0, 50),
      new Date(y + 1, 0, 1, 0, 0, 0, 50),
    ].filter((d) => d.getTime() > now.getTime());
    candidates.sort((a, b) => a.getTime() - b.getTime());
    const diff = candidates[0].getTime() - now.getTime();
    // Clamp safely below 32-bit signed setTimeout limit (~24.8 days)
    return Math.min(diff, 2147000000);
  }

  let boundaryTimer = null;
  function scheduleNextUpdate() {
    if (boundaryTimer) clearTimeout(boundaryTimer);
    boundaryTimer = setTimeout(() => {
      applySeasonAndYear();
      scheduleNextUpdate();
    }, msUntilNextBoundary());
  }

  // Apply immediately on load, schedule midnight transitions, and re-check when tab regains focus
  applySeasonAndYear();
  scheduleNextUpdate();
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      applySeasonAndYear();
      scheduleNextUpdate();
    }
  });

  // Animation / snow toggle (persisted per browser)
  const fxBtn = document.getElementById("fxToggle");
  const applyPaused = (paused) => {
    document.body.classList.toggle("fx-paused", paused);
    if (fxBtn) fxBtn.textContent = paused ? "Resume Festive FX" : "Pause Festive FX";
  };
  applyPaused(localStorage.getItem("orbis_fx_paused") === "1");
  if (fxBtn) {
    fxBtn.addEventListener("click", () => {
      const next = !document.body.classList.contains("fx-paused");
      localStorage.setItem("orbis_fx_paused", next ? "1" : "0");
      applyPaused(next);
    });
  }

  // Split .wave-name text into individually waving characters
  document.querySelectorAll(".wave-name").forEach((el) => {
    const raw = el.textContent;
    el.textContent = "";
    [...raw].forEach((ch, idx) => {
      const span = document.createElement("span");
      span.className = "wave-char";
      span.textContent = ch === " " ? "\u00A0" : ch;
      span.style.animationDelay = `${(idx % 14) * 0.09}s`;
      el.appendChild(span);
    });
  });
})();
