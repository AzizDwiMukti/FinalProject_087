// src/routes/portal.js
const express = require("express");
const crypto = require("crypto");
const { db } = require("../db");

const router = express.Router();

// ====== Session sederhana (in-memory) ======
const sessions = new Map();

function newSession(user) {
  const sid = crypto.randomBytes(24).toString("hex");
  sessions.set(sid, {
    userId: user.id,
    email: user.email,
    name: user.name,
    createdAt: Date.now(),
  });
  return sid;
}

function getCookie(req, name) {
  const cookie = req.headers.cookie || "";
  const parts = cookie.split(";").map((s) => s.trim());
  for (const p of parts) {
    const [k, ...v] = p.split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}

function portalAuth(req, res, next) {
  const sid = getCookie(req, "portal_sid");
  if (!sid || !sessions.has(sid)) return res.redirect("/portal/login");
  req.portalUser = sessions.get(sid);
  req.portalSid = sid;
  next();
}

function esc(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function monthKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`; // YYYY-MM
}

function baseUrl(req) {
  const host = req.headers.host || "localhost:3000";
  return `http://${host}`;
}

// ====== UI Helpers ======
function statusBadge(status) {
  if (status === "active") return `<span class="badge ok">● active</span>`;
  if (status === "revoked") return `<span class="badge danger">● revoked</span>`;
  return `<span class="badge">● ${esc(status)}</span>`;
}

function generateKey(prefix = "sandbox") {
  const rand = crypto.randomBytes(24).toString("hex");
  return `cd_${prefix}_${rand}`;
}

function sidebarHtml(active, user) {
  const email = user?.email ? esc(user.email) : "—";
  const name = user?.name ? esc(user.name) : "Developer";

  return `
    <div class="sideBrand">
      <div class="logo">🚗</div>
      <div class="meta">
        <div class="app">CarData</div>
        <div class="page">Developer Portal</div>
      </div>
    </div>

    <div class="sideSectionTitle">Workspace</div>
    <div style="padding: 0 10px 6px;">
      <div style="font-weight:900; margin-bottom:2px;">${name}</div>
      <div class="muted" style="font-size:12px;">${email}</div>
    </div>

    <div class="sideSectionTitle">Menu</div>
    <a class="navItem ${active === "dashboard" ? "active" : ""}" href="/portal/dashboard">
      <span class="navIcon">🏠</span> Dashboard
    </a>
    <a class="navItem ${active === "playground" ? "active" : ""}" href="/portal/playground">
      <span class="navIcon">⚡</span> Playground
    </a>
    <a class="navItem ${active === "usage" ? "active" : ""}" href="/portal/usage">
      <span class="navIcon">📈</span> Usage / Analytics
    </a>
    <a class="navItem" href="/docs">
      <span class="navIcon">📚</span> Swagger Docs
    </a>

    <div class="sideSectionTitle">Account</div>
    <a class="navItem" href="/portal/logout">
      <span class="navIcon">🚪</span> Logout
    </a>

    <div class="sideFooter">
      <div style="font-weight:900; margin-bottom:6px;">Tips</div>
      <div class="muted">
        Isi usage: buka <b>Playground</b> lalu klik <b>Send</b> beberapa kali.
      </div>
    </div>
  `;
}

// ====== UI Shell ======
function htmlPage(title, body, opts = {}) {
  const { active = "", user = null } = opts; // dashboard|playground|usage|auth|landing
  const showAppShell = active !== "auth" && active !== "landing";

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(title)} • CarData</title>
  <style>
    :root{
      --bg:#0b0f17;
      --text:rgba(255,255,255,0.94);
      --muted:rgba(255,255,255,0.68);
      --line:rgba(255,255,255,0.12);
      --panel1:rgba(255,255,255,0.10);
      --panel2:rgba(255,255,255,0.05);
      --shadow:0 22px 75px rgba(0,0,0,0.35);
      --radius:22px;
      --brand:#7c3aed;
      --brand2:#22c55e;
      --danger:#ef4444;
    }
    *{ box-sizing:border-box; }
    body{
      margin:0;
      font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Arial;
      color:var(--text);
      background:
        radial-gradient(1200px 650px at 12% 0%, rgba(124,58,237,0.26), transparent 55%),
        radial-gradient(900px 520px at 88% 10%, rgba(34,197,94,0.18), transparent 50%),
        radial-gradient(900px 520px at 50% 110%, rgba(59,130,246,0.12), transparent 55%),
        var(--bg);
      min-height:100vh;
    }
    a{ color: rgba(255,255,255,0.92); text-decoration:none; }
    a:hover{ text-decoration:underline; }

    /* ====== Common UI ====== */
    .card{
      border:1px solid var(--line);
      background: linear-gradient(180deg, var(--panel1), var(--panel2));
      border-radius: var(--radius);
      box-shadow: var(--shadow);
      backdrop-filter: blur(10px);
      padding: 18px;
    }
    .muted{ color: var(--muted); font-size:14px; line-height:1.6; }
    .hr{ height:1px; background: rgba(255,255,255,0.10); margin:14px 0; }

    .btn{
      border:1px solid rgba(255,255,255,0.16);
      background: rgba(255,255,255,0.07);
      color: rgba(255,255,255,0.94);
      padding:10px 14px;
      border-radius: 14px;
      cursor:pointer;
      font-weight: 850;
      font-size: 13px;
      display:inline-flex; gap:8px; align-items:center;
      transition: background .15s ease, transform .05s ease;
    }
    .btn:hover{ background: rgba(255,255,255,0.11); }
    .btn:active{ transform: translateY(1px); }
    .btn.primary{
      background: linear-gradient(135deg, rgba(124,58,237,0.98), rgba(34,197,94,0.78));
      border-color: rgba(255,255,255,0.18);
    }
    .btn.danger{
      background: rgba(239,68,68,0.16);
      border-color: rgba(239,68,68,0.30);
    }

    input, select, textarea{
      width:100%;
      padding: 12px 13px;
      border-radius: 14px;
      border:1px solid rgba(255,255,255,0.16);
      background: rgba(10,14,25,0.55);
      color: rgba(255,255,255,0.94);
      outline:none;
    }
    input:focus, select:focus, textarea:focus{
      border-color: rgba(124,58,237,0.55);
      box-shadow: 0 0 0 5px rgba(124,58,237,0.16);
    }
    label{ color: rgba(255,255,255,0.74); font-size:12px; }

    code{
      background: rgba(255,255,255,0.07);
      border:1px solid rgba(255,255,255,0.14);
      padding: 2px 8px;
      border-radius: 10px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 12px;
    }

    table{
      width:100%;
      border-collapse: collapse;
      border-radius: 16px;
      overflow:hidden;
      border:1px solid rgba(255,255,255,0.14);
      background: rgba(10,14,25,0.35);
    }
    th, td{
      padding: 12px 12px;
      border-bottom:1px solid rgba(255,255,255,0.08);
      text-align:left;
      font-size: 13px;
      color: rgba(255,255,255,0.92);
      vertical-align: top;
    }
    th{
      font-size:12px;
      letter-spacing:.45px;
      text-transform:uppercase;
      color: rgba(255,255,255,0.74);
      background: rgba(255,255,255,0.05);
    }
    tr:hover td{ background: rgba(255,255,255,0.03); }

    .badge{
      font-size:12px;
      padding:4px 10px;
      border-radius:999px;
      border:1px solid rgba(255,255,255,0.14);
      background: rgba(255,255,255,0.06);
      color: rgba(255,255,255,0.90);
      display:inline-flex;
      align-items:center;
      gap:6px;
      white-space:nowrap;
    }
    .badge.ok{ background: rgba(34,197,94,0.12); border-color: rgba(34,197,94,0.25); }
    .badge.danger{ background: rgba(239,68,68,0.15); border-color: rgba(239,68,68,0.30); }

    .pre{
      background:#070a12;
      border:1px solid rgba(255,255,255,0.12);
      border-radius:16px;
      padding: 14px;
      overflow:auto;
      max-height: 420px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 12px;
      white-space: pre-wrap;
      word-break: break-word;
      color:#eaeaea;
    }

    /* ====== Sidebar Layout ====== */
    .appShell{
      max-width: 1260px;
      margin: 18px auto;
      padding: 0 14px;
      display: grid;
      grid-template-columns: 290px 1fr;
      gap: 14px;
      align-items: start;
    }

    .sidebar{
      position: sticky;
      top: 14px;
      height: calc(100vh - 28px);
      border-radius: var(--radius);
      border: 1px solid var(--line);
      background: linear-gradient(180deg, rgba(255,255,255,0.10), rgba(255,255,255,0.04));
      box-shadow: var(--shadow);
      backdrop-filter: blur(12px);
      padding: 14px;
      overflow: auto;
    }

    .sideBrand{
      display:flex;
      align-items:center;
      gap:12px;
      padding: 10px;
      border-radius: 18px;
      background: rgba(255,255,255,0.05);
      border: 1px solid rgba(255,255,255,0.10);
    }
    .logo{
      width:42px; height:42px;
      border-radius: 16px;
      background:
        radial-gradient(circle at 30% 30%, rgba(255,255,255,0.35), rgba(255,255,255,0.05)),
        linear-gradient(135deg, rgba(124,58,237,0.95), rgba(34,197,94,0.75));
      border:1px solid rgba(255,255,255,0.16);
      display:grid; place-items:center;
      box-shadow: 0 12px 30px rgba(0,0,0,0.25);
    }
    .sideBrand .meta{ display:flex; flex-direction:column; gap:2px; }
    .sideBrand .meta .app{ font-size:12px; letter-spacing:.45px; text-transform:uppercase; color:rgba(255,255,255,0.72); }
    .sideBrand .meta .page{ font-size:16px; font-weight:950; letter-spacing:.2px; }

    .sideSectionTitle{
      margin: 14px 10px 8px;
      font-size: 12px;
      letter-spacing:.45px;
      text-transform: uppercase;
      color: rgba(255,255,255,0.62);
    }

    .navItem{
      display:flex;
      gap:10px;
      align-items:center;
      padding: 11px 12px;
      border-radius: 14px;
      border: 1px solid transparent;
      background: transparent;
      color: rgba(255,255,255,0.88);
      font-size: 14px;
      font-weight: 820;
      text-decoration: none;
    }
    .navItem:hover{
      background: rgba(255,255,255,0.06);
      border-color: rgba(255,255,255,0.10);
      text-decoration:none;
    }
    .navItem.active{
      background: rgba(124,58,237,0.22);
      border-color: rgba(124,58,237,0.40);
    }
    .navIcon{ width:22px; text-align:center; opacity: .95; }

    .sideFooter{
      margin-top: 14px;
      padding: 10px;
      border-radius: 18px;
      border:1px solid rgba(255,255,255,0.10);
      background: rgba(255,255,255,0.04);
    }

    .main{
      min-height: calc(100vh - 36px);
      padding-bottom: 16px;
    }

    .mainTop{
      display:flex;
      justify-content:space-between;
      align-items:center;
      gap: 12px;
      margin-bottom: 14px;
    }
    .mainTitle{
      font-size: 22px;
      font-weight: 980;
      margin:0;
      letter-spacing:.2px;
    }
    .row{ display:flex; gap:10px; flex-wrap:wrap; }
    .field{ display:flex; flex-direction:column; gap:7px; min-width: 220px; flex:1; }
    .grid{ display:grid; grid-template-columns: 1.35fr .95fr; gap:14px; }
    @media (max-width: 980px){ .grid{ grid-template-columns: 1fr; } }

    /* ====== Mobile Drawer ====== */
    .mobileTop{
      display:none;
      position: sticky;
      top: 0;
      z-index: 30;
      padding: 12px 14px;
      background: rgba(11,15,23,0.72);
      backdrop-filter: blur(10px);
      border-bottom: 1px solid rgba(255,255,255,0.10);
    }
    .mobileTopInner{
      max-width:1260px; margin:0 auto;
      display:flex; align-items:center; justify-content:space-between; gap:12px;
    }
    .hamburger{
      width:44px; height:44px; border-radius: 14px;
      border:1px solid rgba(255,255,255,0.14);
      background: rgba(255,255,255,0.06);
      color: rgba(255,255,255,0.92);
      cursor:pointer;
      font-size: 18px;
    }

    .overlay{
      display:none;
      position: fixed;
      inset: 0;
      background: rgba(0,0,0,0.55);
      z-index: 40;
    }
    .drawer{
      display:none;
      position: fixed;
      top: 10px;
      left: 10px;
      right: 10px;
      max-width: 520px;
      z-index: 50;
    }

    @media (max-width: 980px){
      .appShell{ grid-template-columns: 1fr; }
      .sidebar{ display:none; }
      .mobileTop{ display:block; }
      body.drawerOpen .overlay{ display:block; }
      body.drawerOpen .drawer{ display:block; }
      .drawer .sidebar{ display:block; height: auto; max-height: calc(100vh - 40px); }
    }

    .kpi{
      display:grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
    }
    @media (max-width: 720px){ .kpi{ grid-template-columns: 1fr; } }
    .kpi .box{
      padding: 14px;
      border-radius: 18px;
      border:1px solid rgba(255,255,255,0.12);
      background: rgba(255,255,255,0.05);
    }
    .kpi .num{ font-size: 30px; font-weight: 950; margin-top: 4px; }

    .barwrap{
      border:1px solid rgba(255,255,255,0.12);
      background: rgba(255,255,255,0.05);
      border-radius: 18px;
      padding: 12px;
      overflow:auto;
    }
    .barrow{ display:flex; align-items:center; gap:10px; margin: 10px 0; }
    .barlabel{
      width: 340px;
      font-size: 12px;
      color: rgba(255,255,255,0.80);
      overflow:hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .bar{
      flex:1; height: 12px; border-radius: 999px;
      background: rgba(255,255,255,0.07);
      border:1px solid rgba(255,255,255,0.12);
      overflow:hidden;
    }
    .bar > i{
      display:block; height:100%;
      border-radius: 999px;
      background: linear-gradient(90deg, rgba(124,58,237,0.95), rgba(34,197,94,0.80));
    }
    .barnum{ width: 90px; text-align:right; font-size:12px; color: rgba(255,255,255,0.86); }

    /* Landing/Auth containers */
    .containerSimple{
      max-width:1140px;
      margin: 26px auto;
      padding: 0 18px;
    }
    .heroTitle{ font-size: 36px; font-weight: 980; margin: 0 0 10px 0; line-height:1.08; }
    .heroSub{ font-size: 15px; color: var(--muted); line-height:1.65; }
    .list{ margin: 10px 0 0 0; padding-left: 18px; color: rgba(255,255,255,0.88); }
    .authWrap{ max-width: 560px; margin: 56px auto; }
    .footer{
      margin: 14px 0 0;
      color: rgba(255,255,255,0.55);
      font-size:12px;
      text-align:center;
    }
  </style>
</head>
<body>
  ${
    showAppShell
      ? `
  <div class="mobileTop">
    <div class="mobileTopInner">
      <button class="hamburger" type="button" onclick="openDrawer()">☰</button>
      <div style="display:flex; align-items:center; gap:10px;">
        <div style="font-weight:950;">CarData</div>
        <div style="opacity:.75;">•</div>
        <div style="opacity:.88;">${esc(title)}</div>
      </div>
      <a class="btn" href="/portal/logout">Logout</a>
    </div>
  </div>

  <div class="overlay" onclick="closeDrawer()"></div>
  <div class="drawer">
    <div class="sidebar">
      ${sidebarHtml(active, user)}
    </div>
  </div>

  <div class="appShell">
    <aside class="sidebar">
      ${sidebarHtml(active, user)}
    </aside>

    <main class="main">
      <div class="mainTop">
        <h1 class="mainTitle">${esc(title)}</h1>
        <div class="row">
          <a class="btn" href="/docs">📚 Docs</a>
          <a class="btn" href="/portal/logout">Logout</a>
        </div>
      </div>

      ${body}

      <div class="footer">Local Sandbox • CarData API</div>
    </main>
  </div>

  <script>
    function openDrawer(){ document.body.classList.add("drawerOpen"); }
    function closeDrawer(){ document.body.classList.remove("drawerOpen"); }
    window.addEventListener("keydown", (e) => {
      if(e.key === "Escape") closeDrawer();
    });
  </script>
  `
      : `
  <div class="containerSimple">
    ${body}
    <div class="footer">Local Sandbox • CarData API</div>
  </div>
  `
  }
</body>
</html>`;
}

// ====== Routes ======

// Landing page
router.get("/", (req, res) => {
  const sid = getCookie(req, "portal_sid");
  if (sid && sessions.has(sid)) return res.redirect("/portal/dashboard");

  const b = baseUrl(req);

  res.type("html").send(
    htmlPage(
      "Welcome",
      `
      <div class="grid">
        <div class="card">
          <div class="heroTitle">CarData Developer Portal</div>
          <div class="heroSub">
            Portal sandbox lokal untuk generate API key, mencoba endpoint, dan melihat usage/analytics seperti platform API beneran.
          </div>

          <div class="hr"></div>

          <div class="muted"><b>Quick start</b></div>
          <ol class="list">
            <li>Sign up / Login</li>
            <li>Generate API key di Dashboard</li>
            <li>Test endpoint di Playground</li>
            <li>Lihat Usage naik di halaman Usage</li>
          </ol>

          <div class="hr"></div>

          <div class="muted"><b>Quick test (curl)</b></div>
          <div class="pre" style="max-height:none;">curl -H "Authorization: Bearer &lt;API_KEY&gt;" ${esc(b)}/v1/cars</div>
        </div>

        <div class="card">
          <h2>Get Started</h2>
          <div class="muted">Pilih salah satu untuk lanjut.</div>

          <div class="hr"></div>

          <div class="row">
            <a class="btn primary" href="/portal/login">🔑 Login</a>
            <a class="btn" href="/portal/register">✨ Sign up</a>
            <a class="btn" href="/docs">📚 Docs</a>
          </div>

          <div class="hr"></div>

          <h3>Features</h3>
          <ul class="list">
            <li>API key management (generate / revoke)</li>
            <li>Rate limit (RPM) + monthly quota</li>
            <li>Usage / analytics</li>
            <li>API Playground (tanpa Postman)</li>
          </ul>
        </div>
      </div>
      `,
      { active: "landing" }
    )
  );
});

// Login
router.get("/login", (req, res) => {
  res.type("html").send(
    htmlPage(
      "Login",
      `
      <div class="authWrap">
        <div class="card">
          <h2>Login</h2>
          <div class="muted">Masuk untuk mengelola API key dan melihat analytics.</div>

          <div class="hr"></div>

          <form method="POST" action="/portal/login">
            <div class="field">
              <label>Email</label>
              <input name="email" type="email" required placeholder="demo@local" />
            </div>

            <div style="height:10px;"></div>

            <div class="field">
              <label>Nama (untuk tampilan)</label>
              <input name="name" type="text" required placeholder="Demo User" />
            </div>

            <div style="height:14px;"></div>

            <button class="btn primary" type="submit">Login</button>
            <a class="btn" href="/portal/register" style="margin-left:8px;">Sign up</a>
            <a class="btn" href="/portal" style="margin-left:8px;">Back</a>
          </form>

          <div class="hr"></div>
          <div class="muted">Belum punya akun? Klik <b>Sign up</b>.</div>
        </div>
      </div>
      `,
      { active: "auth" }
    )
  );
});

router.post("/login", express.urlencoded({ extended: true }), (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const name = String(req.body.name || "").trim();
  if (!email || !name) return res.status(400).send("Email & name required");

  // Login hanya untuk user yang SUDAH ada
  db.get(`SELECT * FROM users WHERE email = ?`, [email], (err, user) => {
    if (err) return res.status(500).send(err.message);

    if (!user) {
      return res.status(400).type("html").send(
        htmlPage(
          "Login",
          `
          <div class="authWrap">
            <div class="card">
              <h2>Akun belum terdaftar</h2>
              <div class="muted">Email <code>${esc(email)}</code> belum ada. Silakan Sign up dulu.</div>
              <div class="hr"></div>
              <a class="btn primary" href="/portal/register">✨ Sign up</a>
              <a class="btn" href="/portal/login" style="margin-left:8px;">Back</a>
            </div>
          </div>
          `,
          { active: "auth" }
        )
      );
    }

    db.run(`UPDATE users SET name = ? WHERE id = ?`, [name, user.id]);
    const sid = newSession(user);
    res.setHeader("Set-Cookie", `portal_sid=${encodeURIComponent(sid)}; Path=/; HttpOnly; SameSite=Lax`);
    res.redirect("/portal/dashboard");
  });
});

// Register
router.get("/register", (req, res) => {
  res.type("html").send(
    htmlPage(
      "Sign up",
      `
      <div class="authWrap">
        <div class="card">
          <h2>Sign up</h2>
          <div class="muted">Buat akun baru untuk sandbox lokal.</div>

          <div class="hr"></div>

          <form method="POST" action="/portal/register">
            <div class="field">
              <label>Email</label>
              <input name="email" type="email" required placeholder="you@local" />
            </div>

            <div style="height:10px;"></div>

            <div class="field">
              <label>Nama</label>
              <input name="name" type="text" required placeholder="Your Name" />
            </div>

            <div style="height:14px;"></div>

            <button class="btn primary" type="submit">Create account</button>
            <a class="btn" href="/portal/login" style="margin-left:8px;">Already have account?</a>
            <a class="btn" href="/portal" style="margin-left:8px;">Back</a>
          </form>
        </div>
      </div>
      `,
      { active: "auth" }
    )
  );
});

router.post("/register", express.urlencoded({ extended: true }), (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const name = String(req.body.name || "").trim();
  if (!email || !name) return res.status(400).send("Email & name required");

  db.get(`SELECT * FROM users WHERE email = ?`, [email], (e0, existing) => {
    if (e0) return res.status(500).send(e0.message);
    if (existing) {
      return res.status(400).type("html").send(
        htmlPage(
          "Sign up",
          `
          <div class="authWrap">
            <div class="card">
              <h2>Email sudah terdaftar</h2>
              <div class="muted">Email <code>${esc(email)}</code> sudah ada. Silakan login.</div>
              <div class="hr"></div>
              <a class="btn primary" href="/portal/login">🔑 Go to Login</a>
              <a class="btn" href="/portal/register" style="margin-left:8px;">Back</a>
            </div>
          </div>
          `,
          { active: "auth" }
        )
      );
    }

    db.run(`INSERT INTO users (email, name) VALUES (?, ?)`, [email, name], (err) => {
      if (err) return res.status(500).send(err.message);

      db.get(`SELECT * FROM users WHERE email = ?`, [email], (e2, user) => {
        if (e2) return res.status(500).send(e2.message);
        if (!user) return res.status(500).send("User not found");

        const sid = newSession(user);
        res.setHeader("Set-Cookie", `portal_sid=${encodeURIComponent(sid)}; Path=/; HttpOnly; SameSite=Lax`);
        res.redirect("/portal/dashboard");
      });
    });
  });
});

// Logout
router.get("/logout", portalAuth, (req, res) => {
  sessions.delete(req.portalSid);
  res.setHeader("Set-Cookie", `portal_sid=; Path=/; HttpOnly; Max-Age=0; SameSite=Lax`);
  res.redirect("/portal/login");
});

// Dashboard
router.get("/dashboard", portalAuth, (req, res) => {
  const userId = req.portalUser.userId;

  db.all(`SELECT * FROM plans ORDER BY id ASC`, [], (ePlans, plans) => {
    if (ePlans) return res.status(500).send(ePlans.message);

    db.all(
      `
      SELECT k.id, k.label, k.env, k.status, k.plan_id, k.created_at,
             p.name as plan_name, p.monthly_quota, p.rpm_limit,
             k.key as api_key
      FROM api_keys k
      JOIN plans p ON p.id = k.plan_id
      WHERE k.user_id = ?
      ORDER BY k.id DESC
      `,
      [userId],
      (eKeys, keys) => {
        if (eKeys) return res.status(500).send(eKeys.message);

        const planOptions = plans
          .map(
            (p) =>
              `<option value="${p.id}">${esc(p.name)} (quota ${p.monthly_quota}/bln, ${p.rpm_limit} rpm)</option>`
          )
          .join("");

        const rows = keys
          .map((k) => {
            const revokeBtn =
              k.status === "active"
                ? `<form method="POST" action="/portal/keys/${k.id}/revoke" style="margin:0;">
                     <button class="btn danger" type="submit">Revoke</button>
                   </form>`
                : `<span class="muted">—</span>`;

            return `
              <tr>
                <td>${k.id}</td>
                <td>${esc(k.label || "-")}</td>
                <td><code>${esc(k.env)}</code></td>
                <td>${esc(k.plan_name)}</td>
                <td>${statusBadge(k.status)}</td>
                <td>
                  <div style="display:flex; gap:8px; align-items:center;">
                    <code style="word-break:break-all;">${esc(k.api_key)}</code>
                    <button class="btn" type="button" onclick="copyText('${esc(k.api_key)}')">Copy</button>
                  </div>
                </td>
                <td>${revokeBtn}</td>
              </tr>
            `;
          })
          .join("");

        const body = `
          <div class="grid">
            <div class="card">
              <h2>Generate API Key</h2>
              <div class="muted">Buat API key baru untuk akses endpoint <code>/v1/*</code>.</div>
              <div class="hr"></div>

              <form method="POST" action="/portal/keys">
                <div class="row">
                  <div class="field">
                    <label>Label</label>
                    <input name="label" placeholder="My App Key" required />
                  </div>
                  <div class="field">
                    <label>Plan</label>
                    <select name="plan_id">${planOptions}</select>
                  </div>
                  <div style="display:flex; align-items:flex-end;">
                    <button class="btn primary" type="submit">Generate</button>
                  </div>
                </div>
              </form>

              <div class="hr"></div>
              <div class="muted">Gunakan header: <code>Authorization: Bearer &lt;API_KEY&gt;</code></div>
            </div>

            <div class="card">
              <h2>Quick Actions</h2>
              <div class="muted">Testing + monitoring cepat.</div>
              <div class="hr"></div>

              <div class="row">
                <a class="btn primary" href="/portal/playground">⚡ Open Playground</a>
                <a class="btn" href="/portal/usage">📈 View Usage</a>
                <a class="btn" href="/docs">📚 Swagger Docs</a>
              </div>

              <div class="hr"></div>
              <div class="muted">Login sebagai: <code>${esc(req.portalUser.email)}</code></div>
            </div>
          </div>

          <div class="card" style="margin-top:14px;">
            <h2>API Keys</h2>
            <div class="muted">Revoke = akses endpoint <code>/v1/*</code> akan ditolak.</div>
            <div class="hr"></div>
            <table>
              <thead>
                <tr>
                  <th>ID</th><th>Label</th><th>Env</th><th>Plan</th><th>Status</th><th>API Key</th><th>Action</th>
                </tr>
              </thead>
              <tbody>
                ${rows || `<tr><td colspan="7" class="muted">Belum ada API key.</td></tr>`}
              </tbody>
            </table>
          </div>

          <script>
            function copyText(text){
              navigator.clipboard.writeText(text).then(() => {
                alert("Copied ✅");
              }).catch(() => {
                const ta = document.createElement("textarea");
                ta.value = text;
                document.body.appendChild(ta);
                ta.select();
                document.execCommand("copy");
                ta.remove();
                alert("Copied ✅");
              });
            }
          </script>
        `;

        res
          .type("html")
          .send(htmlPage("Dashboard", body, { active: "dashboard", user: req.portalUser }));
      }
    );
  });
});

// Create key
router.post("/keys", portalAuth, express.urlencoded({ extended: true }), (req, res) => {
  const userId = req.portalUser.userId;
  const label = String(req.body.label || "Generated Key").trim();
  const planId = Number(req.body.plan_id || 1);
  const env = "sandbox";
  const key = generateKey(env);

  db.run(
    `INSERT INTO api_keys (user_id, key, label, env, status, plan_id) VALUES (?, ?, ?, ?, 'active', ?)`,
    [userId, key, label, env, planId],
    (err) => {
      if (err) return res.status(500).send(err.message);
      res.redirect("/portal/dashboard");
    }
  );
});

router.post("/keys/:id/revoke", portalAuth, (req, res) => {
  const userId = req.portalUser.userId;
  const id = Number(req.params.id);

  db.run(`UPDATE api_keys SET status='revoked' WHERE id = ? AND user_id = ?`, [id, userId], (err) => {
    if (err) return res.status(500).send(err.message);
    res.redirect("/portal/dashboard");
  });
});

// Playground
router.get("/playground", portalAuth, (req, res) => {
  const userId = req.portalUser.userId;
  const b = baseUrl(req);

  db.all(
    `SELECT id, label, key as api_key FROM api_keys WHERE user_id = ? AND status='active' ORDER BY id DESC`,
    [userId],
    (err, keys) => {
      if (err) return res.status(500).send(err.message);

      const keyOptions =
        keys.length === 0
          ? `<option value="">(Tidak ada API key aktif)</option>`
          : keys
              .map(
                (k) =>
                  `<option value="${esc(k.api_key)}">#${k.id} • ${esc(k.label || "Key")} • ${esc(
                    k.api_key
                  ).slice(0, 18)}…</option>`
              )
              .join("");

      const body = `
        <div class="card">
          <h2>API Playground</h2>
          <div class="muted">Coba request ke API tanpa Postman. Usage akan tercatat otomatis.</div>
        </div>

        <div class="card" style="margin-top:14px;">
          <h2>Try Request</h2>
          <div class="hr"></div>

          <div class="row">
            <div class="field" style="min-width:160px;">
              <label>Method</label>
              <select id="method">
                <option>GET</option>
                <option>POST</option>
                <option>DELETE</option>
              </select>
            </div>

            <div class="field">
              <label>Endpoint</label>
              <select id="endpoint">
                <option value="/v1/cars">/v1/cars</option>
                <option value="/v1/brands">/v1/brands</option>
                <option value="/v1/key">/v1/key</option>
              </select>
              <div class="muted">Base: <code>${esc(b)}</code></div>
            </div>

            <div class="field">
              <label>Query Params (optional)</label>
              <input id="query" placeholder="contoh: brand=Honda&q=Civic&page=1&limit=5" />
            </div>

            <div class="field" style="min-width:280px;">
              <label>API Key (active)</label>
              <select id="apiKey">${keyOptions}</select>
            </div>

            <div style="display:flex; align-items:flex-end;">
              <button class="btn primary" id="sendBtn">Send</button>
            </div>
          </div>

          <div style="height:12px;"></div>
          <div class="field">
            <label>Body JSON (hanya untuk POST, optional)</label>
            <textarea id="body" rows="6" placeholder='{"example":"value"}'></textarea>
          </div>

          <div class="hr"></div>

          <div class="muted">Request URL</div>
          <div class="pre" id="reqUrl">${esc(b)}/v1/cars</div>

          <div class="hr"></div>

          <h2>Response</h2>
          <div class="muted">Status: <span id="status">-</span> • Time: <span id="time">-</span> ms</div>
          <pre class="pre" id="resp">—</pre>
        </div>

        <script>
          const base = ${JSON.stringify(b)};
          const methodEl = document.getElementById("method");
          const endpointEl = document.getElementById("endpoint");
          const queryEl = document.getElementById("query");
          const apiKeyEl = document.getElementById("apiKey");
          const bodyEl = document.getElementById("body");
          const reqUrlEl = document.getElementById("reqUrl");
          const respEl = document.getElementById("resp");
          const statusEl = document.getElementById("status");
          const timeEl = document.getElementById("time");
          const sendBtn = document.getElementById("sendBtn");

          function buildUrl(){
            const ep = endpointEl.value;
            const q = queryEl.value.trim();
            const full = base + ep + (q ? ("?" + q) : "");
            reqUrlEl.textContent = full;
            return full;
          }

          endpointEl.addEventListener("change", buildUrl);
          queryEl.addEventListener("input", buildUrl);
          buildUrl();

          sendBtn.addEventListener("click", async () => {
            const url = buildUrl();
            const method = methodEl.value;
            const apiKey = apiKeyEl.value;

            if(!apiKey){
              alert("Pilih API key aktif dulu.");
              return;
            }

            let headers = { "Authorization": "Bearer " + apiKey };
            let body = undefined;

            if(method === "POST"){
              headers["Content-Type"] = "application/json";
              const raw = bodyEl.value.trim();
              if(raw){
                try { body = JSON.stringify(JSON.parse(raw)); }
                catch(e){
                  alert("Body JSON tidak valid.");
                  return;
                }
              } else {
                body = "{}";
              }
            }

            respEl.textContent = "Loading...";
            statusEl.textContent = "-";
            timeEl.textContent = "-";

            const t0 = performance.now();
            try{
              const r = await fetch(url, { method, headers, body });
              const t1 = performance.now();
              timeEl.textContent = Math.round(t1 - t0);
              statusEl.textContent = r.status + " " + r.statusText;

              const ct = r.headers.get("content-type") || "";
              if(ct.includes("application/json")){
                const j = await r.json();
                respEl.textContent = JSON.stringify(j, null, 2);
              } else {
                const txt = await r.text();
                respEl.textContent = txt;
              }
            }catch(err){
              const t1 = performance.now();
              timeEl.textContent = Math.round(t1 - t0);
              respEl.textContent = String(err);
            }
          });
        </script>
      `;

      res
        .type("html")
        .send(htmlPage("Playground", body, { active: "playground", user: req.portalUser }));
    }
  );
});

// Usage / Analytics
router.get("/usage", portalAuth, (req, res) => {
  const userId = req.portalUser.userId;
  const m = monthKey();

  db.get(
    `
    SELECT COALESCE(SUM(um.count), 0) as total_used
    FROM usage_monthly um
    JOIN api_keys k ON k.id = um.api_key_id
    WHERE k.user_id = ? AND um.month = ?
    `,
    [userId, m],
    (eTotal, totalRow) => {
      if (eTotal) return res.status(500).send(eTotal.message);

      db.get(
        `
        SELECT COALESCE(MAX(p.monthly_quota), 0) as quota
        FROM api_keys k
        JOIN plans p ON p.id = k.plan_id
        WHERE k.user_id = ? AND k.status='active'
        `,
        [userId],
        (eQ, qRow) => {
          if (eQ) return res.status(500).send(eQ.message);

          const totalUsed = Number(totalRow?.total_used || 0);
          const quota = Number(qRow?.quota || 0);
          const remaining = Math.max(0, quota - totalUsed);

          db.all(
            `
            SELECT k.id, k.label, k.status,
                   COALESCE(um.count, 0) as used
            FROM api_keys k
            LEFT JOIN usage_monthly um ON um.api_key_id = k.id AND um.month = ?
            WHERE k.user_id = ?
            ORDER BY used DESC, k.id DESC
            `,
            [m, userId],
            (eBars, rows) => {
              if (eBars) return res.status(500).send(eBars.message);

              const max = Math.max(1, ...rows.map((r) => Number(r.used || 0)));
              const bars = rows
                .map((r) => {
                  const w = Math.round((Number(r.used || 0) / max) * 100);
                  return `
                    <div class="barrow">
                      <div class="barlabel">#${r.id} • ${esc(r.label || "Key")} • ${statusBadge(r.status)}</div>
                      <div class="bar"><i style="width:${w}%;"></i></div>
                      <div class="barnum">${r.used}</div>
                    </div>
                  `;
                })
                .join("");

              const body = `
                <div class="card">
                  <h2>Usage / Analytics</h2>
                  <div class="muted">
                    Ringkasan pemakaian request (bulan berjalan). Untuk isi grafik: lakukan request ke <code>/v1/*</code> lewat Postman atau Playground.
                  </div>
                </div>

                <div class="card" style="margin-top:14px;">
                  <h2>Ringkasan Bulan Ini</h2>
                  <div class="muted">Periode: <code>${esc(m)}</code></div>
                  <div class="hr"></div>

                  <div class="kpi">
                    <div class="box">
                      <div class="muted">Total Used</div>
                      <div class="num">${totalUsed}</div>
                    </div>
                    <div class="box">
                      <div class="muted">Total Quota (max plan aktif)</div>
                      <div class="num">${quota}</div>
                    </div>
                    <div class="box">
                      <div class="muted">Remaining</div>
                      <div class="num">${remaining}</div>
                    </div>
                  </div>
                </div>

                <div class="card" style="margin-top:14px;">
                  <h2>Grafik Pemakaian per API Key</h2>
                  <div class="muted">Bar chart jumlah request bulan ini per key.</div>
                  <div class="hr"></div>

                  <div class="barwrap">
                    ${bars || `<div class="muted">Belum ada data usage.</div>`}
                  </div>

                  <div class="hr"></div>
                  <div class="muted">
                    Tips: buka <a href="/portal/playground">Playground</a> lalu klik <b>Send</b> beberapa kali untuk mengisi data.
                  </div>
                </div>
              `;

              res
                .type("html")
                .send(htmlPage("Usage", body, { active: "usage", user: req.portalUser }));
            }
          );
        }
      );
    }
  );
});

module.exports = router;
