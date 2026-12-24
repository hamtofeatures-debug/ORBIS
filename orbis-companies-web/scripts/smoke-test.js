"use strict";

const assert = require("assert");
const http = require("http");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "orbis-smoke-"));
const port = 38123;
const base = `http://127.0.0.1:${port}`;

function req(method, urlPath, body = null, cookie = "") {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const r = http.request(
      `${base}${urlPath}`,
      {
        method,
        headers: {
          ...(payload ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload) } : {}),
          ...(cookie ? { Cookie: cookie } : {}),
        },
      },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          let json = null;
          try { json = JSON.parse(text); } catch {}
          resolve({ status: res.statusCode, headers: res.headers, text, json });
        });
      }
    );
    r.on("error", reject);
    if (payload) r.write(payload);
    r.end();
  });
}

function cookieFrom(res) {
  const sc = res.headers["set-cookie"];
  if (!sc || !sc.length) return "";
  return sc[0].split(";")[0];
}

async function waitReady() {
  for (let i = 0; i < 30; i++) {
    try {
      const r = await req("GET", "/api/bootstrap");
      if (r.status === 200) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error("Server did not start in time");
}

(async () => {
  const child = spawn(process.execPath, ["server.js"], {
    env: { ...process.env, PORT: String(port), HOST: "127.0.0.1", DATA_DIR: tmpDir },
    stdio: "pipe",
  });

  try {
    await waitReady();

    // 1. Public pages serve cleanly
    const home = await req("GET", "/");
    assert.strictEqual(home.status, 200);
    assert(home.text.includes("ORBIS Companies"));
    for (const route of ["/about", "/ventures", "/objectives", "/contact", "/portal"]) {
      const r = await req("GET", route);
      assert.strictEqual(r.status, 200, `Expected 200 for ${route}`);
    }
    const png = await req("GET", "/img/orbis-logo-transparent.png");
    assert.strictEqual(png.status, 200);
    assert(png.headers["content-type"].includes("image/png"));
    const svg = await req("GET", "/img/orbis-logo-animated.svg");
    assert.strictEqual(svg.status, 200);
    assert(svg.headers["content-type"].includes("image/svg+xml"));

    // 2. Needs admin setup initially (zero demo data)
    let boot = await req("GET", "/api/bootstrap");
    assert.strictEqual(boot.json.needsAdminSetup, true);
    assert.strictEqual(boot.json.user, null);

    // 3. One-time Admin setup + second setup rejected
    const setup = await req("POST", "/api/setup/admin", {
      name: "Test Admin",
      email: "admin@orbis.local",
      password: "StrongAdminPassword123!",
    });
    assert.strictEqual(setup.status, 201);
    const adminCookie = cookieFrom(setup);
    assert(adminCookie.startsWith("orbis_sid="));

    const setupAgain = await req("POST", "/api/setup/admin", {
      name: "Second",
      email: "second@orbis.local",
      password: "StrongPassword123!",
    });
    assert.strictEqual(setupAgain.status, 403);

    // 4. Visitor submits inquiry (no account) & gets access key
    const inq = await req("POST", "/api/threads", {
      type: "inquiry",
      name: "Grace Farmer",
      email: "grace@example.com",
      venture: "AGROSPHERE",
      subject: "Question about soil access",
      message: "Hello ORBIS team, how do cooperatives connect?",
    });
    assert.strictEqual(inq.status, 201);
    assert(inq.json.accessKey);
    const inqId = inq.json.thread.id;
    const inqKey = inq.json.accessKey;

    // 5. Partner registers & opens a partner thread
    const reg = await req("POST", "/api/auth/register", {
      name: "Samuel Partner",
      email: "samuel@coop.example",
      role: "partner",
      organization: "Northern Coop",
      password: "PartnerPassword123!",
    });
    assert.strictEqual(reg.status, 201);
    const partnerCookie = cookieFrom(reg);

    const pThr = await req("POST", "/api/threads", {
      type: "partner",
      venture: "AGROTRADE",
      subject: "Partnership proposal",
      message: "We want to collaborate on market access.",
    }, partnerCookie);
    assert.strictEqual(pThr.status, 201);

    // 6. Unauthorized visitor cannot read inquiry without key
    const deny = await req("GET", `/api/threads/${inqId}`);
    assert.strictEqual(deny.status, 403);

    // 7. Admin views all threads & accounts, replies to inquiry
    const list = await req("GET", "/api/threads", null, adminCookie);
    assert.strictEqual(list.status, 200);
    assert.strictEqual(list.json.threads.length, 2);
    assert.strictEqual(list.json.stats.accounts, 1);

    const reply = await req("POST", `/api/threads/${inqId}/messages`, {
      body: "Hi Grace, cooperatives can connect right here inside the portal.",
    }, adminCookie);
    assert.strictEqual(reply.status, 201);

    // 8. Visitor reads Admin reply and replies back using private key
    const vView = await req("GET", `/api/threads/${inqId}?key=${inqKey}`);
    assert.strictEqual(vView.status, 200);
    assert.strictEqual(vView.json.messages.length, 2);

    const vReply = await req("POST", `/api/threads/${inqId}/messages`, {
      key: inqKey,
      body: "Thank you, that helps!",
    });
    assert.strictEqual(vReply.status, 201);
    assert.strictEqual(vReply.json.thread.status, "open");

    // 9. Admin marks thread closed & lists registered accounts
    const close = await req("POST", `/api/threads/${inqId}/status`, { status: "closed" }, adminCookie);
    assert.strictEqual(close.status, 200);
    assert.strictEqual(close.json.thread.status, "closed");

    const accts = await req("GET", "/api/admin/users", null, adminCookie);
    assert.strictEqual(accts.status, 200);
    assert.strictEqual(accts.json.users.length, 1);

    console.log("ALL 9 SMOKE TESTS PASSED");
  } finally {
    child.kill("SIGTERM");
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
})().catch((err) => {
  console.error("SMOKE TEST FAILED:", err);
  process.exit(1);
});
