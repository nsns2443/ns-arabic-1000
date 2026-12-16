// ============================================================================
// @NS — 1,000 Arabic Words for Kids (Cloudflare Worker v2.0)
// Handles: /api/*, /admin, D1 Auto-Migration, Duplicate TrxID Check,
//          Gift Codes, Cloud Progress Sync, Google Sheet Backup & Static Assets
// ============================================================================

const CODE_ALPH = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const DEFAULT_MASTER_CODES = [
  { code: "NS-VIP-1000", label: "Master VIP" },
  { code: "NS-FREE-2026", label: "Promo 2026" },
  { code: "USTAD-NS-10", label: "Ustad Batch 10" },
  { code: "USTAD-NS-20", label: "Ustad Batch 20" },
];

let schemaReady = false;

function jsonRes(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

function codeChecksum(part) {
  let h = 5381;
  const s = "NS10BDT::" + part;
  for (let i = 0; i < s.length; i++) {
    h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  }
  let out = "";
  for (let i = 0; i < 4; i++) {
    out += CODE_ALPH[h % CODE_ALPH.length];
    h = Math.floor(h / CODE_ALPH.length) ^ (((i + 7) * 2654435761) >>> 0);
    h = h >>> 0;
  }
  return out;
}

function generateUnlockCode(trx, phone) {
  let h = 2166136261;
  const seed = (trx + "|" + phone).toUpperCase();
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  let p1 = "";
  for (let i = 0; i < 4; i++) {
    p1 += CODE_ALPH[h % CODE_ALPH.length];
    h = Math.imul(h ^ (h >>> 13), 1597334677) >>> 0;
  }
  return `NS-${p1}-${codeChecksum(p1)}`;
}

function isValidLegacyChecksum(rawCode) {
  const c = (rawCode || "").trim().toUpperCase();
  const m = c.match(/^NS-([2-9A-HJ-NP-Z]{4})-([2-9A-HJ-NP-Z]{4})$/);
  if (!m) return false;
  return codeChecksum(m[1]) === m[2];
}

function validateTrx(method, phone, trx) {
  const cleanMethod = "bkash";
  const cleanPhone = String(phone || "").replace(/[\s\-+]/g, "").replace(/^88/, "");
  if (!/^01[3-9]\d{8}$/.test(cleanPhone)) {
    return { ok: false, msg: "সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।" };
  }
  const cleanTrx = String(trx || "").trim().toUpperCase().replace(/\s+/g, "");
  const minLen = 8;
  if (cleanTrx.length < minLen || cleanTrx.length > 14 || !/^[A-Z0-9]+$/.test(cleanTrx)) {
    return {
      ok: false,
      msg: "সঠিক bKash Transaction ID দিন (সাধারণত ১০ অক্ষরের হয়)।"
    };
  }
  const hasLetter = /[A-Z]/.test(cleanTrx);
  const hasDigit = /[0-9]/.test(cleanTrx);
  const uniqueChars = new Set(cleanTrx.split("")).size;
  const banned = ["12345678", "123456789", "1234567890", "ABCDEFGH", "TEST1234", "FAKE1234", "00000000", "11111111"];
  if (!hasLetter || !hasDigit || uniqueChars < 4 || banned.some(b => cleanTrx.includes(b))) {
    return { ok: false, msg: "অনুগ্রহ করে bKash SMS-এ পাওয়া আসল Transaction ID (অক্ষর ও সংখ্যা মিলিয়ে) দিন।" };
  }
  return { ok: true, method: cleanMethod, phone: cleanPhone, trx: cleanTrx };
}

async function ensureSchema(db) {
  if (!db || schemaReady) return;
  const now = new Date().toISOString();
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      method TEXT NOT NULL,
      phone TEXT NOT NULL,
      trx TEXT NOT NULL UNIQUE,
      amount INTEGER NOT NULL DEFAULT 30,
      code TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'approved',
      ip TEXT DEFAULT '',
      country TEXT DEFAULT '',
      note TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS gift_codes (
      code TEXT PRIMARY KEY,
      label TEXT DEFAULT '',
      max_uses INTEGER NOT NULL DEFAULT 100,
      used_count INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      expires_at TEXT DEFAULT '',
      created_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS user_progress (
      code TEXT PRIMARY KEY,
      learned_json TEXT NOT NULL DEFAULT '{}',
      stars INTEGER NOT NULL DEFAULT 0,
      quiz_history_json TEXT NOT NULL DEFAULT '[]',
      learned_count INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`),
    ...DEFAULT_MASTER_CODES.map(c =>
      db.prepare(`INSERT OR IGNORE INTO gift_codes (code, label, max_uses, used_count, active, created_at) VALUES (?, ?, 9999, 0, 1, ?)`)
        .bind(c.code, c.label, now)
    ),
  ]);
  schemaReady = true;
}

async function getSettings(env) {
  const settings = {
    payNumber: env.PAY_NUMBER || "01312816484",
    payAmount: Number(env.PAY_AMOUNT || 30),
    verifyMode: env.VERIFY_MODE === "manual" ? "manual" : "instant",
    sheetWebhookUrl: env.SHEET_WEBHOOK_URL || "",
  };
  if (!env.DB) return settings;
  try {
    await ensureSchema(env.DB);
    const { results } = await env.DB.prepare("SELECT key, value FROM app_settings").all();
    for (const row of results || []) {
      if (row.key === "pay_number" && row.value) settings.payNumber = row.value;
      if (row.key === "pay_amount" && Number(row.value) > 0) settings.payAmount = Number(row.value);
      if (row.key === "verify_mode" && (row.value === "manual" || row.value === "instant")) settings.verifyMode = row.value;
      if (row.key === "sheet_webhook_url") settings.sheetWebhookUrl = row.value;
    }
  } catch (e) {}
  return settings;
}

async function forwardToGoogleSheet(url, payload) {
  if (!url) return;
  try {
    await fetch(url, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
    });
  } catch (e) {}
}

// HMAC-SHA256 Session Signing for Admin Panel
async function signToken(payloadStr, secret) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payloadStr));
  const hex = [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, "0")).join("");
  return `${btoa(payloadStr)}.${hex}`;
}

async function verifyAdminSession(request, env) {
  const cookie = request.headers.get("Cookie") || "";
  const m = cookie.match(/(?:^|;\s*)ns_admin_sess=([^;]+)/);
  if (!m) return false;
  const token = decodeURIComponent(m[1]);
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  try {
    const payloadStr = atob(parts[0]);
    const secret = (env.ADMIN_PASSWORD || "ns2026") + "::NS_HMAC_V2";
    const expected = await signToken(payloadStr, secret);
    if (expected !== token) return false;
    const data = JSON.parse(payloadStr);
    return data && data.exp && Date.now() < data.exp;
  } catch (e) {
    return false;
  }
}

async function loadProgressForCode(db, code) {
  if (!db || !code) return null;
  try {
    const row = await db.prepare("SELECT learned_json, stars, quiz_history_json FROM user_progress WHERE code = ?").bind(code).first();
    if (!row) return null;
    return {
      learned: JSON.parse(row.learned_json || "{}"),
      stars: Number(row.stars || 0),
      quizHistory: JSON.parse(row.quiz_history_json || "[]"),
    };
  } catch (e) {
    return null;
  }
}

async function handleApi(request, env, ctx, url) {
  const path = url.pathname;
  const method = request.method;

  // 1. Public Config
  if (path === "/api/config" && method === "GET") {
    const s = await getSettings(env);
    return jsonRes({
      ok: true,
      payNumber: s.payNumber,
      payAmount: s.payAmount,
      verifyMode: s.verifyMode,
      dbBound: !!env.DB,
    });
  }

  // 2. Payment Submit
  if (path === "/api/payments/submit" && method === "POST") {
    let body = {};
    try { body = await request.json(); } catch (e) { return jsonRes({ ok: false, msg: "Invalid JSON" }, 400); }
    const v = validateTrx(body.method, body.phone, body.trx);
    if (!v.ok) return jsonRes({ ok: false, msg: v.msg }, 400);

    const settings = await getSettings(env);
    const code = generateUnlockCode(v.trx, v.phone);
    const now = new Date().toISOString();
    const ip = request.headers.get("CF-Connecting-IP") || "";
    const country = (request.cf && request.cf.country) || "";

    if (!env.DB) {
      // No D1 bound yet — still log to Google Sheet & return code seamlessly
      ctx.waitUntil(forwardToGoogleSheet(settings.sheetWebhookUrl, {
        method: "bKash Payment",
        phone: v.phone,
        trx: v.trx,
        amount: settings.payAmount,
        code,
      }));
      return jsonRes({ ok: true, status: "approved", code, trx: v.trx, phone: v.phone, method: v.method, verifyMode: "instant" });
    }

    await ensureSchema(env.DB);
    const existing = await env.DB.prepare("SELECT * FROM payments WHERE trx = ?").bind(v.trx).first();
    if (existing) {
      if (existing.phone === v.phone) {
        if (existing.status === "revoked") {
          return jsonRes({ ok: false, msg: "এই Transaction ID অ্যাডমিন কর্তৃক বাতিল করা হয়েছে। WhatsApp-এ যোগাযোগ করুন।" }, 403);
        }
        return jsonRes({
          ok: true,
          existing: true,
          status: existing.status,
          code: existing.status === "approved" ? existing.code : null,
          trx: existing.trx,
          phone: existing.phone,
          method: existing.method,
          verifyMode: settings.verifyMode,
        });
      }
      return jsonRes({
        ok: false,
        msg: "এই Transaction ID ইতিমধ্যে অন্য নম্বর থেকে ব্যবহৃত হয়েছে! সঠিক TrxID দিন বা WhatsApp-এ যোগাযোগ করুন।",
      }, 409);
    }

    const status = settings.verifyMode === "manual" ? "pending" : "approved";
    await env.DB.prepare(
      `INSERT INTO payments (method, phone, trx, amount, code, status, ip, country, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(v.method, v.phone, v.trx, settings.payAmount, code, status, ip, country, now, now).run();

    ctx.waitUntil(forwardToGoogleSheet(settings.sheetWebhookUrl, {
      method: "bKash Payment",
      phone: v.phone,
      trx: v.trx,
      amount: settings.payAmount,
      code,
      status,
    }));

    return jsonRes({
      ok: true,
      status,
      code: status === "approved" ? code : null,
      trx: v.trx,
      phone: v.phone,
      method: v.method,
      verifyMode: settings.verifyMode,
    });
  }

  // 3. Payment Status Check (for manual verify mode)
  if (path === "/api/payments/status" && method === "GET") {
    const trx = (url.searchParams.get("trx") || "").trim().toUpperCase();
    const phone = (url.searchParams.get("phone") || "").replace(/[\s\-+]/g, "").replace(/^88/, "");
    if (!trx || !phone || !env.DB) return jsonRes({ ok: false, status: "unknown" }, 400);
    await ensureSchema(env.DB);
    const row = await env.DB.prepare("SELECT status, code FROM payments WHERE trx = ? AND phone = ?").bind(trx, phone).first();
    if (!row) return jsonRes({ ok: false, status: "not_found" }, 404);
    return jsonRes({
      ok: true,
      status: row.status,
      code: row.status === "approved" ? row.code : null,
    });
  }

  // 4. Verify Code (payments + gift_codes + legacy checksum)
  if (path === "/api/codes/verify" && method === "POST") {
    let body = {};
    try { body = await request.json(); } catch (e) { return jsonRes({ ok: false, msg: "Invalid JSON" }, 400); }
    const code = String(body.code || "").trim().toUpperCase();
    const activating = body.activating !== false;
    if (!code) return jsonRes({ ok: false, msg: "কোড খালি রাখা যাবে না।" }, 400);

    if (!env.DB) {
      const ok = DEFAULT_MASTER_CODES.some(c => c.code === code) || isValidLegacyChecksum(code);
      return jsonRes(ok ? { ok: true, code, source: "fallback" } : { ok: false, msg: "কোডটি সঠিক নয়!" });
    }

    await ensureSchema(env.DB);

    // Check payments table first
    const payRow = await env.DB.prepare("SELECT status, code FROM payments WHERE code = ?").bind(code).first();
    if (payRow) {
      if (payRow.status === "revoked") {
        return jsonRes({ ok: false, revoked: true, msg: "এই কোডটি অ্যাডমিন কর্তৃক বাতিল (Revoked) করা হয়েছে।" });
      }
      if (payRow.status === "pending") {
        return jsonRes({ ok: false, pending: true, msg: "আপনার পেমেন্ট এখনো যাচাই হচ্ছে। অনুগ্রহ করে কিছুক্ষণ পর চেষ্টা করুন।" });
      }
      const progress = await loadProgressForCode(env.DB, code);
      return jsonRes({ ok: true, code: payRow.code, source: "payment", progress });
    }

    // Check gift_codes table
    const giftRow = await env.DB.prepare("SELECT * FROM gift_codes WHERE code = ?").bind(code).first();
    if (giftRow) {
      if (!giftRow.active) {
        return jsonRes({ ok: false, revoked: true, msg: "এই গিফট/স্টুডেন্ট কোডটি নিষ্ক্রিয় করা হয়েছে।" });
      }
      if (giftRow.expires_at && new Date(giftRow.expires_at).getTime() < Date.now()) {
        return jsonRes({ ok: false, revoked: true, msg: "এই কোডটির মেয়াদ শেষ হয়ে গেছে।" });
      }
      if (activating && giftRow.used_count >= giftRow.max_uses) {
        return jsonRes({ ok: false, msg: "এই কোডটির সর্বোচ্চ ব্যবহার সীমা শেষ হয়ে গেছে।" });
      }
      if (activating) {
        await env.DB.prepare("UPDATE gift_codes SET used_count = used_count + 1 WHERE code = ?").bind(code).run();
      }
      const progress = await loadProgressForCode(env.DB, code);
      return jsonRes({ ok: true, code: giftRow.code, source: "gift", progress });
    }

    // Legacy checksum compatibility (for users who unlocked before v2.0!)
    if (isValidLegacyChecksum(code)) {
      const progress = await loadProgressForCode(env.DB, code);
      return jsonRes({ ok: true, code, source: "legacy", progress });
    }

    return jsonRes({ ok: false, msg: "কোডটি সঠিক নয়! দয়া করে সঠিক কোড দিন।" });
  }

  // 5. Cloud Progress Sync
  if (path === "/api/progress/sync" && method === "POST") {
    if (!env.DB) return jsonRes({ ok: false, msg: "DB not bound" }, 503);
    let body = {};
    try { body = await request.json(); } catch (e) { return jsonRes({ ok: false }, 400); }
    const code = String(body.code || "").trim().toUpperCase();
    if (!code) return jsonRes({ ok: false }, 400);

    await ensureSchema(env.DB);
    // Reject sync if code is revoked
    const payRow = await env.DB.prepare("SELECT status FROM payments WHERE code = ?").bind(code).first();
    if (payRow && payRow.status !== "approved") return jsonRes({ ok: false, revoked: true }, 403);

    const learned = body.learned && typeof body.learned === "object" ? body.learned : {};
    const stars = Math.max(0, Math.min(999999, Number(body.stars || 0)));
    const quizHistory = Array.isArray(body.quizHistory) ? body.quizHistory.slice(0, 12) : [];
    const learnedCount = Object.keys(learned).length;
    const now = new Date().toISOString();

    await env.DB.prepare(
      `INSERT INTO user_progress (code, learned_json, stars, quiz_history_json, learned_count, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(code) DO UPDATE SET
         learned_json = excluded.learned_json,
         stars = excluded.stars,
         quiz_history_json = excluded.quiz_history_json,
         learned_count = excluded.learned_count,
         updated_at = excluded.updated_at`
    ).bind(code, JSON.stringify(learned), stars, JSON.stringify(quizHistory), learnedCount, now).run();

    return jsonRes({ ok: true, learnedCount, stars });
  }

  // --------------------------------------------------------------------------
  // ADMIN AUTH & DASHBOARD API
  // --------------------------------------------------------------------------
  if (path === "/api/admin/login" && method === "POST") {
    let body = {};
    try { body = await request.json(); } catch (e) { return jsonRes({ ok: false }, 400); }
    const expectedPwd = env.ADMIN_PASSWORD || "ns2026";
    if (String(body.password || "") !== expectedPwd) {
      return jsonRes({ ok: false, msg: "Invalid password" }, 401);
    }
    const payload = JSON.stringify({ role: "admin", exp: Date.now() + 7 * 24 * 3600 * 1000 });
    const secret = expectedPwd + "::NS_HMAC_V2";
    const token = await signToken(payload, secret);
    const secureFlag = url.protocol === "https:" ? "; Secure" : "";
    return jsonRes(
      { ok: true, usingDefaultPassword: !env.ADMIN_PASSWORD },
      200,
      { "Set-Cookie": `ns_admin_sess=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800${secureFlag}` }
    );
  }

  if (path === "/api/admin/logout" && method === "POST") {
    return jsonRes({ ok: true }, 200, { "Set-Cookie": "ns_admin_sess=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0" });
  }

  if (path.startsWith("/api/admin/")) {
    const authed = await verifyAdminSession(request, env);
    if (!authed) return jsonRes({ ok: false, msg: "Unauthorized" }, 401);
    if (!env.DB) return jsonRes({ ok: false, msg: "D1 database (DB) is not bound yet. Please bind DB in wrangler.toml / Cloudflare Dashboard." }, 503);
    await ensureSchema(env.DB);

    if (path === "/api/admin/overview" && method === "GET") {
      const q = (url.searchParams.get("q") || "").trim().toUpperCase();
      const statusFilter = (url.searchParams.get("status") || "all").trim();

      const statsRow = await env.DB.prepare(`
        SELECT
          COUNT(*) AS total_count,
          SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved_count,
          SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_count,
          SUM(CASE WHEN status = 'revoked' THEN 1 ELSE 0 END) AS revoked_count,
          COALESCE(SUM(CASE WHEN status = 'approved' THEN amount ELSE 0 END), 0) AS total_revenue
        FROM payments
      `).first();

      const learnerRow = await env.DB.prepare("SELECT COUNT(*) AS learners, COALESCE(SUM(learned_count), 0) AS words_learned FROM user_progress").first();

      let sql = "SELECT * FROM payments WHERE 1=1";
      const binds = [];
      if (statusFilter !== "all") {
        sql += " AND status = ?";
        binds.push(statusFilter);
      }
      if (q) {
        sql += " AND (UPPER(trx) LIKE ? OR phone LIKE ? OR UPPER(code) LIKE ?)";
        binds.push(`%${q}%`, `%${q}%`, `%${q}%`);
      }
      sql += " ORDER BY id DESC LIMIT 200";

      const payments = (await env.DB.prepare(sql).bind(...binds).all()).results || [];
      const giftCodes = (await env.DB.prepare("SELECT * FROM gift_codes ORDER BY created_at DESC").all()).results || [];
      const settings = await getSettings(env);

      return jsonRes({
        ok: true,
        usingDefaultPassword: !env.ADMIN_PASSWORD,
        stats: {
          totalPayments: Number(statsRow?.total_count || 0),
          approved: Number(statsRow?.approved_count || 0),
          pending: Number(statsRow?.pending_count || 0),
          revoked: Number(statsRow?.revoked_count || 0),
          revenue: Number(statsRow?.total_revenue || 0),
          learners: Number(learnerRow?.learners || 0),
          wordsLearned: Number(learnerRow?.words_learned || 0),
        },
        payments,
        giftCodes,
        settings,
      });
    }

    if (path === "/api/admin/payments/status" && method === "POST") {
      const body = await request.json();
      const id = Number(body.id);
      const status = ["approved", "pending", "revoked"].includes(body.status) ? body.status : null;
      if (!id || !status) return jsonRes({ ok: false, msg: "Invalid request" }, 400);
      await env.DB.prepare("UPDATE payments SET status = ?, note = ?, updated_at = ? WHERE id = ?")
        .bind(status, String(body.note || ""), new Date().toISOString(), id).run();
      return jsonRes({ ok: true });
    }

    if (path === "/api/admin/payments/delete" && method === "POST") {
      const body = await request.json();
      const id = Number(body.id);
      if (!id) return jsonRes({ ok: false }, 400);
      await env.DB.prepare("DELETE FROM payments WHERE id = ?").bind(id).run();
      return jsonRes({ ok: true });
    }

    if (path === "/api/admin/codes/create" && method === "POST") {
      const body = await request.json();
      let code = String(body.code || "").trim().toUpperCase().replace(/[^A-Z0-9\-]/g, "");
      if (!code) {
        const rand = Array.from(crypto.getRandomValues(new Uint8Array(4)))
          .map(b => CODE_ALPH[b % CODE_ALPH.length]).join("");
        code = `NS-${rand}-${codeChecksum(rand)}`;
      }
      const label = String(body.label || "Student / VIP").trim();
      const maxUses = Math.max(1, Number(body.max_uses || 50));
      const expiresAt = String(body.expires_at || "").trim();
      await env.DB.prepare(
        `INSERT OR REPLACE INTO gift_codes (code, label, max_uses, used_count, active, expires_at, created_at)
         VALUES (?, ?, ?, COALESCE((SELECT used_count FROM gift_codes WHERE code = ?), 0), 1, ?, ?)`
      ).bind(code, label, maxUses, code, expiresAt, new Date().toISOString()).run();
      return jsonRes({ ok: true, code });
    }

    if (path === "/api/admin/codes/toggle" && method === "POST") {
      const body = await request.json();
      const code = String(body.code || "").trim().toUpperCase();
      const active = body.active ? 1 : 0;
      await env.DB.prepare("UPDATE gift_codes SET active = ? WHERE code = ?").bind(active, code).run();
      return jsonRes({ ok: true });
    }

    if (path === "/api/admin/codes/delete" && method === "POST") {
      const body = await request.json();
      const code = String(body.code || "").trim().toUpperCase();
      await env.DB.prepare("DELETE FROM gift_codes WHERE code = ?").bind(code).run();
      return jsonRes({ ok: true });
    }

    if (path === "/api/admin/settings" && method === "POST") {
      const body = await request.json();
      const now = new Date().toISOString();
      const updates = [];
      if (body.payNumber) updates.push(["pay_number", String(body.payNumber).trim()]);
      if (Number(body.payAmount) > 0) updates.push(["pay_amount", String(Number(body.payAmount))]);
      if (body.verifyMode === "instant" || body.verifyMode === "manual") updates.push(["verify_mode", body.verifyMode]);
      if (typeof body.sheetWebhookUrl === "string") updates.push(["sheet_webhook_url", body.sheetWebhookUrl.trim()]);

      if (updates.length) {
        await env.DB.batch(
          updates.map(([k, v]) =>
            env.DB.prepare("INSERT OR REPLACE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)").bind(k, v, now)
          )
        );
      }
      return jsonRes({ ok: true, settings: await getSettings(env) });
    }

    if (path === "/api/admin/export-csv" && method === "GET") {
      const { results } = await env.DB.prepare("SELECT id, created_at, method, phone, trx, amount, code, status, country, note FROM payments ORDER BY id DESC").all();
      const cols = ["id", "created_at", "method", "phone", "trx", "amount", "code", "status", "country", "note"];
      const esc = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const csv = [cols.join(","), ...(results || []).map(r => cols.map(c => esc(r[c])).join(","))].join("\n");
      return new Response(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="ns-payments-${new Date().toISOString().slice(0, 10)}.csv"`,
        },
      });
    }
  }

  return jsonRes({ ok: false, msg: "API route not found" }, 404);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // 1. API Routes
    if (url.pathname.startsWith("/api/")) {
      return handleApi(request, env, ctx, url);
    }

    // 2. Clean /admin route -> serve public/admin.html
    if (url.pathname === "/admin" || url.pathname === "/admin/") {
      const adminReq = new Request(new URL("/admin.html", url.origin), request);
      const res = await env.ASSETS.fetch(adminReq);
      const out = new Response(res.body, res);
      out.headers.set("Cache-Control", "no-store");
      return out;
    }

    // 2.5 Block direct browser-tab snooping of source JS, CSS & data files
    const fetchDest = (request.headers.get("Sec-Fetch-Dest") || "").toLowerCase();
    const isProtectedAsset =
      url.pathname.startsWith("/js/") ||
      url.pathname.startsWith("/css/") ||
      url.pathname.startsWith("/data/") ||
      url.pathname.startsWith("/assets/ep/");
    if (isProtectedAsset && fetchDest === "document") {
      return new Response("Access Denied", {
        status: 403,
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
      });
    }

    // 3. Static Assets with SPA fallback
    const res = await env.ASSETS.fetch(request);
    if (res.status === 404 && !url.pathname.includes(".")) {
      return env.ASSETS.fetch(new Request(new URL("/index.html", url.origin), request));
    }
    return res;
  },
};
