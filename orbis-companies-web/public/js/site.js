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
    stage: "Stage: Core agricultural ecosystem venture."
  },
  {
    name: "BRX",
    tag: "Protocol V3.0 Draft",
    tagClass: "tag-draft",
    summary: "Proposed standalone Proof-of-Work Layer-1 blockchain documented in the BRX Protocol Version 3.0 Draft and Concise White Paper (V3.0).",
    points: [
      "Permissionless, independently verifiable Proof-of-Work peer-to-peer cash design",
      "Finite issuance schedule with zero premine and no admin minting keys",
      "UTXO ledger with stealth one-time output keys for receiver privacy only"
    ],
    stage: "Stage: Draft specification for engineering review — not implemented, audited, or approved for mainnet."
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
    stage: "Stage: Indicative field assessment tool; major decisions should be confirmed by lab tests and experts."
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
    stage: "Stage: Integrated ecosystem intelligence component."
  },
  {
    name: "AGROTRADE",
    tag: "Working Software",
    tagClass: "",
    summary: "Agricultural commodity trading platform enabling transparent buying and selling in Ugandan shillings.",
    points: [
      "Order book where traders set prices, plus liquidity pools for instant swaps",
      "Integrated wallet, price charts, alerts, reference prices and risk controls",
      "Built for clear pricing and local-currency usability"
    ],
    stage: "Stage: Working, tested exchange in Ugandan shillings with manual funding; legal opinion prior to broad rollout."
  },
  {
    name: "NEXORA CLOUD",
    tag: "Working Full-Stack",
    tagClass: "",
    summary: "Independent self-hosted cloud infrastructure platform combining code collaboration and application deployment for ORBIS ventures and developers.",
    points: [
      "Multi-tenant organizations across Development, Staging and Production environments",
      "Supports web apps, APIs, background workers, Git repositories, PostgreSQL and S3-compatible storage",
      "Role-based access permissions, hardened headers and automated backup/restore tooling"
    ],
    stage: "Stage: Working full-stack platform with web console, API, background workers and test suite."
  },
  {
    name: "SHIELD WALLET",
    tag: "Local Prototype",
    tagClass: "tag-draft",
    summary: "Self-custody cryptocurrency wallet and signing firewall designed for BNB Smart Chain and BEP-20 tokens (including USDT).",
    points: [
      "Encrypted local vault with standard 12-word recovery phrases and optional decoy vault PIN",
      "Clear-Sign Intent Firewall decoding transaction data and warning about risky approvals or lookalike addresses",
      "Offline QR signing, Web3 message compatibility (EIP-191 / EIP-712) and inheritance timer concept"
    ],
    stage: "Stage: Working local prototype using a software-based vault; not yet independently audited or publicly launched."
  },
  {
    name: "AGROvest",
    tag: "Model Pending",
    tagClass: "tag-upcoming",
    summary: "Separate financial technology and investment management platform within the ORBIS portfolio — developed distinctly from AGROSPHERE and AGROTRADE.",
    points: [
      "Dedicated identity for investment and fund management",
      "Separate from commodity trading (AGROTRADE) and protocol research (BRX)",
      "Core structure (managed pools vs. individual opportunities) still to be confirmed"
    ],
    stage: "Stage: Identity established; must not accept investor funds before required licences are in place."
  },
  {
    name: "GREENROOM",
    tag: "Gaming PWA",
    tagClass: "",
    summary: "Mobile-first Ugandan gaming platform (Kampala Gold Lounge) blending East African skill games with instant entertainment.",
    points: [
      "PvP Drafts and Matatu (Draft 44, Classic 52, Joker 54) plus free practice classics",
      "Weekly Bronze–Diamond leagues with English and Luganda support",
      "Responsible-play tools: session timer, deposit limits, cool-off and self-exclusion"
    ],
    stage: "Stage: Lightweight progressive web app; real-money play requires NLGRB licensing and 25+ verification."
  },
  {
    name: "AGROSURE",
    tag: "Upcoming",
    tagClass: "tag-upcoming",
    summary: "Upcoming venture aimed at helping farmers and agribusinesses protect livelihoods against seasonal losses.",
    points: [
      "Proposed starting focus: drought, flood, pest/disease crop cover and livestock loss",
      "Consent-based link with AGRILAND records and AGROSPHERE activity",
      "Route to market via licensed insurer partnership and regulatory advice"
    ],
    stage: "Stage: Upcoming concept; will not sell cover or collect premiums without required approvals."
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
