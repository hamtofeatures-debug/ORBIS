"use strict";

const VENTURES = [
  {
    name: "AGROSPHERE",
    tag: "Ecosystem",
    tagClass: "",
    summary: "Global agricultural technology ecosystem, starting from Uganda. Mobile-first and connects farmers, experts, input and produce businesses, and delivery riders.",
    points: [
      "Marketplace for agricultural inputs and produce",
      "Expert consultations and advisory access",
      "Delivery coordination, wallet, weather and community feed"
    ],
    stage: "Stage: Developed internally — not yet publicly launched."
  },
  {
    name: "BRX",
    tag: "Pre-Launch (Unaudited)",
    tagClass: "tag-draft",
    summary: "Standalone Proof-of-Work Layer-1 blockchain with dual Python and Rust node, miner and wallet implementations sharing identical consensus rules.",
    points: [
      "Moving-window memory-hard scrypt Proof of Work (64 MiB per attempt on the proposed mainnet parameters, tuned for fast block verification)",
      "Commit-then-reveal transaction ordering to prevent front-running, plus stealth one-time Ed25519 receiving addresses (amounts and senders remain visible)",
      "21,000,000 BRX finite supply cap with no premine, plus built-in node web pages for status, block explorer, browser miner and balance checking"
    ],
    stage: "Stage: Developed (Python & Rust) — not yet publicly launched. Cross-tested but unaudited; encrypted recovery, browser sending, spam protection and independent audits remain ahead of launch."
  },
  {
    name: "AGRILAND / SoilScan",
    tag: "Land & Soil",
    tagClass: "",
    summary: "Helps farmers understand their land before spending money on it. Smart Farming. Better Tomorrow.",
    points: [
      "GIS parcel boundaries, area calculation and soil sampling plan",
      "pH, EC, NPK and moisture readings marked by reliability level",
      "Crop suitability assessment, cost/return estimates and shareable Land Passport with QR code"
    ],
    stage: "Stage: Developed internally — not yet publicly launched. Indicative field assessment tool; confirm major decisions with lab tests and experts."
  },
  {
    name: "SPORA AI",
    tag: "Intelligence",
    tagClass: "",
    summary: "Agricultural intelligence system of the ecosystem, to be integrated into other ORBIS projects. Guides farmers to the next practical step inside AGRILAND and connected tools.",
    points: [
      "Answers agricultural questions in plain language",
      "Connected to ecosystem workflows rather than standing alone",
      "Complements verified local expertise"
    ],
    stage: "Stage: Developed as an ecosystem component — not yet publicly launched."
  },
  {
    name: "AGROTRADE",
    tag: "Pre-Launch",
    tagClass: "",
    summary: "Agricultural commodity trading platform enabling transparent buying and selling in Ugandan shillings.",
    points: [
      "Order book where traders set prices, plus liquidity pools for instant swaps",
      "Integrated wallet, price charts, alerts, reference prices and risk controls",
      "Built for clear pricing and local-currency usability"
    ],
    stage: "Stage: Developed and tested in Ugandan shillings (manual funding) — not yet publicly launched pending legal opinion."
  },
  {
    name: "NEXORA CLOUD",
    tag: "Pre-Launch",
    tagClass: "",
    summary: "Independent self-hosted cloud infrastructure platform combining code collaboration and application deployment for ORBIS ventures and developers.",
    points: [
      "Multi-tenant organizations across Development, Staging and Production environments",
      "Supports web apps, APIs, background workers, Git repositories, PostgreSQL and S3-compatible storage",
      "Role-based access permissions, hardened headers and automated backup/restore tooling"
    ],
    stage: "Stage: Developed full-stack platform (web console, API, background workers and test suite) — not yet publicly launched."
  },
  {
    name: "SHIELD WALLET",
    tag: "Pre-Launch (Web 6.0)",
    tagClass: "tag-draft",
    summary: "Non-custodial, frosted-glass, multi-window browser wallet (SHIELD — Private · Secure · Yours) with a continuously shifting multi-color ambient background and zero preloaded networks, testnets, or relay servers.",
    points: [
      "In-browser non-custodial vault setup, recovery phrase backup, lock/unlock controls and watch-only Cold Wallet support",
      "User-registered RPC networks with balance refresh, pre-send review, Receive address view and transaction history",
      "Dedicated multi-window interface for Home, Wallet, Send, Receive, Networks, Security & Privacy (trust boundary & service providers), signed Community Posts (via user-configured relay) and Settings"
    ],
    stage: "Stage: Developed (SHIELD Web 6.0) — not yet publicly launched. Users register their own networks and optional relay servers."
  },
  {
    name: "AGROvest",
    tag: "Pre-Launch (v2)",
    tagClass: "tag-draft",
    summary: "Separate full-stack digital investment platform (AGROvest — Invest with clarity. Build with confidence.) within the ORBIS portfolio — developed distinctly from AGROSPHERE and AGROTRADE.",
    points: [
      "Immutable double-entry accounting ledger, maker-checker approval workflow, role-based access control, audit logs and CSV statements",
      "Multi-window web client (Home, Explore, Portfolio, Wallet, Profile, Admin) with light/dark theme and hide/reveal balances",
      "Transfer, deposit, withdrawal and subscription workflows plus React Native mobile starter with 5-tab navigation"
    ],
    stage: "Stage: Developed internally (v2 full-stack) — not yet publicly launched; uses representative seed data for development and must not accept public investor funds until legal structure, regulatory authorization, custody, live payment reconciliation and independent audits are complete."
  },
  {
    name: "GREENROOM",
    tag: "Pre-Launch (PWA)",
    tagClass: "",
    summary: "Mobile-first Ugandan gaming platform (Kampala Gold Lounge) blending East African skill games with instant entertainment.",
    points: [
      "PvP Drafts and Matatu (Draft 44, Classic 52, Joker 54) plus free practice classics",
      "Weekly Bronze–Diamond leagues with English and Luganda support",
      "Responsible-play tools: session timer, deposit limits, cool-off and self-exclusion"
    ],
    stage: "Stage: Developed progressive web app — not yet publicly launched; real-money play requires NLGRB licensing and 25+ verification."
  },
  {
    name: "AGROSURE",
    tag: "Pre-Launch",
    tagClass: "tag-draft",
    summary: "Full-stack agricultural insurance platform (AGROSURE — Insure Today. Farm Confidently.) designed to help farmers and agribusinesses protect livelihoods against seasonal losses.",
    points: [
      "Append-only double-entry ledger with idempotency protection so duplicate mobile-money callbacks never double-credit",
      "Insurer partner isolation for multi-partner workflows plus MTN MoMo and Airtel Money integration adapters",
      "SPORA AI advisory evidence and weather summaries — final claims settlement always requires an authorized human decision"
    ],
    stage: "Stage: Developed internally — not yet publicly launched; requires licensed insurer underwriting agreements (IRA Uganda), PDPO 2019 privacy controls, live payment credentials and security hardening before accepting real funds."
  }
];

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

// --- Ventures Page ---
const ventureGrid = document.getElementById("ventureGrid");
if (ventureGrid) {
  const modal = document.getElementById("ventureModal");
  const modalTag = document.getElementById("modalTag");
  const modalTitle = document.getElementById("modalTitle");
  const modalSummary = document.getElementById("modalSummary");
  const modalPoints = document.getElementById("modalPoints");
  const modalStage = document.getElementById("modalStage");
  const modalAskBtn = document.getElementById("modalAskBtn");
  let activeVentureName = "General / ORBIS Group";

  const openVentureModal = (v) => {
    activeVentureName = v.name;
    modalTag.textContent = v.tag;
    modalTag.className = "tag " + (v.tagClass || "");
    modalTitle.textContent = v.name;
    modalSummary.textContent = v.summary;
    modalPoints.innerHTML = "";
    for (const pt of v.points) modalPoints.appendChild(el("li", "", pt));
    modalStage.textContent = v.stage;
    modal.classList.remove("hidden");
  };

  const closeVentureModal = () => modal.classList.add("hidden");

  for (const v of VENTURES) {
    const card = el("article", "card venture-card");
    const top = el("div");
    top.append(el("span", "tag " + (v.tagClass || ""), v.tag), el("h3", "", v.name), el("p", "", v.summary));
    const btn = el("button", "btn btn-ghost btn-sm", "View How It Operates");
    btn.type = "button";
    btn.style.marginTop = "0.5rem";
    btn.style.alignSelf = "flex-start";
    btn.addEventListener("click", () => openVentureModal(v));
    card.append(top, btn);
    ventureGrid.appendChild(card);
  }

  document.getElementById("modalClose").addEventListener("click", closeVentureModal);
  document.getElementById("modalDismissBtn").addEventListener("click", closeVentureModal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeVentureModal();
  });
  modalAskBtn.addEventListener("click", () => {
    closeVentureModal();
    window.open(`/contact?venture=${encodeURIComponent(activeVentureName)}`, "_blank", "noopener");
  });
}

// --- Contact / Communication Hub Page ---
const hubMessageForm = document.getElementById("hubMessageForm");
const hubRegisterForm = document.getElementById("hubRegisterForm");
if (hubMessageForm && hubRegisterForm) {
  const hubTabs = document.querySelectorAll("[data-hub-tab]");
  const hubType = document.getElementById("hubType");
  const hubSubmitBtn = document.getElementById("hubSubmitBtn");
  const hubFeedback = document.getElementById("hubFeedback");

  const setFeedback = (kind, nodes) => {
    hubFeedback.innerHTML = "";
    const box = el("div", `alert alert-${kind}`);
    for (const n of nodes) box.appendChild(n);
    hubFeedback.appendChild(box);
  };

  const activateTab = (tab) => {
    hubTabs.forEach((b) => b.classList.toggle("active", b.dataset.hubTab === tab));
    hubFeedback.innerHTML = "";
    if (tab === "register") {
      hubMessageForm.classList.add("hidden");
      hubRegisterForm.classList.remove("hidden");
    } else {
      hubRegisterForm.classList.add("hidden");
      hubMessageForm.classList.remove("hidden");
      hubType.value = tab;
      hubSubmitBtn.textContent =
        tab === "partner" ? "Send Partnership Interest" : "Send Inquiry Inside Website";
    }
  };

  hubTabs.forEach((btn) => btn.addEventListener("click", () => activateTab(btn.dataset.hubTab)));

  // Preselect venture or tab from URL
  const params = new URLSearchParams(window.location.search);
  const vParam = params.get("venture");
  if (vParam) {
    const sel = document.getElementById("hubVenture");
    for (const opt of sel.options) {
      if (opt.textContent === vParam) sel.value = opt.value;
    }
  }
  if (window.location.hash === "#register") activateTab("register");
  if (window.location.hash === "#partner") activateTab("partner");

  hubMessageForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    hubSubmitBtn.disabled = true;
    hubFeedback.innerHTML = "";
    try {
      const res = await fetch("/api/threads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: hubType.value,
          name: document.getElementById("hubName").value.trim(),
          email: document.getElementById("hubEmail").value.trim(),
          phone: document.getElementById("hubPhone").value.trim(),
          organization: document.getElementById("hubOrg").value.trim(),
          venture: document.getElementById("hubVenture").value,
          subject: document.getElementById("hubSubject").value.trim(),
          message: document.getElementById("hubBody").value.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not send message.");

      hubMessageForm.reset();
      if (data.accessKey) {
        const linkUrl = `/portal?thread=${encodeURIComponent(data.thread.id)}&key=${encodeURIComponent(data.accessKey)}`;
        const openLink = el("a", "btn btn-festive btn-sm", "Open Live Conversation Window ↗");
        openLink.href = linkUrl;
        openLink.target = "_blank";
        openLink.rel = "noopener";
        openLink.style.marginTop = "0.65rem";

        const detail = el("div");
        detail.append(
          el("strong", "", "Message received! "),
          document.createTextNode("Save your private Thread ID and Access Code to continue chatting with ORBIS Admin inside the portal: "),
          el("br"),
          document.createTextNode("Thread ID: "),
          el("span", "code-pill", data.thread.id),
          document.createTextNode("  Access Code: "),
          el("span", "code-pill", data.accessKey),
          el("br"),
          openLink
        );
        setFeedback("ok", [detail]);
      } else {
        const openLink = el("a", "btn btn-festive btn-sm", "Open Portal Window ↗");
        openLink.href = `/portal?thread=${encodeURIComponent(data.thread.id)}`;
        openLink.target = "_blank";
        openLink.rel = "noopener";
        openLink.style.marginLeft = "0.65rem";
        setFeedback("ok", [el("strong", "", "Sent! Your conversation is live inside the portal."), openLink]);
      }
    } catch (err) {
      setFeedback("err", [document.createTextNode(err.message)]);
    } finally {
      hubSubmitBtn.disabled = false;
    }
  });

  hubRegisterForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    hubFeedback.innerHTML = "";
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: document.getElementById("regName").value.trim(),
          email: document.getElementById("regEmail").value.trim(),
          role: document.getElementById("regRole").value,
          organization: document.getElementById("regOrg").value.trim(),
          phone: document.getElementById("regPhone").value.trim(),
          password: document.getElementById("regPassword").value,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create account.");
      window.location.href = "/portal";
    } catch (err) {
      setFeedback("err", [document.createTextNode(err.message)]);
    }
  });
}
