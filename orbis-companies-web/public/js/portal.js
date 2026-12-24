"use strict";

const state = {
  user: null,
  filter: "all",
  statusFilter: "all",
  search: "",
  activeThreadId: null,
  visitorThreadId: null,
  visitorKey: null,
  pollTimer: null,
};

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function fmtDate(iso) {
  try {
    return new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
  } catch {
    return iso || "";
  }
}

function showAlert(container, kind, text) {
  container.innerHTML = "";
  if (!text) return;
  container.appendChild(el("div", `alert alert-${kind}`, text));
}

function showView(id) {
  for (const v of ["adminSetupView", "authView", "visitorThreadView", "dashboardView"]) {
    document.getElementById(v).classList.toggle("hidden", v !== id);
  }
}

function clearPoll() {
  if (state.pollTimer) {
    clearInterval(state.pollTimer);
    state.pollTimer = null;
  }
}

async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

// --- Boot ---
async function boot() {
  clearPoll();
  const params = new URLSearchParams(window.location.search);
  const urlThread = params.get("thread");
  const urlKey = params.get("key");

  const bootData = await apiFetch("/api/bootstrap");
  state.user = bootData.user;

  const badge = document.getElementById("headerUserBadge");
  const logoutBtn = document.getElementById("logoutBtn");

  if (state.user) {
    badge.textContent = `${state.user.name} (${state.user.role})`;
    badge.classList.remove("hidden");
    logoutBtn.classList.remove("hidden");
    state.activeThreadId = urlThread || null;
    enterDashboard();
    return;
  }

  badge.classList.add("hidden");
  logoutBtn.classList.add("hidden");

  if (urlThread && urlKey) {
    await openVisitorThread(urlThread, urlKey);
    return;
  }

  if (bootData.needsAdminSetup) {
    showView("adminSetupView");
  } else {
    showView("authView");
  }
}

// --- First-time Admin Setup ---
document.getElementById("adminSetupForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const fb = document.getElementById("setupFeedback");
  showAlert(fb, "", "");
  try {
    const data = await apiFetch("/api/setup/admin", {
      method: "POST",
      body: JSON.stringify({
        name: document.getElementById("setupName").value.trim(),
        email: document.getElementById("setupEmail").value.trim(),
        password: document.getElementById("setupPassword").value,
      }),
    });
    state.user = data.user;
    await boot();
  } catch (err) {
    showAlert(fb, "err", err.message);
  }
});

// --- Login ---
document.getElementById("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const fb = document.getElementById("loginFeedback");
  showAlert(fb, "", "");
  try {
    const data = await apiFetch("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: document.getElementById("loginEmail").value.trim(),
        password: document.getElementById("loginPassword").value,
      }),
    });
    state.user = data.user;
    await boot();
  } catch (err) {
    showAlert(fb, "err", err.message);
  }
});

// --- Logout ---
document.getElementById("logoutBtn").addEventListener("click", async () => {
  await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => {});
  state.user = null;
  state.activeThreadId = null;
  window.history.replaceState({}, "", "/portal");
  await boot();
});

// --- Visitor Lookup ---
document.getElementById("visitorLookupForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const fb = document.getElementById("lookupFeedback");
  showAlert(fb, "", "");
  const tid = document.getElementById("lookupThreadId").value.trim();
  const key = document.getElementById("lookupAccessKey").value.trim();
  try {
    await openVisitorThread(tid, key);
  } catch (err) {
    showAlert(fb, "err", err.message);
  }
});

document.getElementById("visitorExitBtn").addEventListener("click", () => {
  clearPoll();
  window.history.replaceState({}, "", "/portal");
  showView("authView");
});

async function openVisitorThread(threadId, accessKey) {
  const data = await apiFetch(`/api/threads/${encodeURIComponent(threadId)}?key=${encodeURIComponent(accessKey)}`);
  state.visitorThreadId = threadId;
  state.visitorKey = accessKey;
  window.history.replaceState({}, "", `/portal?thread=${encodeURIComponent(threadId)}&key=${encodeURIComponent(accessKey)}`);
  showView("visitorThreadView");
  renderChatPanel(document.getElementById("visitorChatMount"), data.thread, data.messages, "visitor", accessKey);
  clearPoll();
  state.pollTimer = setInterval(async () => {
    try {
      const fresh = await apiFetch(`/api/threads/${encodeURIComponent(threadId)}?key=${encodeURIComponent(accessKey)}`);
      updateMessagesOnly(document.getElementById("visitorChatMount"), fresh.messages, "visitor");
    } catch {
      // keep current messages if temporarily offline
    }
  }, 5000);
}

// --- Shared Chat Renderer ---
function buildMessageBubble(msg, viewerRole) {
  let cls = "msg-bubble";
  if (msg.senderRole === "admin") {
    cls += viewerRole === "admin" ? " from-admin" : "";
  } else if (viewerRole !== "admin") {
    cls += " from-me";
  }
  const bubble = el("div", cls);
  const meta = el("div", "msg-meta");
  const roleLabel = msg.senderRole === "admin" ? `${msg.senderName} · ORBIS Admin` : `${msg.senderName} · ${msg.senderRole}`;
  meta.append(el("span", "", roleLabel), el("span", "", fmtDate(msg.createdAt)));
  const body = el("div", "msg-text", msg.body);
  bubble.append(meta, body);
  return bubble;
}

function updateMessagesOnly(mount, messages, viewerRole) {
  const box = mount.querySelector(".chat-messages");
  if (!box) return;
  const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 90;
  box.innerHTML = "";
  if (!messages.length) {
    box.appendChild(el("div", "empty-state", "No messages yet."));
    return;
  }
  for (const m of messages) box.appendChild(buildMessageBubble(m, viewerRole));
  if (nearBottom) box.scrollTop = box.scrollHeight;
}

function renderChatPanel(mount, thread, messages, viewerRole, accessKey) {
  mount.innerHTML = "";

  const head = el("div", "chat-head");
  const info = el("div");
  const badges = el("div", "", "");
  badges.style.marginBottom = "0.35rem";
  const typeTag = el("span", `tag tag-${thread.type}`, thread.type.toUpperCase());
  const statusTag = el("span", `tag tag-${thread.status}`, thread.status.toUpperCase());
  typeTag.style.marginRight = "0.4rem";
  badges.append(typeTag, statusTag, el("span", "tag", thread.venture));
  info.append(
    badges,
    el("h3", "", thread.subject),
    el("small", "", `${thread.senderName} · ${thread.senderEmail}${thread.senderOrg ? " · " + thread.senderOrg : ""}${thread.senderPhone ? " · " + thread.senderPhone : ""}`)
  );
  head.appendChild(info);

  if (viewerRole === "admin") {
    const statusSel = el("select");
    statusSel.style.width = "140px";
    for (const s of ["open", "replied", "closed"]) {
      const opt = el("option", "", s.charAt(0).toUpperCase() + s.slice(1));
      opt.value = s;
      if (thread.status === s) opt.selected = true;
      statusSel.appendChild(opt);
    }
    statusSel.addEventListener("change", async () => {
      try {
        await apiFetch(`/api/threads/${encodeURIComponent(thread.id)}/status`, {
          method: "POST",
          body: JSON.stringify({ status: statusSel.value }),
        });
        await loadThreads();
      } catch (err) {
        alert(err.message);
      }
    });
    head.appendChild(statusSel);
  }

  const msgBox = el("div", "chat-messages");
  for (const m of messages) msgBox.appendChild(buildMessageBubble(m, viewerRole));

  const composer = el("form", "chat-composer");
  const textarea = el("textarea");
  textarea.placeholder = viewerRole === "admin" ? "Write your reply directly inside the website..." : "Send a reply to ORBIS Admin...";
  textarea.required = true;
  textarea.maxLength = 4000;
  const sendBtn = el("button", "btn btn-primary", "Send");
  sendBtn.type = "submit";
  composer.append(textarea, sendBtn);

  composer.addEventListener("submit", async (e) => {
    e.preventDefault();
    const bodyText = textarea.value.trim();
    if (!bodyText) return;
    sendBtn.disabled = true;
    try {
      const payload = { body: bodyText };
      if (accessKey) payload.key = accessKey;
      const res = await apiFetch(`/api/threads/${encodeURIComponent(thread.id)}/messages`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      textarea.value = "";
      msgBox.appendChild(buildMessageBubble(res.message, viewerRole));
      msgBox.scrollTop = msgBox.scrollHeight;
      if (viewerRole !== "visitor") await loadThreads();
    } catch (err) {
      alert(err.message);
    } finally {
      sendBtn.disabled = false;
    }
  });

  mount.append(head, msgBox, composer);
  msgBox.scrollTop = msgBox.scrollHeight;
}

// --- Authenticated Dashboard ---
async function enterDashboard() {
  showView("dashboardView");
  const isAdmin = state.user.role === "admin";
  document.getElementById("dashTitle").textContent = isAdmin ? "ORBIS Admin Inbox" : "My ORBIS Conversations";
  document.getElementById("dashSubtitle").textContent = isAdmin
    ? "Receive and reply to inquiries, interested partners, and registered users directly inside the website."
    : "Communicate directly with the ORBIS team inside this portal.";

  document.getElementById("adminStatsRow").classList.toggle("hidden", !isAdmin);
  document.getElementById("adminMainTabs").classList.toggle("hidden", !isAdmin);
  document.getElementById("newThreadBtn").classList.toggle("hidden", isAdmin);

  await loadThreads();
  if (state.activeThreadId) {
    await selectThread(state.activeThreadId);
  }
  clearPoll();
  state.pollTimer = setInterval(() => {
    if (state.filter === "accounts") return;
    loadThreads();
    if (state.activeThreadId) refreshActiveMessages();
  }, 5000);
}

async function loadThreads() {
  if (!state.user) return;
  const qs = new URLSearchParams({
    type: state.filter === "accounts" ? "all" : state.filter,
    status: state.statusFilter,
    q: state.search,
  });
  const data = await apiFetch(`/api/threads?${qs.toString()}`);

  if (state.user.role === "admin" && data.stats) {
    document.getElementById("statTotal").textContent = data.stats.total;
    document.getElementById("statInquiries").textContent = data.stats.inquiries;
    document.getElementById("statPartners").textContent = data.stats.partners;
    document.getElementById("statAccounts").textContent = data.stats.accounts;
    document.getElementById("statUnread").textContent = data.stats.unread;
  }

  const list = document.getElementById("threadList");
  list.innerHTML = "";
  if (!data.threads.length) {
    list.appendChild(el("div", "empty-state", "No conversations found."));
    return;
  }

  for (const t of data.threads) {
    const item = el("button", "thread-item" + (t.id === state.activeThreadId ? " active" : ""));
    item.type = "button";
    const top = el("div", "thread-item-top");
    top.appendChild(el("strong", "", t.subject));
    if (t.unreadCount > 0) top.appendChild(el("span", "badge-unread", String(t.unreadCount)));

    const meta = el("small", "", `${t.senderName} · ${t.type.toUpperCase()} · ${t.venture}`);
    const preview = el("small", "", t.lastMessagePreview || "No messages yet.");
    preview.style.marginTop = "0.2rem";

    item.append(top, meta, preview);
    item.addEventListener("click", () => selectThread(t.id));
    list.appendChild(item);
  }
}

async function selectThread(threadId) {
  state.activeThreadId = threadId;
  try {
    const data = await apiFetch(`/api/threads/${encodeURIComponent(threadId)}`);
    renderChatPanel(document.getElementById("chatPanel"), data.thread, data.messages, data.viewerRole, null);
    await loadThreads();
  } catch (err) {
    document.getElementById("chatPanel").innerHTML = "";
    document.getElementById("chatPanel").appendChild(el("div", "empty-state", err.message));
  }
}

async function refreshActiveMessages() {
  if (!state.activeThreadId) return;
  try {
    const data = await apiFetch(`/api/threads/${encodeURIComponent(state.activeThreadId)}`);
    updateMessagesOnly(document.getElementById("chatPanel"), data.messages, data.viewerRole);
  } catch {
    // ignore transient poll failures
  }
}

async function loadAccounts() {
  const data = await apiFetch("/api/admin/users");
  const tbody = document.getElementById("accountsTableBody");
  tbody.innerHTML = "";
  if (!data.users.length) {
    const tr = el("tr");
    const td = el("td", "", "No registered users or partners yet.");
    td.colSpan = 6;
    td.style.textAlign = "center";
    td.style.color = "var(--muted)";
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }
  for (const u of data.users) {
    const tr = el("tr");
    tr.appendChild(el("td", "", u.name));
    const roleTd = el("td");
    roleTd.appendChild(el("span", `tag tag-${u.role}`, u.role.toUpperCase()));
    tr.appendChild(roleTd);
    tr.appendChild(el("td", "", u.organization || "—"));
    tr.appendChild(el("td", "", `${u.email}${u.phone ? " · " + u.phone : ""}`));
    tr.appendChild(el("td", "", String(u.threadCount)));
    const actionTd = el("td");
    const msgBtn = el("button", "btn btn-primary btn-sm", "Message");
    msgBtn.type = "button";
    msgBtn.addEventListener("click", () => openNewThreadModal(u));
    actionTd.appendChild(msgBtn);
    tr.appendChild(actionTd);
    tbody.appendChild(tr);
  }
}

// Admin Tabs
document.querySelectorAll("[data-filter]").forEach((btn) => {
  btn.addEventListener("click", async () => {
    document.querySelectorAll("[data-filter]").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.filter = btn.dataset.filter;
    const isAccounts = state.filter === "accounts";
    document.getElementById("accountsView").classList.toggle("hidden", !isAccounts);
    document.getElementById("inboxWorkspace").classList.toggle("hidden", isAccounts);
    if (isAccounts) {
      await loadAccounts();
    } else {
      await loadThreads();
    }
  });
});

document.getElementById("searchInput").addEventListener("input", (e) => {
  state.search = e.target.value;
  loadThreads();
});

document.getElementById("statusFilter").addEventListener("change", (e) => {
  state.statusFilter = e.target.value;
  loadThreads();
});

document.getElementById("refreshBtn").addEventListener("click", () => {
  if (state.filter === "accounts") loadAccounts();
  else {
    loadThreads();
    if (state.activeThreadId) refreshActiveMessages();
  }
});

// New Thread Modal (User/Partner initiating, or Admin messaging an Account)
const ntModal = document.getElementById("newThreadModal");
const ntForm = document.getElementById("newThreadForm");
const ntFeedback = document.getElementById("newThreadFeedback");

function openNewThreadModal(targetUser = null) {
  ntForm.reset();
  ntFeedback.innerHTML = "";
  const isTargeted = Boolean(targetUser);
  document.getElementById("ntTargetUserId").value = isTargeted ? targetUser.id : "";
  document.getElementById("ntRecipientWrap").classList.toggle("hidden", !isTargeted);
  document.getElementById("ntRecipientLabel").value = isTargeted
    ? `${targetUser.name} (${targetUser.role}) — ${targetUser.email}`
    : "";
  document.getElementById("newThreadModalTitle").textContent = isTargeted
    ? `Message ${targetUser.name}`
    : "Start a New Conversation with ORBIS";
  ntModal.classList.remove("hidden");
}

document.getElementById("newThreadBtn").addEventListener("click", () => openNewThreadModal(null));
document.getElementById("newThreadClose").addEventListener("click", () => ntModal.classList.add("hidden"));
ntModal.addEventListener("click", (e) => {
  if (e.target === ntModal) ntModal.classList.add("hidden");
});

ntForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  ntFeedback.innerHTML = "";
  const targetUserId = document.getElementById("ntTargetUserId").value;
  try {
    let data;
    if (targetUserId) {
      data = await apiFetch("/api/admin/threads", {
        method: "POST",
        body: JSON.stringify({
          userId: targetUserId,
          venture: document.getElementById("ntVenture").value,
          subject: document.getElementById("ntSubject").value.trim(),
          message: document.getElementById("ntBody").value.trim(),
        }),
      });
    } else {
      data = await apiFetch("/api/threads", {
        method: "POST",
        body: JSON.stringify({
          type: state.user.role === "partner" ? "partner" : "user",
          venture: document.getElementById("ntVenture").value,
          subject: document.getElementById("ntSubject").value.trim(),
          message: document.getElementById("ntBody").value.trim(),
        }),
      });
    }
    ntModal.classList.add("hidden");
    state.filter = "all";
    document.querySelectorAll("[data-filter]").forEach((b) => b.classList.toggle("active", b.dataset.filter === "all"));
    document.getElementById("accountsView").classList.add("hidden");
    document.getElementById("inboxWorkspace").classList.remove("hidden");
    await loadThreads();
    await selectThread(data.thread.id);
  } catch (err) {
    showAlert(ntFeedback, "err", err.message);
  }
});

boot().catch((err) => {
  showView("authView");
  showAlert(document.getElementById("loginFeedback"), "err", err.message);
});
