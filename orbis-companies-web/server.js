"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");
const crypto = require("crypto");

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "0.0.0.0";
const DEFAULT_DATA_DIR = process.env.VERCEL ? path.join(os.tmpdir(), "orbis-data") : path.join(__dirname, "data");
const DATA_DIR = path.resolve(process.env.DATA_DIR || DEFAULT_DATA_DIR);
const STORE_FILE = path.join(DATA_DIR, "orbis_store.json");
const PUBLIC_DIR = path.join(__dirname, "public");
const SESSION_COOKIE = "orbis_sid";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const SECURE_COOKIES = process.env.SECURE_COOKIES === "true";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

const VALID_THREAD_TYPES = new Set(["inquiry", "partner", "user"]);
const VALID_STATUSES = new Set(["open", "replied", "closed"]);
const VALID_VENTURES = new Set([
  "General / ORBIS Group",
  "AGROSPHERE",
  "BRX",
  "AGRILAND / SoilScan",
  "SPORA AI",
  "AGROTRADE",
  "NEXORA CLOUD",
  "SHIELD WALLET",
  "AGROvest",
  "GREENROOM",
  "AGROSURE",
]);

// --- Storage (atomic single-file JSON persistence, zero native build deps) ---
function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function emptyStore() {
  return {
    users: [],
    sessions: [],
    threads: [],
    messages: [],
  };
}

function loadStore() {
  ensureDataDir();
  if (!fs.existsSync(STORE_FILE)) {
    const fresh = emptyStore();
    saveStore(fresh);
    return fresh;
  }
  const raw = fs.readFileSync(STORE_FILE, "utf8");
  const parsed = JSON.parse(raw);
  return {
    users: Array.isArray(parsed.users) ? parsed.users : [],
    sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    threads: Array.isArray(parsed.threads) ? parsed.threads : [],
    messages: Array.isArray(parsed.messages) ? parsed.messages : [],
  };
}

function saveStore(store) {
  ensureDataDir();
  const tmp = `${STORE_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2), { encoding: "utf8", mode: 0o600 });
  fs.renameSync(tmp, STORE_FILE);
}

// --- Crypto & Auth helpers ---
function newId(prefix) {
  return `${prefix}_${crypto.randomBytes(8).toString("hex")}`;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, keyHex] = storedHash.split(":");
  const keyBuf = Buffer.from(keyHex, "hex");
  const derived = crypto.scryptSync(password, salt, keyBuf.length);
  return keyBuf.length === derived.length && crypto.timingSafeEqual(keyBuf, derived);
}

function sha256(val) {
  return crypto.createHash("sha256").update(String(val)).digest("hex");
}

function timingSafeHexEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

function cleanStr(val, maxLen = 200) {
  return String(val || "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, maxLen);
}

function cleanBody(val, maxLen = 4000) {
  return String(val || "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, maxLen);
}

function parseCookies(req) {
  const out = {};
  const header = req.headers.cookie || "";
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

function setSessionCookie(res, token) {
  const flags = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (SECURE_COOKIES) flags.push("Secure");
  res.setHeader("Set-Cookie", flags.join("; "));
}

function clearSessionCookie(res) {
  const flags = [`${SESSION_COOKIE}=`, "Path=/", "HttpOnly", "SameSite=Strict", "Max-Age=0"];
  if (SECURE_COOKIES) flags.push("Secure");
  res.setHeader("Set-Cookie", flags.join("; "));
}

function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    organization: user.organization || "",
    phone: user.phone || "",
    createdAt: user.createdAt,
  };
}

function getSessionUser(req, store) {
  const cookies = parseCookies(req);
  const rawToken = cookies[SESSION_COOKIE];
  if (!rawToken) return null;
  const tokenHash = sha256(rawToken);
  const now = Date.now();
  const sess = store.sessions.find((s) => s.tokenHash === tokenHash && s.expiresAt > now);
  if (!sess) return null;
  return store.users.find((u) => u.id === sess.userId) || null;
}

function createSession(store, userId) {
  const now = Date.now();
  store.sessions = store.sessions.filter((s) => s.expiresAt > now);
  const rawToken = crypto.randomBytes(32).toString("hex");
  store.sessions.push({
    tokenHash: sha256(rawToken),
    userId,
    expiresAt: now + SESSION_TTL_MS,
  });
  return rawToken;
}

// --- Simple per-IP rate limiting ---
const rateBuckets = new Map();
function checkRateLimit(req, bucketKey, maxHits, windowMs) {
  const ip = (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown").split(",")[0].trim();
  const key = `${bucketKey}:${ip}`;
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxHits) return false;
  entry.count += 1;
  return true;
}

// --- Security Headers & Responses ---
function applySecurityHeaders(res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'"
  );
}

function sendJson(res, status, payload) {
  applySecurityHeaders(res);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.writeHead(status);
  res.end(JSON.stringify(payload));
}

function readJsonBody(req, maxBytes = 128 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(Object.assign(new Error("Payload too large"), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(Object.assign(new Error("Invalid JSON body"), { status: 400 }));
      }
    });
    req.on("error", reject);
  });
}

function hasAdmin(store) {
  return store.users.some((u) => u.role === "admin");
}

function seedAdminFromEnv() {
  const email = normalizeEmail(process.env.ADMIN_EMAIL);
  const password = String(process.env.ADMIN_PASSWORD || "");
  const name = cleanStr(process.env.ADMIN_NAME || "ORBIS Admin", 100);
  if (!email || !password) return;
  const store = loadStore();
  if (hasAdmin(store)) return;
  if (!isValidEmail(email) || password.length < 10) {
    console.warn("Skipping env ADMIN bootstrap: valid email and 10+ char password required.");
    return;
  }
  store.users.push({
    id: newId("usr"),
    name,
    email,
    role: "admin",
    organization: "ORBIS Companies",
    phone: "",
    passwordHash: hashPassword(password),
    createdAt: new Date().toISOString(),
  });
  saveStore(store);
  console.log(`Initial admin account created for ${email}`);
}

function enrichThreadSummary(thread, store, viewerRole) {
  const msgs = store.messages.filter((m) => m.threadId === thread.id);
  const last = msgs[msgs.length - 1] || null;
  const unread = msgs.filter((m) => (viewerRole === "admin" ? !m.readByAdmin : !m.readBySender)).length;
  return {
    id: thread.id,
    type: thread.type,
    subject: thread.subject,
    venture: thread.venture,
    senderUserId: thread.senderUserId,
    senderName: thread.senderName,
    senderEmail: thread.senderEmail,
    senderOrg: thread.senderOrg || "",
    senderPhone: thread.senderPhone || "",
    status: thread.status,
    createdAt: thread.createdAt,
    updatedAt: thread.updatedAt,
    messageCount: msgs.length,
    unreadCount: unread,
    lastMessagePreview: last ? last.body.slice(0, 120) : "",
    lastMessageRole: last ? last.senderRole : null,
  };
}

function authorizeThreadAccess(thread, user, accessKey) {
  if (!thread) return null;
  if (user && user.role === "admin") return "admin";
  if (user && thread.senderUserId && thread.senderUserId === user.id) return user.role;
  if (accessKey && thread.accessKeyHash && timingSafeHexEqual(sha256(accessKey), thread.accessKeyHash)) {
    return "visitor";
  }
  return null;
}

// --- API Router ---
async function handleApi(req, res, urlObj) {
  const pathname = urlObj.pathname;
  const method = req.method;

  // Health & setup status
  if (method === "GET" && pathname === "/api/bootstrap") {
    const store = loadStore();
    const user = getSessionUser(req, store);
    return sendJson(res, 200, {
      needsAdminSetup: !hasAdmin(store),
      user: publicUser(user),
    });
  }

  // One-time Admin setup (permanently disabled after first admin exists)
  if (method === "POST" && pathname === "/api/setup/admin") {
    if (!checkRateLimit(req, "setup", 10, 15 * 60 * 1000)) {
      return sendJson(res, 429, { error: "Too many setup attempts. Please wait and try again." });
    }
    const store = loadStore();
    if (hasAdmin(store)) {
      return sendJson(res, 403, { error: "Admin account is already configured." });
    }
    const body = await readJsonBody(req);
    const name = cleanStr(body.name, 100);
    const email = normalizeEmail(body.email);
    const password = String(body.password || "");
    if (!name || !isValidEmail(email)) {
      return sendJson(res, 400, { error: "Provide a valid full name and email address." });
    }
    if (password.length < 10) {
      return sendJson(res, 400, { error: "Admin password must be at least 10 characters." });
    }
    const admin = {
      id: newId("usr"),
      name,
      email,
      role: "admin",
      organization: "ORBIS Companies",
      phone: cleanStr(body.phone, 40),
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };
    store.users.push(admin);
    const token = createSession(store, admin.id);
    saveStore(store);
    setSessionCookie(res, token);
    return sendJson(res, 201, { user: publicUser(admin) });
  }

  // Register (User or Partner only — never admin)
  if (method === "POST" && pathname === "/api/auth/register") {
    if (!checkRateLimit(req, "register", 15, 15 * 60 * 1000)) {
      return sendJson(res, 429, { error: "Too many registration attempts. Please try again later." });
    }
    const body = await readJsonBody(req);
    const name = cleanStr(body.name, 100);
    const email = normalizeEmail(body.email);
    const password = String(body.password || "");
    const role = body.role === "partner" ? "partner" : "user";
    const organization = cleanStr(body.organization, 120);
    const phone = cleanStr(body.phone, 40);

    if (!name || !isValidEmail(email)) {
      return sendJson(res, 400, { error: "Provide your full name and a valid email address." });
    }
    if (password.length < 8) {
      return sendJson(res, 400, { error: "Password must be at least 8 characters." });
    }
    const store = loadStore();
    if (store.users.some((u) => u.email === email)) {
      return sendJson(res, 409, { error: "An account with this email already exists. Please sign in." });
    }
    const user = {
      id: newId("usr"),
      name,
      email,
      role,
      organization,
      phone,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };
    store.users.push(user);
    const token = createSession(store, user.id);
    saveStore(store);
    setSessionCookie(res, token);
    return sendJson(res, 201, { user: publicUser(user) });
  }

  // Sign in
  if (method === "POST" && pathname === "/api/auth/login") {
    if (!checkRateLimit(req, "login", 15, 15 * 60 * 1000)) {
      return sendJson(res, 429, { error: "Too many login attempts. Please wait 15 minutes." });
    }
    const body = await readJsonBody(req);
    const email = normalizeEmail(body.email);
    const password = String(body.password || "");
    const store = loadStore();
    const user = store.users.find((u) => u.email === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return sendJson(res, 401, { error: "Invalid email or password." });
    }
    const token = createSession(store, user.id);
    saveStore(store);
    setSessionCookie(res, token);
    return sendJson(res, 200, { user: publicUser(user) });
  }

  // Sign out
  if (method === "POST" && pathname === "/api/auth/logout") {
    const store = loadStore();
    const cookies = parseCookies(req);
    if (cookies[SESSION_COOKIE]) {
      const tokenHash = sha256(cookies[SESSION_COOKIE]);
      store.sessions = store.sessions.filter((s) => s.tokenHash !== tokenHash);
      saveStore(store);
    }
    clearSessionCookie(res);
    return sendJson(res, 200, { ok: true });
  }

  // Submit a new public inquiry, partner application, or authenticated user thread
  if (method === "POST" && pathname === "/api/threads") {
    if (!checkRateLimit(req, "threads_create", 20, 15 * 60 * 1000)) {
      return sendJson(res, 429, { error: "Too many submissions. Please try again in a few minutes." });
    }
    const store = loadStore();
    const user = getSessionUser(req, store);
    const body = await readJsonBody(req);

    const requestedType = cleanStr(body.type, 20);
    let threadType = VALID_THREAD_TYPES.has(requestedType) ? requestedType : "inquiry";
    if (user && user.role === "partner" && !requestedType) threadType = "partner";
    if (user && user.role === "user" && !requestedType) threadType = "user";

    const ventureInput = cleanStr(body.venture || "General / ORBIS Group", 60);
    const venture = VALID_VENTURES.has(ventureInput) ? ventureInput : "General / ORBIS Group";
    const subject = cleanStr(body.subject, 140);
    const messageBody = cleanBody(body.message, 4000);

    const senderName = user ? user.name : cleanStr(body.name, 100);
    const senderEmail = user ? user.email : normalizeEmail(body.email);
    const senderOrg = user ? (cleanStr(body.organization, 120) || user.organization) : cleanStr(body.organization, 120);
    const senderPhone = user ? (cleanStr(body.phone, 40) || user.phone) : cleanStr(body.phone, 40);

    if (!senderName || !isValidEmail(senderEmail)) {
      return sendJson(res, 400, { error: "Please provide a valid name and email address." });
    }
    if (!subject) {
      return sendJson(res, 400, { error: "Please include a short subject." });
    }
    if (messageBody.length < 5) {
      return sendJson(res, 400, { error: "Please write a message before sending." });
    }

    const nowIso = new Date().toISOString();
    const rawAccessKey = user ? null : crypto.randomBytes(12).toString("hex");
    const thread = {
      id: newId("thr"),
      type: threadType,
      subject,
      venture,
      senderUserId: user ? user.id : null,
      senderName,
      senderEmail,
      senderOrg,
      senderPhone,
      accessKeyHash: rawAccessKey ? sha256(rawAccessKey) : null,
      status: "open",
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const firstMsg = {
      id: newId("msg"),
      threadId: thread.id,
      senderId: user ? user.id : null,
      senderName,
      senderRole: user ? user.role : "visitor",
      body: messageBody,
      readByAdmin: user ? user.role === "admin" : false,
      readBySender: true,
      createdAt: nowIso,
    };
    store.threads.push(thread);
    store.messages.push(firstMsg);
    saveStore(store);

    return sendJson(res, 201, {
      thread: enrichThreadSummary(thread, store, user ? user.role : "visitor"),
      accessKey: rawAccessKey,
    });
  }

  // Admin initiates a thread directly with a registered user or partner
  if (method === "POST" && pathname === "/api/admin/threads") {
    const store = loadStore();
    const user = getSessionUser(req, store);
    if (!user || user.role !== "admin") {
      return sendJson(res, 403, { error: "Admin access required." });
    }
    const body = await readJsonBody(req);
    const targetUser = store.users.find((u) => u.id === cleanStr(body.userId, 60));
    if (!targetUser || targetUser.role === "admin") {
      return sendJson(res, 404, { error: "Target user or partner account not found." });
    }
    const subject = cleanStr(body.subject, 140);
    const messageBody = cleanBody(body.message, 4000);
    const ventureInput = cleanStr(body.venture || "General / ORBIS Group", 60);
    const venture = VALID_VENTURES.has(ventureInput) ? ventureInput : "General / ORBIS Group";
    if (!subject || messageBody.length < 2) {
      return sendJson(res, 400, { error: "Subject and message are required." });
    }
    const nowIso = new Date().toISOString();
    const thread = {
      id: newId("thr"),
      type: targetUser.role === "partner" ? "partner" : "user",
      subject,
      venture,
      senderUserId: targetUser.id,
      senderName: targetUser.name,
      senderEmail: targetUser.email,
      senderOrg: targetUser.organization || "",
      senderPhone: targetUser.phone || "",
      accessKeyHash: null,
      status: "replied",
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    store.threads.push(thread);
    store.messages.push({
      id: newId("msg"),
      threadId: thread.id,
      senderId: user.id,
      senderName: user.name,
      senderRole: "admin",
      body: messageBody,
      readByAdmin: true,
      readBySender: false,
      createdAt: nowIso,
    });
    saveStore(store);
    return sendJson(res, 201, { thread: enrichThreadSummary(thread, store, "admin") });
  }

  // List threads (Admin sees all; User/Partner sees their own)
  if (method === "GET" && pathname === "/api/threads") {
    const store = loadStore();
    const user = getSessionUser(req, store);
    if (!user) {
      return sendJson(res, 401, { error: "Sign in to view conversations." });
    }
    const filterType = urlObj.searchParams.get("type") || "all";
    const filterStatus = urlObj.searchParams.get("status") || "all";
    const q = (urlObj.searchParams.get("q") || "").trim().toLowerCase();

    let rows =
      user.role === "admin"
        ? store.threads
        : store.threads.filter((t) => t.senderUserId === user.id);

    if (filterType !== "all" && VALID_THREAD_TYPES.has(filterType)) {
      rows = rows.filter((t) => t.type === filterType);
    }
    if (filterStatus !== "all" && VALID_STATUSES.has(filterStatus)) {
      rows = rows.filter((t) => t.status === filterStatus);
    }
    if (q) {
      rows = rows.filter(
        (t) =>
          t.subject.toLowerCase().includes(q) ||
          t.senderName.toLowerCase().includes(q) ||
          t.senderEmail.toLowerCase().includes(q) ||
          (t.senderOrg || "").toLowerCase().includes(q) ||
          t.venture.toLowerCase().includes(q)
      );
    }

    rows = [...rows].sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
    const enriched = rows.map((t) => enrichThreadSummary(t, store, user.role));

    const stats =
      user.role === "admin"
        ? {
            total: store.threads.length,
            inquiries: store.threads.filter((t) => t.type === "inquiry").length,
            partners: store.threads.filter((t) => t.type === "partner").length,
            users: store.threads.filter((t) => t.type === "user").length,
            accounts: store.users.filter((u) => u.role !== "admin").length,
            unread: store.messages.filter((m) => !m.readByAdmin).length,
          }
        : {
            total: enriched.length,
            unread: enriched.reduce((sum, t) => sum + t.unreadCount, 0),
          };

    return sendJson(res, 200, { threads: enriched, stats });
  }

  // Get single thread + messages (Admin, owner User/Partner, or Visitor with valid access key)
  const threadGetMatch = pathname.match(/^\/api\/threads\/([^/]+)$/);
  if (method === "GET" && threadGetMatch) {
    const store = loadStore();
    const user = getSessionUser(req, store);
    const threadId = decodeURIComponent(threadGetMatch[1]);
    const accessKey = urlObj.searchParams.get("key") || req.headers["x-thread-key"] || "";
    const thread = store.threads.find((t) => t.id === threadId);
    const accessRole = authorizeThreadAccess(thread, user, accessKey);
    if (!accessRole) {
      return sendJson(res, 403, { error: "Access denied. Check your sign-in or conversation access code." });
    }
    let changed = false;
    const messages = store.messages
      .filter((m) => m.threadId === thread.id)
      .map((m) => {
        if (accessRole === "admin" && !m.readByAdmin) {
          m.readByAdmin = true;
          changed = true;
        }
        if (accessRole !== "admin" && !m.readBySender) {
          m.readBySender = true;
          changed = true;
        }
        return {
          id: m.id,
          senderName: m.senderName,
          senderRole: m.senderRole,
          body: m.body,
          createdAt: m.createdAt,
        };
      });
    if (changed) saveStore(store);

    return sendJson(res, 200, {
      thread: enrichThreadSummary(thread, store, accessRole),
      messages,
      viewerRole: accessRole,
    });
  }

  // Reply to a thread inside the website
  const threadMsgMatch = pathname.match(/^\/api\/threads\/([^/]+)\/messages$/);
  if (method === "POST" && threadMsgMatch) {
    if (!checkRateLimit(req, "messages_post", 40, 5 * 60 * 1000)) {
      return sendJson(res, 429, { error: "Too many messages sent quickly. Please wait a moment." });
    }
    const store = loadStore();
    const user = getSessionUser(req, store);
    const threadId = decodeURIComponent(threadMsgMatch[1]);
    const body = await readJsonBody(req);
    const accessKey = cleanStr(body.key || req.headers["x-thread-key"] || "", 120);
    const thread = store.threads.find((t) => t.id === threadId);
    const accessRole = authorizeThreadAccess(thread, user, accessKey);
    if (!accessRole) {
      return sendJson(res, 403, { error: "Access denied. Sign in or provide the valid conversation access code." });
    }
    const text = cleanBody(body.body, 4000);
    if (!text) {
      return sendJson(res, 400, { error: "Message cannot be empty." });
    }
    const nowIso = new Date().toISOString();
    const senderName = user ? user.name : thread.senderName;
    const msg = {
      id: newId("msg"),
      threadId: thread.id,
      senderId: user ? user.id : null,
      senderName,
      senderRole: accessRole,
      body: text,
      readByAdmin: accessRole === "admin",
      readBySender: accessRole !== "admin",
      createdAt: nowIso,
    };
    store.messages.push(msg);
    thread.updatedAt = nowIso;
    thread.status = accessRole === "admin" ? "replied" : "open";
    saveStore(store);

    return sendJson(res, 201, {
      message: {
        id: msg.id,
        senderName: msg.senderName,
        senderRole: msg.senderRole,
        body: msg.body,
        createdAt: msg.createdAt,
      },
      thread: enrichThreadSummary(thread, store, accessRole),
    });
  }

  // Update thread status (Admin only)
  const threadStatusMatch = pathname.match(/^\/api\/threads\/([^/]+)\/status$/);
  if (method === "POST" && threadStatusMatch) {
    const store = loadStore();
    const user = getSessionUser(req, store);
    if (!user || user.role !== "admin") {
      return sendJson(res, 403, { error: "Admin access required." });
    }
    const threadId = decodeURIComponent(threadStatusMatch[1]);
    const thread = store.threads.find((t) => t.id === threadId);
    if (!thread) return sendJson(res, 404, { error: "Conversation not found." });
    const body = await readJsonBody(req);
    const status = cleanStr(body.status, 20);
    if (!VALID_STATUSES.has(status)) {
      return sendJson(res, 400, { error: "Invalid status value." });
    }
    thread.status = status;
    thread.updatedAt = new Date().toISOString();
    saveStore(store);
    return sendJson(res, 200, { thread: enrichThreadSummary(thread, store, "admin") });
  }

  // Admin list registered users & partners
  if (method === "GET" && pathname === "/api/admin/users") {
    const store = loadStore();
    const user = getSessionUser(req, store);
    if (!user || user.role !== "admin") {
      return sendJson(res, 403, { error: "Admin access required." });
    }
    const users = store.users
      .filter((u) => u.role !== "admin")
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""))
      .map((u) => ({
        ...publicUser(u),
        threadCount: store.threads.filter((t) => t.senderUserId === u.id).length,
      }));
    return sendJson(res, 200, { users });
  }

  return sendJson(res, 404, { error: "Endpoint not found." });
}

// --- Static File Server ---
function serveStatic(req, res, urlObj) {
  let reqPath = decodeURIComponent(urlObj.pathname);
  const routeMap = {
    "/": "/index.html",
    "/about": "/about.html",
    "/ventures": "/ventures.html",
    "/objectives": "/objectives.html",
    "/contact": "/contact.html",
    "/portal": "/portal.html",
    "/admin": "/portal.html",
  };
  if (routeMap[reqPath]) reqPath = routeMap[reqPath];

  const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, "");
  const fullPath = path.join(PUBLIC_DIR, safePath);
  if (!fullPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }
  fs.readFile(fullPath, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Not found");
    }
    const ext = path.extname(fullPath).toLowerCase();
    applySecurityHeaders(res);
    res.setHeader("Content-Type", MIME_TYPES[ext] || "application/octet-stream");
    res.writeHead(200);
    res.end(data);
  });
}

seedAdminFromEnv();

const server = http.createServer(async (req, res) => {
  try {
    const urlObj = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    if (urlObj.pathname.startsWith("/api/")) {
      return await handleApi(req, res, urlObj);
    }
    return serveStatic(req, res, urlObj);
  } catch (err) {
    const status = err.status || 500;
    return sendJson(res, status, { error: status >= 500 ? "Internal server error." : err.message });
  }
});

const onListen = () => {
  console.log(`ORBIS Companies server listening at http://${HOST}:${PORT}`);
};

if (process.env.VERCEL) {
  server.listen(PORT, onListen);
} else {
  server.listen(PORT, HOST, onListen);
}
