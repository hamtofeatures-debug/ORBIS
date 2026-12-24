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

  // Twinkling fairy lights row
  const lightsRow = document.getElementById("lightsRow");
  if (lightsRow) {
    const colors = ["red", "gold", "green", "blue"];
    const count = Math.max(12, Math.floor(window.innerWidth / 58));
    for (let i = 0; i < count; i++) {
      const bulb = document.createElement("span");
      bulb.className = "bulb " + colors[i % colors.length];
      bulb.style.animationDelay = `${(i % 6) * 0.35}s`;
      lightsRow.appendChild(bulb);
    }
  }

  // Gentle falling snowflakes layer
  const snowLayer = document.getElementById("snowLayer");
  if (snowLayer) {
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
