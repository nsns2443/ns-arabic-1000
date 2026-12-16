// ============================================================================
// @NS — 1,000 Arabic Words for Kids  (v3.0 • bilingual: English left | Bangla right)
// ============================================================================

const LEVELS = [
  { id: 1, name: "My World", bn: "আমার জগৎ", ar: "عَالَمِي الصَّغِير", icon: "🌍", color: "#0284C7", bg: "linear-gradient(155deg, #E0F2FE 0%, #F0F9FF 55%, #FFFFFF 100%)", lip: "#7DD3FC", desc: "Everyday nouns: vehicles, fruits, animals, colors, body, home & school.", descBn: "প্রতিদিনের নাম শব্দ: যানবাহন, ফল, প্রাণী, রং, শরীর, ঘর ও স্কুল।", epStart: 1, epEnd: 25 },
  { id: 2, name: "Daily Actions", bn: "প্রতিদিনের কাজ", ar: "أَفْعَالِي الْيَوْمِيَّة", icon: "🏃", color: "#EA580C", bg: "linear-gradient(155deg, #FFEDD5 0%, #FFF7ED 55%, #FFFFFF 100%)", lip: "#FDBA74", desc: "Core action verbs: eat, drink, read, write, play, help, pray & smile.", descBn: "মূল ক্রিয়া: খাওয়া, পান করা, পড়া, লেখা, খেলা, সাহায্য, নামাজ ও হাসি।", epStart: 26, epEnd: 50 },
  { id: 3, name: "Qualities & Opposites", bn: "গুণ ও বিপরীত শব্দ", ar: "الصِّفَاتُ وَالْأَضْدَاد", icon: "✨", color: "#9333EA", bg: "linear-gradient(155deg, #F3E8FF 0%, #FAF5FF 55%, #FFFFFF 100%)", lip: "#D8B4FE", desc: "Adjectives & feelings: big/small, fast/slow, happy, kind & honest.", descBn: "বিশেষণ ও অনুভূতি: বড়/ছোট, দ্রুত/ধীর, খুশি, দয়ালু ও সৎ।", epStart: 51, epEnd: 75 },
  { id: 4, name: "Sentence Keys & Deen", bn: "বাক্যের চাবিকাঠি ও দ্বীন", ar: "مَفَاتِيحُ الْجُمْلَة", icon: "🕌", color: "#16A34A", bg: "linear-gradient(155deg, #DCFCE7 0%, #F0FDF4 55%, #FFFFFF 100%)", lip: "#86EFAC", desc: "Pronouns, question words, directions & essential Islamic words.", descBn: "সর্বনাম, প্রশ্নবাচক শব্দ, দিক ও প্রয়োজনীয় ইসলামি শব্দ।", epStart: 76, epEnd: 100 },
  { id: 5, name: "Mini Phrases", bn: "ছোট বাক্য", ar: "عِبَارَاتٌ قَصِيرَة", icon: "💬", color: "#D97706", bg: "linear-gradient(155deg, #FEF9C3 0%, #FEFCE8 55%, #FFFFFF 100%)", lip: "#FDE047", desc: "Real-life 2-3 word phrases for home, madrasa, masjid & friends.", descBn: "বাড়ি, মাদ্রাসা, মসজিদ ও বন্ধুদের সাথে বাস্তব জীবনের ২-৩ শব্দের বাক্য।", epStart: 101, epEnd: 125 },
];

const EP_PALETTES = [
  { bg: "linear-gradient(160deg, #E0F2FE 0%, #FFFFFF 100%)", lip: "#7DD3FC", badge: "#0284C7" },
  { bg: "linear-gradient(160deg, #FFEDD5 0%, #FFFFFF 100%)", lip: "#FDBA74", badge: "#EA580C" },
  { bg: "linear-gradient(160deg, #DCFCE7 0%, #FFFFFF 100%)", lip: "#86EFAC", badge: "#16A34A" },
  { bg: "linear-gradient(160deg, #F3E8FF 0%, #FFFFFF 100%)", lip: "#D8B4FE", badge: "#9333EA" },
  { bg: "linear-gradient(160deg, #FEF9C3 0%, #FFFFFF 100%)", lip: "#FDE047", badge: "#D97706" },
];

// ---- Bilingual helpers: English on the LEFT, Bangla on the RIGHT -------------
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function bnum(n) {
  return String(n).replace(/\d/g, d => "০১২৩৪৫৬৭৮৯"[d]);
}
// short label: [English ....... বাংলা]   (variant "c" = centered with a dot between)
function bi(en, bn, cls) {
  return `<span class="bi${cls ? " " + cls : ""}"><span class="en">${en}</span><i class="sep"></i><span class="bn">${bn}</span></span>`;
}
// paragraph: two columns, English left | Bangla right
function bip(en, bn, cls) {
  return `<div class="bip${cls ? " " + cls : ""}"><p class="en">${en}</p><p class="bn">${bn}</p></div>`;
}
// plain-text pair (for toasts & error messages)
function T(en, bn) { return en + "‖" + bn; }
function fromT(s) {
  s = String(s == null ? "" : s);
  const i = s.indexOf("‖");
  return i < 0 ? esc(s) : bi(esc(s.slice(0, i)), esc(s.slice(i + 1)));
}

const IMAGE_KEYS = new Set(["train", "bus", "car", "bicycle", "ship", "airplane", "helicopter", "motorcycle"]);
function getImageUrl(key) {
  return key && IMAGE_KEYS.has(key) ? `/assets/images/${key}.webp` : null;
}

// Dynamic Curriculum & On-Demand Episode Audio Cache
let EPISODES = {};
const epAudioCache = new Map();     // epId -> { audioKey: dataUri }
const epAudioPending = new Map();   // epId -> Promise

async function loadEpisodesData() {
  const res = await fetch("/data/episodes.json");
  if (!res.ok) throw new Error("Failed to load episodes.json");
  const data = await res.json();
  EPISODES = data;
}

function preloadEpisodeAudio(epId) {
  const id = Number(epId);
  if (!id || !EPISODES[id]) return Promise.resolve({});
  if (epAudioCache.has(id)) return Promise.resolve(epAudioCache.get(id));
  if (epAudioPending.has(id)) return epAudioPending.get(id);

  const p = fetch(`/assets/ep/ep-${id}.json`)
    .then(r => (r.ok ? r.json() : {}))
    .then(pack => {
      epAudioCache.set(id, pack || {});
      epAudioPending.delete(id);
      return pack || {};
    })
    .catch(() => {
      epAudioPending.delete(id);
      return {};
    });

  epAudioPending.set(id, p);
  return p;
}

// Live Config (fetched from Cloudflare Worker /api/config, with safe defaults)
const APP_CONFIG = {
  payNumber: "01312816484",
  payAmount: 20,
  verifyMode: "instant", // "instant" | "manual"
  sheetWebhookUrl: "",
  apiAvailable: false,
};

const STORAGE_KEY = "ns_arabic_1000_v1";
const MASTER_GIFT_CODES = ["NS-VIP-1000", "NS-FREE-2026", "USTAD-NS-10", "USTAD-NS-20"];

const state = {
  tab: "home", // home | level | board | quiz | quiz_play | quiz_result | progress
  selectedLevel: 1,
  selectedEpisode: 1,
  muted: false,
  learned: {}, // { wordId: true }
  stars: 0,
  quizHistory: [],
  // Lifetime Unlock State
  unlocked: false,
  unlockCode: "",
  unlockTrx: "",
  unlockMethod: "",
  pendingPayment: null, // { trx, phone, method } when verifyMode === 'manual'
  ep1PromptShown: false,
  cloudSyncStatus: "", // "" | "syncing" | "synced"
  // Quiz config & runtime
  quizCfg: { levelFilter: "1", count: 8, seconds: 8, episodeId: 1 },
  quizRun: null,
};

// Local fallback checksum helper (preserves backward compatibility & offline fallback)
const CODE_ALPH = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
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
function generateUnlockCodeLocal(trx, phone) {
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
function isValidUnlockCodeLocal(rawCode) {
  const c = (rawCode || "").trim().toUpperCase();
  if (MASTER_GIFT_CODES.includes(c)) return true;
  const m = c.match(/^NS-([2-9A-HJ-NP-Z]{4})-([2-9A-HJ-NP-Z]{4})$/);
  if (!m) return false;
  return codeChecksum(m[1]) === m[2];
}

function logPaymentToSheetFallback(method, phone, trx, code) {
  if (!APP_CONFIG.sheetWebhookUrl) return;
  try {
    fetch(APP_CONFIG.sheetWebhookUrl, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        method: "bKash",
        phone,
        trx,
        amount: APP_CONFIG.payAmount,
        code,
      }),
    }).catch(() => {});
  } catch (e) {}
}

function loadState() {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("resetlock") === "1") {
      localStorage.removeItem(STORAGE_KEY);
      return;
    }
    const urlCode = (params.get("code") || "").trim().toUpperCase();
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      if (saved.learned) state.learned = saved.learned;
      if (typeof saved.stars === "number") state.stars = saved.stars;
      if (Array.isArray(saved.quizHistory)) state.quizHistory = saved.quizHistory;
      if (saved.unlocked === true) state.unlocked = true;
      if (saved.unlockCode) state.unlockCode = saved.unlockCode;
      if (saved.unlockTrx) state.unlockTrx = saved.unlockTrx;
      if (saved.unlockMethod) state.unlockMethod = saved.unlockMethod;
      if (saved.pendingPayment) state.pendingPayment = saved.pendingPayment;
      if (saved.ep1PromptShown) state.ep1PromptShown = true;
    }
    if (!state.unlocked && urlCode && isValidUnlockCodeLocal(urlCode)) {
      state.unlocked = true;
      state.unlockCode = urlCode;
      saveState();
    }
    if (state.unlocked) {
      state.quizCfg = { levelFilter: "all", count: 50, seconds: 8, episodeId: null };
    }
  } catch (e) {}
}

let cloudSyncTimer = null;
function scheduleCloudSync() {
  if (!APP_CONFIG.apiAvailable || !state.unlocked || !state.unlockCode) return;
  if (cloudSyncTimer) clearTimeout(cloudSyncTimer);
  state.cloudSyncStatus = "syncing";
  cloudSyncTimer = setTimeout(async () => {
    try {
      const res = await fetch("/api/progress/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: state.unlockCode,
          learned: state.learned,
          stars: state.stars,
          quizHistory: state.quizHistory.slice(0, 12),
        }),
      });
      if (res.ok) {
        state.cloudSyncStatus = "synced";
      }
    } catch (e) {}
  }, 2500);
}

function saveState(skipCloud = false) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      learned: state.learned,
      stars: state.stars,
      quizHistory: state.quizHistory.slice(0, 12),
      unlocked: state.unlocked,
      unlockCode: state.unlockCode,
      unlockTrx: state.unlockTrx,
      unlockMethod: state.unlockMethod,
      pendingPayment: state.pendingPayment,
      ep1PromptShown: state.ep1PromptShown,
    }));
  } catch (e) {}
  if (!skipCloud) scheduleCloudSync();
}

function mergeCloudProgress(progress) {
  if (!progress) return;
  let changed = false;
  if (progress.learned && typeof progress.learned === "object") {
    for (const k of Object.keys(progress.learned)) {
      if (!state.learned[k]) {
        state.learned[k] = true;
        changed = true;
      }
    }
  }
  if (typeof progress.stars === "number" && progress.stars > state.stars) {
    state.stars = progress.stars;
    changed = true;
  }
  if (Array.isArray(progress.quizHistory) && progress.quizHistory.length > state.quizHistory.length) {
    state.quizHistory = progress.quizHistory.slice(0, 12);
    changed = true;
  }
  if (changed) {
    saveState(true);
  }
}

async function initCloudflareBackend() {
  try {
    const res = await fetch("/api/config");
    if (!res.ok) return;
    const cfg = await res.json();
    APP_CONFIG.apiAvailable = true;
    if (cfg.payNumber) APP_CONFIG.payNumber = cfg.payNumber;
    if (cfg.payAmount) APP_CONFIG.payAmount = Number(cfg.payAmount);
    if (cfg.verifyMode) APP_CONFIG.verifyMode = cfg.verifyMode;

    // Check URL code via server too (supports custom Admin Gift Codes!)
    const params = new URLSearchParams(window.location.search);
    const urlCode = (params.get("code") || "").trim().toUpperCase();
    if (!state.unlocked && urlCode) {
      const vr = await fetch("/api/codes/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: urlCode, activating: true }),
      });
      if (vr.ok) {
        const vd = await vr.json();
        if (vd.ok) {
          state.unlocked = true;
          state.unlockCode = vd.code || urlCode;
          state.quizCfg = { levelFilter: "all", count: 50, seconds: 8, episodeId: null };
          if (vd.progress) mergeCloudProgress(vd.progress);
          saveState(true);
          render();
        }
      }
    }

    // Silent status re-check for existing unlocked code (revocation + cloud progress restore)
    if (state.unlocked && state.unlockCode) {
      const vr = await fetch("/api/codes/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: state.unlockCode, activating: false }),
      });
      if (vr.ok) {
        const vd = await vr.json();
        if (vd.revoked) {
          state.unlocked = false;
          state.unlockCode = "";
          state.quizCfg = { levelFilter: "1", count: 8, seconds: 8, episodeId: 1 };
          saveState(true);
          showToast(T("Your unlock code was revoked.", "আপনার আনলক কোডটি বাতিল করা হয়েছে।"));
          render();
        } else if (vd.ok) {
          if (vd.progress) {
            mergeCloudProgress(vd.progress);
            state.cloudSyncStatus = "synced";
            render();
          }
        }
      }
    }
  } catch (e) {
    // Graceful static-only fallback
    APP_CONFIG.apiAvailable = false;
  }
}

function isEpisodeUnlocked(epId) {
  return state.unlocked || Number(epId) === 1;
}

function validateTrxInput(method, phone, trx) {
  const cleanPhone = (phone || "").replace(/[\s\-+]/g, "").replace(/^88/, "");
  if (!/^01[3-9]\d{8}$/.test(cleanPhone)) {
    return { ok: false, msg: T("Enter a valid 11-digit mobile number (e.g. 017XXXXXXXX).", "সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।") };
  }
  const cleanTrx = (trx || "").trim().toUpperCase().replace(/\s+/g, "");
  const minLen = 8;
  if (cleanTrx.length < minLen || cleanTrx.length > 14 || !/^[A-Z0-9]+$/.test(cleanTrx)) {
    return {
      ok: false,
      msg: T("Enter a valid bKash Transaction ID (usually 10 characters, e.g. BH74K92M1P).", "সঠিক bKash Transaction ID দিন (সাধারণত ১০ অক্ষরের হয়, যেমন: BH74K92M1P)।")
    };
  }
  const hasLetter = /[A-Z]/.test(cleanTrx);
  const hasDigit = /[0-9]/.test(cleanTrx);
  const uniqueChars = new Set(cleanTrx.split("")).size;
  const banned = ["12345678", "123456789", "1234567890", "ABCDEFGH", "TEST1234", "FAKE1234", "00000000", "11111111"];
  if (!hasLetter || !hasDigit || uniqueChars < 4 || banned.some(b => cleanTrx.includes(b))) {
    return { ok: false, msg: T("Please paste the real Transaction ID from your bKash SMS (letters and numbers).", "bKash SMS-এ পাওয়া আসল Transaction ID (অক্ষর ও সংখ্যা মিলিয়ে) পেস্ট করুন।") };
  }
  return { ok: true, phone: cleanPhone, trx: cleanTrx };
}


// ============================================================================
// PAYWALL MODAL CONTROLLER
// ============================================================================
const pwState = {
  step: "promo", // promo | pay | verifying | pending | code_ready | enter_code
  method: "bkash",
  generatedCode: "",
  lastTrx: "",
  lastPhone: "",
  reasonText: "",
};

function showErr(el, msg) {
  if (!el) return;
  el.innerHTML = "⚠️ " + fromT(msg);
  el.classList.add("show");
}

function openPaywall(step = "pay", reasonText = "") {
  if (step === "pay" && state.pendingPayment && APP_CONFIG.verifyMode === "manual") {
    pwState.step = "pending";
    pwState.lastPhone = state.pendingPayment.phone || "";
    pwState.lastTrx = state.pendingPayment.trx || "";
    pwState.method = "bkash";
  } else {
    pwState.step = step;
  }
  pwState.reasonText = reasonText;
  const overlay = document.getElementById("paywall-overlay");
  overlay.classList.add("open");
  overlay.setAttribute("aria-hidden", "false");
  renderPaywall();
}

function closePaywall() {
  const overlay = document.getElementById("paywall-overlay");
  overlay.classList.remove("open");
  overlay.setAttribute("aria-hidden", "true");
}

function copyTextSafe(txt, toastMsg) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(() => showToast(toastMsg)).catch(() => showToast(toastMsg));
  } else {
    const ta = document.createElement("textarea");
    ta.value = txt; document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    ta.remove(); showToast(toastMsg);
  }
}

function applyLifetimeUnlock(code, trx = "", method = "", cloudProgress = null) {
  state.unlocked = true;
  state.unlockCode = code;
  state.pendingPayment = null;
  if (trx) state.unlockTrx = trx;
  if (method) state.unlockMethod = method;
  state.quizCfg = { levelFilter: "all", count: 50, seconds: 8, episodeId: null };
  if (cloudProgress) mergeCloudProgress(cloudProgress);
  saveState();
  playSfx("correct");
  closePaywall();
  showToast(T("🎉 Alhamdulillah! All 1,000 words unlocked for life!", "আলহামদুলিল্লাহ! ১,০০০ শব্দ আজীবনের জন্য আনলক হয়েছে!"));
  render();
}

function renderPaywall() {
  const card = document.getElementById("paywall-card");
  if (!card) return;
  const payNum = APP_CONFIG.payNumber;
  const payAmt = APP_CONFIG.payAmount;
  const closeBtn = `<button class="pw-close" id="pw-close-btn" aria-label="Close">✕</button>`;

  if (pwState.step === "promo") {
    card.innerHTML = `
      ${closeBtn}
      <div style="text-align:center;">
        <div style="font-size:46px;line-height:1.1;margin-bottom:6px;">🎉</div>
        <div class="pw-hero-badge">${bi("Episode 01 complete!", "মাশাআল্লাহ! এপিসোড ০১ সম্পন্ন!", "c")}</div>
        <div class="pw-title">${bi(`Unlock all 1,000 words for just ৳${payAmt}!`, `মাত্র ৳${payAmt} দিয়ে ১,০০০ শব্দ আনলক করুন!`)}</div>
        ${bip("124 more episodes, studio voices and timed quizzes are waiting for you.", "আরও ১২৪টি এপিসোড, স্টুডিও ভয়েস ও টাইমড কুইজ অপেক্ষা করছে।", "pw-sub")}
      </div>
      <div class="pw-price-box">
        <div class="pw-price-txt">
          <div class="pw-price-t">${bi("One-time payment", "একবার পেমেন্ট")}</div>
          <div class="pw-price-meta">${bi("Lifetime access • No monthly fee", "আজীবন এক্সেস • মাসিক চার্জ নেই")}</div>
        </div>
        <div class="pw-price-big">৳${payAmt}</div>
      </div>
      <div class="pw-perks">
        <div class="pw-perk">📚 ${bi("1,000 Arabic words", "১,০০০ আরবি শব্দ")}</div>
        <div class="pw-perk">🎙️ ${bi("Studio male voice", "স্টুডিও পুরুষ কণ্ঠ")}</div>
        <div class="pw-perk">🎬 ${bi("125 episodes", "১২৫টি এপিসোড")}</div>
        <div class="pw-perk">🏆 ${bi("200-word quizzes", "২০০ শব্দের কুইজ")}</div>
      </div>
      <button class="primary-btn" id="pw-go-pay" style="margin-bottom:9px;">🔓 ${bi(`Unlock for ৳${payAmt}`, `৳${payAmt} দিয়ে আনলক`, "c")}</button>
      <button class="secondary-btn" id="pw-try-quiz" style="width:100%;">🏆 ${bi("Play the free EP 01 quiz first", "আগে ফ্রি EP 01 কুইজ খেলুন", "c")}</button>
      <div class="pw-foot-links">
        <button class="pw-link-btn" id="pw-has-code">${bi("Have a code?", "কোড আছে?")}</button>
        <a class="pw-wa-link" href="https://wa.me/88${payNum}?text=${encodeURIComponent('আসসালামু আলাইকুম, 1000 Arabic Words অ্যাপ আনলক নিয়ে সাহায্য চাই।')}" target="_blank" rel="noopener">💬 ${bi("WhatsApp help", "হেল্প", "c")}</a>
      </div>
    `;
    document.getElementById("pw-close-btn").onclick = closePaywall;
    document.getElementById("pw-go-pay").onclick = () => { playSfx("pop"); pwState.step = "pay"; renderPaywall(); };
    document.getElementById("pw-try-quiz").onclick = () => {
      closePaywall();
      stopVoice();
      startQuiz({ levelFilter: "1", count: 8, seconds: 8, episodeId: 1 });
    };
    document.getElementById("pw-has-code").onclick = () => { pwState.step = "enter_code"; renderPaywall(); };
    return;
  }

  if (pwState.step === "pay") {
    pwState.method = "bkash";
    const isManual = APP_CONFIG.verifyMode === "manual";
    card.innerHTML = `
      ${closeBtn}
      <div class="pw-hero-badge">🔓 ${bi(`One-time ৳${payAmt} • Lifetime access`, `একবার ৳${payAmt} • আজীবন এক্সেস`, "c")}</div>
      <div class="pw-title">${bi("Unlock 1,000 Arabic words", "১,০০০ আরবি শব্দ আনলক করুন")}</div>
      ${pwState.reasonText
        ? `<div class="pw-reason">${fromT(pwState.reasonText)}</div>`
        : bip(
            `Send Money <b>৳${payAmt}</b> to the bKash number below, enter the Transaction ID and you will get your unlock code ${isManual ? "after verification" : "instantly"}.`,
            `নিচের bKash নম্বরে মাত্র <b>৳${payAmt} Send Money</b> করে Transaction ID বসালেই ${isManual ? "ভেরিফিকেশন শেষে" : "অটো"} আনলক কোড পাবেন।`,
            "pw-sub")}

      <div class="pw-methods">
        <button class="pw-method-btn active-bkash" id="m-bkash" type="button">💗 ${bi("bKash payment (Send Money)", "bKash পেমেন্ট (সেন্ড মানি)", "c")}</button>
      </div>

      <div class="pw-number-card">
        <div>
          <div class="pw-num-lbl">${bi(`bKash personal • ৳${payAmt}`, "bKash পার্সোনাল")}</div>
          <div class="pw-num-val">${payNum}</div>
        </div>
        <button class="pw-copy-btn" id="pw-copy-num">📋 ${bi("Copy", "কপি", "c")}</button>
      </div>

      <div class="pw-steps">
        <div class="pw-step"><b>1</b>${bi(`Open bKash and Send Money ৳${payAmt}.`, `bKash অ্যাপ থেকে ৳${payAmt} Send Money করুন।`)}</div>
        <div class="pw-step"><b>2</b>${bi("Copy the Transaction ID (TrxID).", "পাওয়া Transaction ID (TrxID) কপি করুন।")}</div>
        <div class="pw-step"><b>3</b>${isManual
          ? bi("Submit it below; admin verifies and unlocks.", "নিচে সাবমিট করুন; অ্যাডমিন যাচাই করে আনলক করবেন।")
          : bi("Submit it below to get your code instantly.", "নিচে সাবমিট করলেই সাথে সাথে কোড পাবেন।")}</div>
      </div>

      <div class="pw-err" id="pw-err"></div>

      <div class="pw-field">
        <label>${bi("Your bKash number (you paid from)", "আপনার bKash নম্বর (যেটা থেকে পাঠিয়েছেন)")}</label>
        <input class="pw-input" id="inp-phone" type="tel" inputmode="numeric" maxlength="14" placeholder="01XXXXXXXXX" value="${esc(pwState.lastPhone)}">
      </div>
      <div class="pw-field">
        <label>${bi("bKash Transaction ID (TrxID)", "bKash Transaction ID (TrxID)")}</label>
        <input class="pw-input" id="inp-trx" type="text" maxlength="16" placeholder="e.g. BH74K92M1P" style="text-transform:uppercase;" value="${esc(pwState.lastTrx)}">
      </div>

      <button class="primary-btn" id="pw-submit-trx">✅ ${bi("Verify & get unlock code", "ভেরিফাই করে কোড নিন", "c")}</button>

      <div class="pw-foot-links">
        <button class="pw-link-btn" id="pw-has-code">${bi("Have a code?", "কোড আছে?")}</button>
        <a class="pw-wa-link" href="https://wa.me/88${payNum}?text=${encodeURIComponent(`আসসালামু আলাইকুম, 1000 Arabic Words অ্যাপে ৳${payAmt} পেমেন্ট করেছি।`)}" target="_blank" rel="noopener">💬 WhatsApp: ${payNum}</a>
      </div>
    `;

    document.getElementById("pw-close-btn").onclick = closePaywall;
    document.getElementById("m-bkash").onclick = () => { pwState.method = "bkash"; };
    document.getElementById("pw-copy-num").onclick = () => copyTextSafe(payNum, T(`✓ ${payNum} copied!`, `✓ ${payNum} কপি হয়েছে!`));
    document.getElementById("pw-has-code").onclick = () => { pwState.step = "enter_code"; renderPaywall(); };
    document.getElementById("pw-submit-trx").onclick = async () => {
      const phone = document.getElementById("inp-phone").value;
      const trx = document.getElementById("inp-trx").value;
      pwState.lastPhone = phone;
      pwState.lastTrx = trx;
      const res = validateTrxInput(pwState.method, phone, trx);
      const errEl = document.getElementById("pw-err");
      if (!res.ok) {
        showErr(errEl, res.msg);
        playSfx("wrong");
        return;
      }
      errEl.classList.remove("show");
      pwState.lastPhone = res.phone;
      pwState.lastTrx = res.trx;
      pwState.step = "verifying";
      renderPaywall();

      if (APP_CONFIG.apiAvailable) {
        try {
          const apiRes = await fetch("/api/payments/submit", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              method: pwState.method,
              phone: res.phone,
              trx: res.trx,
            }),
          });
          const data = await apiRes.json();
          if (!apiRes.ok || !data.ok) {
            pwState.step = "pay";
            renderPaywall();
            showErr(document.getElementById("pw-err"), data.msg || T("Verification failed, please try again.", "ভেরিফিকেশন ব্যর্থ হয়েছে, আবার চেষ্টা করুন।"));
            playSfx("wrong");
            return;
          }
          if (data.status === "pending") {
            state.pendingPayment = { phone: res.phone, trx: res.trx, method: pwState.method };
            saveState(true);
            pwState.step = "pending";
            renderPaywall();
            return;
          }
          pwState.generatedCode = data.code;
          playSfx("correct");
          pwState.step = "code_ready";
          renderPaywall();
          return;
        } catch (e) {
          // Fall through to offline/static fallback
        }
      }

      // Graceful Static / Offline Fallback
      pwState.generatedCode = generateUnlockCodeLocal(res.trx, res.phone);
      logPaymentToSheetFallback(pwState.method, res.phone, res.trx, pwState.generatedCode);
      setTimeout(() => {
        if (pwState.step === "verifying") {
          playSfx("correct");
          pwState.step = "code_ready";
          renderPaywall();
        }
      }, 1200);
    };
    return;
  }

  if (pwState.step === "verifying") {
    card.innerHTML = `
      <div style="text-align:center;padding:24px 8px;">
        <div class="pw-spinner"></div>
        <div class="pw-title" style="margin-top:12px;">${bi("Verifying Transaction ID...", "Transaction ID যাচাই হচ্ছে...")}</div>
        ${bip("Please wait while we check your payment.", "অনুগ্রহ করে অপেক্ষা করুন, আপনার পেমেন্ট যাচাই হচ্ছে।", "pw-sub")}
      </div>
    `;
    return;
  }

  if (pwState.step === "pending") {
    const waTxt = `আসসালামু আলাইকুম, 1000 Arabic Words অ্যাপে ৳${payAmt} পেমেন্ট করেছি।\nMethod: ${pwState.method}\nPhone: ${pwState.lastPhone}\nTrxID: ${pwState.lastTrx}\nঅনুগ্রহ করে অ্যাপ্রুভ করে দিন।`;
    card.innerHTML = `
      ${closeBtn}
      <div style="text-align:center;">
        <div style="font-size:44px;line-height:1;">⏳</div>
        <div class="pw-title" style="margin-top:6px;">${bi("Payment submitted!", "পেমেন্ট জমা হয়েছে!")}</div>
        ${bip("Your Transaction ID is with us. Once the admin approves it, tap the button below to unlock.", "অ্যাডমিন অ্যাপ্রুভ করলেই নিচের বাটনে ক্লিক করে আনলক করতে পারবেন।", "pw-sub")}
      </div>
      <div class="pw-pending-box">
        <div style="font-size:12px;font-weight:800;">TrxID: <strong>${esc(pwState.lastTrx)}</strong> • Phone: <strong>${esc(pwState.lastPhone)}</strong></div>
        <div style="font-size:12px;margin-top:6px;opacity:0.9;">${bi("Usually approved within 1–5 minutes.", "সাধারণত ১–৫ মিনিটের মধ্যে অ্যাপ্রুভ হয়।")}</div>
      </div>
      <div class="pw-err" id="pw-err"></div>
      <button class="primary-btn blue" id="pw-check-pending" style="margin-bottom:9px;">🔄 ${bi("Check approval status", "স্ট্যাটাস চেক করুন", "c")}</button>
      <a class="secondary-btn wa" style="display:block;width:100%;text-align:center;text-decoration:none;margin-bottom:9px;" href="https://wa.me/88${payNum}?text=${encodeURIComponent(waTxt)}" target="_blank" rel="noopener">💬 ${bi("WhatsApp us for faster approval", "দ্রুত অ্যাপ্রুভের জন্য WhatsApp", "c")}</a>
      <div class="pw-foot-links">
        <button class="pw-link-btn" id="pw-new-pay">${bi("Use another TrxID", "অন্য TrxID দিন")}</button>
        <button class="pw-link-btn" id="pw-has-code">${bi("Have a code?", "কোড আছে?")}</button>
      </div>
    `;
    document.getElementById("pw-close-btn").onclick = closePaywall;
    document.getElementById("pw-new-pay").onclick = () => {
      state.pendingPayment = null; saveState(true);
      pwState.step = "pay"; renderPaywall();
    };
    document.getElementById("pw-has-code").onclick = () => { pwState.step = "enter_code"; renderPaywall(); };
    document.getElementById("pw-check-pending").onclick = async () => {
      const errEl = document.getElementById("pw-err");
      try {
        const r = await fetch(`/api/payments/status?trx=${encodeURIComponent(pwState.lastTrx)}&phone=${encodeURIComponent(pwState.lastPhone)}`);
        const d = await r.json();
        if (d.ok && d.status === "approved" && d.code) {
          pwState.generatedCode = d.code;
          state.pendingPayment = null;
          saveState(true);
          playSfx("correct");
          pwState.step = "code_ready";
          renderPaywall();
        } else if (d.status === "revoked") {
          showErr(errEl, T("Payment was rejected. Enter the correct TrxID or message us on WhatsApp.", "পেমেন্টটি বাতিল (Rejected) হয়েছে। সঠিক TrxID দিন বা WhatsApp করুন।"));
          playSfx("wrong");
        } else {
          errEl.innerHTML = "⏳ " + fromT(T("Still pending. Check again shortly or message us on WhatsApp.", "এখনো পেন্ডিং আছে। একটু পর আবার চেক করুন অথবা WhatsApp-এ মেসেজ দিন।"));
          errEl.classList.add("show");
        }
      } catch (e) {
        showErr(errEl, T("Check your internet connection and try again.", "ইন্টারনেট সংযোগ চেক করে আবার চেষ্টা করুন।"));
      }
    };
    return;
  }

  if (pwState.step === "code_ready") {
    card.innerHTML = `
      ${closeBtn}
      <div style="text-align:center;">
        <div style="font-size:44px;line-height:1;">🎉</div>
        <div class="pw-title" style="margin-top:6px;">${bi("Your unlock code is ready!", "আপনার আনলক কোড তৈরি হয়েছে!")}</div>
        ${bip("Copy it or take a screenshot — on a new phone you can use it to restore lifetime access and progress.", "কোডটি কপি বা স্ক্রিনশট নিয়ে রাখুন — নতুন ফোনেও এটি দিয়ে আনলক ও প্রোগ্রেস ফিরে পাবেন।", "pw-sub")}
      </div>

      <div class="pw-code-box">
        <div class="pw-code-lbl">${bi("YOUR LIFETIME UNLOCK CODE", "আপনার আজীবন আনলক কোড")}</div>
        <div class="pw-code-str" id="gen-code-txt">${esc(pwState.generatedCode)}</div>
        <button class="pw-copy-btn green" id="pw-copy-code" style="margin-top:8px;">📋 ${bi("Copy code", "কোড কপি করুন", "c")}</button>
      </div>

      <div class="pw-field">
        <label>${bi("Paste the code below and tap Unlock:", "কোডটি নিচে বসিয়ে আনলক চাপুন:")}</label>
        <input class="pw-input" id="inp-apply-code" type="text" value="${esc(pwState.generatedCode)}" style="text-align:center;letter-spacing:1px;text-transform:uppercase;">
      </div>
      <div class="pw-err" id="pw-err"></div>
      <button class="primary-btn green" id="pw-activate-now">🚀 ${bi("Unlock all 1,000 words for life", "সব ১,০০০ শব্দ আজীবন আনলক করুন", "c")}</button>
    `;
    document.getElementById("pw-close-btn").onclick = closePaywall;
    document.getElementById("pw-copy-code").onclick = () => copyTextSafe(pwState.generatedCode, T("✓ Unlock code copied!", "✓ আনলক কোড কপি হয়েছে!"));
    document.getElementById("pw-activate-now").onclick = async () => {
      const val = document.getElementById("inp-apply-code").value.trim().toUpperCase();
      const errEl = document.getElementById("pw-err");
      if (APP_CONFIG.apiAvailable) {
        try {
          const r = await fetch("/api/codes/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ code: val, activating: true }),
          });
          const d = await r.json();
          if (d.ok) {
            applyLifetimeUnlock(val, pwState.lastTrx, pwState.method, d.progress);
            return;
          }
          showErr(errEl, d.msg || T("Invalid code!", "কোডটি সঠিক নয়!"));
          playSfx("wrong");
          return;
        } catch (e) {}
      }
      if (!isValidUnlockCodeLocal(val)) {
        showErr(errEl, T("Invalid code! Enter the code above exactly.", "কোডটি সঠিক নয়! উপরের কোডটি হুবহু বসান।"));
        playSfx("wrong");
        return;
      }
      applyLifetimeUnlock(val, pwState.lastTrx, pwState.method);
    };
    return;
  }

  if (pwState.step === "enter_code") {
    card.innerHTML = `
      ${closeBtn}
      <div class="pw-hero-badge">🔑 ${bi("Lifetime unlock code", "আজীবন আনলক কোড", "c")}</div>
      <div class="pw-title">${bi("Enter your unlock code", "আপনার আনলক কোড বসান")}</div>
      ${bip("Enter the code you got after paying, or the student code from your teacher.", "আগে পেমেন্ট করে পাওয়া কোড বা উস্তাদের দেওয়া স্টুডেন্ট কোড বসান।", "pw-sub")}
      <div class="pw-err" id="pw-err"></div>
      <div class="pw-field">
        <label>${bi("Unlock code", "আনলক কোড")}</label>
        <input class="pw-input" id="inp-existing-code" type="text" placeholder="NS-XXXX-XXXX" style="text-align:center;letter-spacing:1px;text-transform:uppercase;">
      </div>
      <button class="primary-btn" id="pw-verify-code" style="margin-bottom:10px;">🔓 ${bi("Unlock", "আনলক করুন", "c")}</button>
      <button class="secondary-btn" id="pw-back-pay" style="width:100%;">← ${bi(`Pay ৳${payAmt} instead`, `নতুন করে ৳${payAmt} পেমেন্ট`, "c")}</button>
    `;
    document.getElementById("pw-close-btn").onclick = closePaywall;
    document.getElementById("pw-back-pay").onclick = () => { pwState.step = "pay"; renderPaywall(); };
    document.getElementById("pw-verify-code").onclick = async () => {
      const val = document.getElementById("inp-existing-code").value.trim().toUpperCase();
      const errEl = document.getElementById("pw-err");
      if (!val) {
        showErr(errEl, T("Please enter a code.", "অনুগ্রহ করে একটি কোড লিখুন।"));
        playSfx("wrong");
        return;
      }
      if (APP_CONFIG.apiAvailable) {
        try {
          const r = await fetch("/api/codes/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ code: val, activating: true }),
          });
          const d = await r.json();
          if (d.ok) {
            applyLifetimeUnlock(d.code || val, "", "", d.progress);
            return;
          }
          showErr(errEl, d.msg || T("Invalid code. Please enter the correct code.", "কোডটি সঠিক নয়! দয়া করে সঠিক কোড দিন।"));
          playSfx("wrong");
          return;
        } catch (e) {}
      }
      if (!isValidUnlockCodeLocal(val)) {
        showErr(errEl, T("Invalid code. Please enter the correct code.", "কোডটি সঠিক নয়! দয়া করে সঠিক কোড দিন।"));
        playSfx("wrong");
        return;
      }
      applyLifetimeUnlock(val);
    };
  }
}

// ============================================================================
// AUDIO ENGINE (WEB AUDIO SFX + ON-DEMAND STUDIO MP3 PACKS)
// ============================================================================
let audioCtx = null;
let activeAudioEl = null;
let speechTimeout = null;
let playReqSeq = 0;

function ensureAudioCtx() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
}

function playSfx(type) {
  if (state.muted) return;
  try {
    ensureAudioCtx();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain); gain.connect(audioCtx.destination);
    if (type === "pop") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(680, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.08);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.start(now); osc.stop(now + 0.1);
    } else if (type === "correct") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.setValueAtTime(880, now + 0.09);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.start(now); osc.stop(now + 0.3);
    } else if (type === "wrong") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.linearRampToValueAtTime(160, now + 0.18);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.start(now); osc.stop(now + 0.22);
    }
  } catch (e) {}
}

function stopVoice() {
  playReqSeq++;
  if (speechTimeout) { clearTimeout(speechTimeout); speechTimeout = null; }
  if (activeAudioEl) { try { activeAudioEl.pause(); activeAudioEl.currentTime = 0; } catch (e) {} activeAudioEl = null; }
  if (window.speechSynthesis) { try { window.speechSynthesis.cancel(); } catch (e) {} }
}

async function playWordBilingual(word, onDone) {
  if (state.muted) { if (onDone) onDone(); return; }
  stopVoice();
  const mySeq = playReqSeq;

  const epId = word.epId || state.selectedEpisode;
  const audioKey = word.key || word.id;
  const pack = await preloadEpisodeAudio(epId);
  if (mySeq !== playReqSeq) return; // Superseded by a newer tap

  const arClip = audioKey && pack[audioKey + "_ar"];
  const enClip = audioKey && pack[audioKey + "_en"];
  if (arClip && enClip) {
    const a1 = new Audio(arClip);
    activeAudioEl = a1;
    a1.onended = () => {
      if (mySeq !== playReqSeq) return;
      speechTimeout = setTimeout(() => {
        if (mySeq !== playReqSeq) return;
        const a2 = new Audio(enClip);
        activeAudioEl = a2;
        a2.onended = () => { if (onDone) onDone(); };
        a2.onerror = () => { if (onDone) onDone(); };
        a2.play().catch(() => { if (onDone) onDone(); });
      }, 200);
    };
    a1.onerror = () => { if (onDone) onDone(); };
    a1.play().catch(() => { if (onDone) onDone(); });
  } else if (onDone) {
    onDone();
  }
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById("toast");
  el.innerHTML = fromT(msg);
  el.classList.add("show");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

function getAllWords(levelFilter = "all", episodeId = null) {
  if (episodeId && EPISODES[episodeId]) {
    const ep = EPISODES[episodeId];
    return ep.words.map(w => ({ ...w, epId: ep.id, epEn: ep.en, epBn: ep.bn, epLevel: ep.level }));
  }
  let list = [];
  Object.values(EPISODES).forEach(ep => {
    if (levelFilter === "all" || String(ep.level) === String(levelFilter)) {
      ep.words.forEach(w => list.push({ ...w, epId: ep.id, epEn: ep.en, epBn: ep.bn, epLevel: ep.level }));
    }
  });
  return list;
}

function countLearnedInLevel(lvlId) {
  let n = 0;
  Object.values(EPISODES).forEach(ep => {
    if (ep.level === lvlId) ep.words.forEach(w => { if (state.learned[w.id]) n++; });
  });
  return n;
}

const ICON_BOOK_SVG = `<svg class="hdr-svg" viewBox="0 0 24 24" fill="none" aria-hidden="true">
  <defs>
    <linearGradient id="bkCov" x1="2" y1="4" x2="22" y2="20" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#38BDF8"/>
      <stop offset="100%" stop-color="#0284C7"/>
    </linearGradient>
    <linearGradient id="bkPg" x1="4" y1="5" x2="20" y2="18" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FFFDF5"/>
      <stop offset="100%" stop-color="#E0F2FE"/>
    </linearGradient>
  </defs>
  <rect x="2" y="5" width="20" height="15" rx="3.5" fill="url(#bkCov)"/>
  <path d="M12 6.2C9.8 4.8 6.8 4.6 4.2 5.4V17.4C6.8 16.6 9.8 16.9 12 18.4C14.2 16.9 17.2 16.6 19.8 17.4V5.4C17.2 4.6 14.2 4.8 12 6.2Z" fill="url(#bkPg)" stroke="#0369A1" stroke-width="1.2" stroke-linejoin="round"/>
  <line x1="12" y1="6.4" x2="12" y2="18.2" stroke="#7DD3FC" stroke-width="1.3"/>
  <path d="M15.2 5.2H17.6V10.6L16.4 9.5L15.2 10.6V5.2Z" fill="#F97316"/>
  <path d="M6.4 9.2H9.8M6.4 12.1H9.4" stroke="#38BDF8" stroke-width="1.3" stroke-linecap="round"/>
</svg>`;

const ICON_STAR_SVG = `<svg class="hdr-svg" viewBox="0 0 24 24" fill="none" aria-hidden="true">
  <defs>
    <linearGradient id="stG" x1="12" y1="2" x2="12" y2="22" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FDE047"/>
      <stop offset="100%" stop-color="#F59E0B"/>
    </linearGradient>
  </defs>
  <path d="M12 2.4L14.85 8.18L21.22 9.11L16.61 13.6L17.7 19.95L12 16.95L6.3 19.95L7.39 13.6L2.78 9.11L9.15 8.18L12 2.4Z" fill="url(#stG)" stroke="#D97706" stroke-width="1.3" stroke-linejoin="round"/>
</svg>`;

const ICON_SOUND_ON_SVG = `<svg class="hdr-svg" viewBox="0 0 24 24" fill="none" aria-hidden="true">
  <defs>
    <linearGradient id="spOn" x1="3" y1="6" x2="14" y2="18" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#10B981"/>
      <stop offset="100%" stop-color="#047857"/>
    </linearGradient>
  </defs>
  <path d="M4.5 9.2H7.6L12.4 5.3C13.1 4.7 14 5.2 14 6.1V17.9C14 18.8 13.1 19.3 12.4 18.7L7.6 14.8H4.5C3.7 14.8 3 14.1 3 13.3V10.7C3 9.9 3.7 9.2 4.5 9.2Z" fill="url(#spOn)"/>
  <path d="M16.6 8.8C17.8 10 17.8 14 16.6 15.2" stroke="#059669" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M19.2 6.3C21.6 8.8 21.6 15.2 19.2 17.7" stroke="#34D399" stroke-width="2.2" stroke-linecap="round"/>
</svg>`;

const ICON_SOUND_OFF_SVG = `<svg class="hdr-svg" viewBox="0 0 24 24" fill="none" aria-hidden="true">
  <path d="M4.5 9.2H7.6L12.4 5.3C13.1 4.7 14 5.2 14 6.1V17.9C14 18.8 13.1 19.3 12.4 18.7L7.6 14.8H4.5C3.7 14.8 3 14.1 3 13.3V10.7C3 9.9 3.7 9.2 4.5 9.2Z" fill="#EF4444"/>
  <path d="M16.5 9.5L21 14M21 9.5L16.5 14" stroke="#DC2626" stroke-width="2.3" stroke-linecap="round"/>
</svg>`;

function updateHeaderStats() {
  const learnedCount = Object.keys(state.learned).length;
  document.getElementById("hdr-words").innerHTML = `${ICON_BOOK_SVG}<span>${learnedCount} / 1,000</span>`;
  document.getElementById("hdr-stars").innerHTML = `${ICON_STAR_SVG}<span>${state.stars}</span>`;
  const muteBtn = document.getElementById("btn-mute");
  muteBtn.innerHTML = state.muted ? ICON_SOUND_OFF_SVG : ICON_SOUND_ON_SVG;
  muteBtn.classList.toggle("muted-btn", state.muted);
}

let quizTimerId = null;
function clearQuizTimer() {
  if (quizTimerId) { clearInterval(quizTimerId); quizTimerId = null; }
}

// ============================================================================
// RENDERERS
// ============================================================================
function render() {
  clearQuizTimer();
  updateHeaderStats();

  const shell = document.getElementById("app-shell");
  const hdr = document.getElementById("app-header");
  const nav = document.getElementById("bottom-nav");
  const main = document.getElementById("main-view");

  const isFullBoard = (state.tab === "board" || state.tab === "quiz_play");
  shell.classList.toggle("fullscreen-board", isFullBoard);
  hdr.style.display = isFullBoard ? "none" : "flex";
  nav.style.display = isFullBoard ? "none" : "flex";

  document.querySelectorAll(".nav-tab").forEach(btn => {
    const t = btn.dataset.tab;
    const isAct = (t === state.tab) || (t === "home" && state.tab === "level") || (t === "quiz" && state.tab === "quiz_result");
    btn.classList.toggle("active", isAct);
  });

  if (state.tab === "home") renderHome(main);
  else if (state.tab === "level") renderLevel(main);
  else if (state.tab === "board") renderBoard(main);
  else if (state.tab === "quiz") renderQuizSetup(main);
  else if (state.tab === "quiz_play") renderQuizPlay(main);
  else if (state.tab === "quiz_result") renderQuizResult(main);
  else if (state.tab === "progress") renderProgress(main);
  window.scrollTo(0, 0);
}

function renderHome(main) {
  const learnedCount = Object.keys(state.learned).length;
  const pct = Math.min(100, Math.round((learnedCount / 1000) * 100));
  const payAmt = APP_CONFIG.payAmount;
  main.innerHTML = `
    <div class="hero-card">
      <span class="hero-sparkle s1">✨</span>
      <span class="hero-sparkle s2">🌟</span>
      <img class="hero-logo" src="/assets/icon-192.png" alt="@NS" width="64" height="64">
      <div class="hero-ar ar">أَلْفُ كَلِمَةٍ عَرَبِيَّةٍ لِلْأَطْفَال</div>
      <div class="hero-en-pill">${bi("1,000 Arabic Words for Kids", "শিশুদের জন্য ১,০০০ আরবি শব্দ", "c")}</div>
      ${bip("Tap the pictures to hear Arabic + English, then beat the timed quizzes!", "ছবিতে ট্যাপ করে আরবি ও ইংরেজি শুনুন, তারপর টাইমড কুইজ খেলুন!", "hero-sub")}
      <div class="hero-progress"><div class="hero-progress-fill" style="width:${Math.max(pct, 4)}%"></div></div>
      <div class="hero-meta">${bi(`🌟 ${learnedCount} of 1,000 mastered • ${pct}%`, `${bnum(learnedCount)}টি শেখা • ${bnum(pct)}% সম্পন্ন`)}</div>
    </div>

    ${!state.unlocked ? `
      <div class="unlock-banner" id="home-unlock-banner">
        <div class="unlock-banner-txt">
          <div class="unlock-banner-title">🔓 ${bi(`Unlock 1,000 words for just ৳${payAmt}!`, `মাত্র ৳${payAmt}-এ ১,০০০ শব্দ আনলক!`)}</div>
          <div class="unlock-banner-sub">${bi("EP 01 free • 124 more episodes for life", "EP 01 ফ্রি • বাকি ১২৪টি আজীবন")}</div>
        </div>
        <button class="unlock-banner-cta" type="button">${bi(`৳${payAmt}`, "আনলক", "c")}</button>
      </div>
    ` : `
      <div class="pro-active-banner">
        <span>✅ ${bi("Lifetime Pro unlocked — all 1,000 words open!", "লাইফটাইম প্রো আনলকড — সব শব্দ ওপেন!")}</span>
        <span class="pro-code">${esc(state.unlockCode || "LIFETIME")}</span>
      </div>
    `}

    <div class="section-title">
      <span>🌈 ${bi("Choose a level", "লেভেল বাছাই করুন")}</span>
      <button class="quick-play-btn" id="quick-ep1-btn">▶ ${bi("Free EP 01", "ফ্রি EP 01", "c")}</button>
    </div>
    <div class="levels-grid">
      ${LEVELS.map(lv => {
        const lCount = countLearnedInLevel(lv.id);
        const lPct = Math.round((lCount / 200) * 100);
        return `
          <div class="level-card" data-level="${lv.id}" style="background:${lv.bg};--lc:${lv.color};--lip:${lv.lip};">
            <div class="level-top">
              <span class="level-badge" style="background:${lv.color};">${bi(`LEVEL ${lv.id}`, `লেভেল ${bnum(lv.id)}`, "c")}</span>
              <div class="level-icon-medallion">${lv.icon}</div>
            </div>
            <div class="level-titles">
              <div class="level-name">${bi(lv.name, lv.bn)}</div>
              <div class="level-ar ar" style="color:${lv.color};">${lv.ar}</div>
            </div>
            ${bip(lv.desc, lv.descBn, "level-desc")}
            <div class="level-bar"><div class="level-bar-fill" style="width:${Math.max(lPct, lCount > 0 ? 5 : 0)}%;background:${lv.color};"></div></div>
            <div class="level-foot">
              <span class="level-pill-tag">EP ${String(lv.epStart).padStart(2,'0')}–${lv.epEnd}</span>
              ${!state.unlocked ? (lv.id === 1
                ? `<span class="level-free-tag">${bi("EP 01 FREE", "ফ্রি", "c")}</span>`
                : `<span class="level-lock-tag">🔒 ${bi(`৳${payAmt} unlock`, "আনলক", "c")}</span>`)
              : `<span class="level-pill-tag" style="color:${lv.color};">${bi(`${lCount} / 200 words`, `${bnum(lCount)} / ২০০ শব্দ`, "c")}</span>`}
            </div>
          </div>
        `;
      }).join("")}
    </div>
  `;

  const unlockBanner = document.getElementById("home-unlock-banner");
  if (unlockBanner) {
    unlockBanner.addEventListener("click", () => {
      playSfx("pop");
      openPaywall("pay");
    });
  }
  document.getElementById("quick-ep1-btn").addEventListener("click", () => {
    playSfx("pop");
    state.selectedLevel = 1; state.selectedEpisode = 1; state.tab = "board"; render();
  });
  main.querySelectorAll(".level-card").forEach(card => {
    card.addEventListener("click", () => {
      playSfx("pop");
      state.selectedLevel = Number(card.dataset.level);
      state.tab = "level";
      render();
    });
  });
}

function renderLevel(main) {
  const lv = LEVELS.find(l => l.id === state.selectedLevel) || LEVELS[0];
  const payAmt = APP_CONFIG.payAmount;
  let cards = [];
  let palIdx = 0;
  for (let epNum = lv.epStart; epNum <= lv.epEnd; epNum++) {
    const ep = EPISODES[epNum];
    if (ep) {
      const pal = EP_PALETTES[palIdx % EP_PALETTES.length];
      palIdx++;
      const doneCount = ep.words.filter(w => state.learned[w.id]).length;
      const starStr = doneCount === 8 ? "⭐⭐⭐" : doneCount >= 4 ? "⭐⭐☆" : doneCount >= 1 ? "⭐☆☆" : "☆☆☆";
      const use3dCar = ep.id === 1;
      const unlocked = isEpisodeUnlocked(ep.id);
      const nn = String(ep.id).padStart(2, '0');
      const badgeTxt = unlocked
        ? (ep.id === 1 && !state.unlocked ? bi(`EP ${nn}`, "ফ্রি", "c") : bi(`EP ${nn}`, "খেলুন", "c"))
        : `🔒 ${bi(`EP ${nn}`, `৳${payAmt}`, "c")}`;
      const badgeBg = unlocked ? (ep.id === 1 && !state.unlocked ? "#16A34A" : pal.badge) : "#64748B";
      cards.push(`
        <div class="ep-card ${unlocked ? 'playable' : 'locked-ep'}" data-ep="${ep.id}" data-ep-title="${esc(ep.en)}" data-ep-bn="${esc(ep.bn || '')}" style="background:${pal.bg};--lip:${pal.lip};">
          <span class="ep-num" style="background:${badgeBg};">${badgeTxt}</span>
          <div class="ep-medallion">
            ${use3dCar ? `<img src="/assets/images/car.webp" alt="${esc(ep.en)}">` : `<div class="ep-emoji">${ep.icon}</div>`}
            ${!unlocked ? `<div class="ep-lock-badge">🔒</div>` : ''}
          </div>
          <div class="ep-ar ar">${ep.ar}</div>
          <div class="ep-bi">${bi(esc(ep.en), esc(ep.bn || ""), "g")}</div>
          <div class="ep-stars-pill">${unlocked ? `${starStr} ${doneCount}/8` : bi(`🔒 ৳${payAmt} lifetime`, `৳${payAmt} আজীবন`, "c")}</div>
        </div>
      `);
    }
  }

  main.innerHTML = `
    <div class="level-banner" style="background:${lv.bg};--lip:${lv.lip};">
      <button class="back-btn" id="btn-back-home">← ${bi("Levels", "লেভেল", "c")}</button>
      <div class="level-banner-info">
        <div>
          <div class="lb-name">${bi(lv.name, lv.bn)}</div>
          <div class="ar lb-ar" style="color:${lv.color};">${lv.ar}</div>
        </div>
        <div class="level-icon-medallion" style="width:46px;height:46px;font-size:26px;">${lv.icon}</div>
      </div>
    </div>
    <div class="episodes-grid">${cards.join("")}</div>
  `;

  document.getElementById("btn-back-home").addEventListener("click", () => {
    state.tab = "home"; render();
  });
  main.querySelectorAll(".ep-card.playable").forEach(el => {
    el.addEventListener("click", () => {
      playSfx("pop");
      state.selectedEpisode = Number(el.dataset.ep);
      state.tab = "board";
      render();
    });
  });
  main.querySelectorAll(".ep-card.locked-ep").forEach(el => {
    el.addEventListener("click", () => {
      playSfx("pop");
      const nn = String(el.dataset.ep).padStart(2, '0');
      openPaywall("pay", T(
        `Pay ৳${payAmt} once (lifetime access) to unlock Episode ${nn} (${el.dataset.epTitle}).`,
        `Episode ${nn} (${el.dataset.epBn}) আনলক করতে মাত্র ৳${payAmt} (আজীবন এক্সেস) পেমেন্ট করুন!`));
    });
  });
}

function renderBoard(main) {
  if (!isEpisodeUnlocked(state.selectedEpisode)) {
    state.tab = "level";
    render();
    openPaywall("pay");
    return;
  }
  const ep = EPISODES[state.selectedEpisode] || EPISODES[1];
  const doneCount = ep.words.filter(w => state.learned[w.id]).length;
  const audioLoaded = epAudioCache.has(ep.id);

  main.innerHTML = `
    <div class="board-header">
      <button class="back-btn" id="btn-back-ep">← ${bi("Episodes", "এপিসোড", "c")}</button>
      <div class="header-stats">
        <div class="stat-chip" id="board-count">✓ ${doneCount} / ${ep.words.length}</div>
        <button class="icon-btn quiz-go" id="btn-ep-quiz">🏆 ${bi("Quiz", "কুইজ", "c")}</button>
      </div>
    </div>

    <div class="board-title-wrap">
      <div class="board-ar-title ar">${ep.ar}</div>
      <div class="board-en-pill">${bi(esc(ep.en), esc(ep.bn || ""), "c")}</div>
      ${!audioLoaded ? `<div id="ep-audio-badge"><span class="audio-loading-badge">🎙️ ${bi("Loading studio audio...", "অডিও লোড হচ্ছে...", "c")}</span></div>` : ""}
    </div>

    <div class="vocab-grid" id="vocab-grid">
      ${ep.words.map(w => {
        const imgUrl = getImageUrl(w.key);
        const isLearned = !!state.learned[w.id];
        return `
          <div class="v-card ${isLearned ? 'learned' : ''}" data-wid="${w.id}" style="background:${w.bg};">
            <div class="v-check">✓</div>
            <div class="v-art">
              ${imgUrl ? `<img src="${imgUrl}" alt="${esc(w.en)}" draggable="false">` : `<div class="big-emoji">${w.emoji}</div>`}
            </div>
            <div class="v-pill" style="background:${w.pill};">
              <span class="v-pill-inner ar">${w.ar}</span>
            </div>
            <div class="v-trans"><span class="en">${esc(w.en)}</span><span class="bn">${esc(w.bn || "")}</span></div>
          </div>
        `;
      }).join("")}
    </div>
  `;

  // Preload this episode's audio pack immediately!
  preloadEpisodeAudio(ep.id).then(() => {
    const b = document.getElementById("ep-audio-badge");
    if (b) b.remove();
  });

  document.getElementById("btn-back-ep").addEventListener("click", () => {
    stopVoice();
    state.tab = "level";
    render();
  });
  document.getElementById("btn-ep-quiz").addEventListener("click", () => {
    stopVoice();
    startQuiz({ levelFilter: String(ep.level), count: ep.words.length, seconds: 8, episodeId: ep.id });
  });

  const grid = document.getElementById("vocab-grid");
  grid.querySelectorAll(".v-card").forEach(cardEl => {
    cardEl.addEventListener("click", () => {
      const wid = cardEl.dataset.wid;
      const word = ep.words.find(x => x.id === wid);
      if (!word) return;

      grid.querySelectorAll(".v-card").forEach(c => {
        c.classList.remove("active-pop");
        c.style.borderColor = "";
      });
      cardEl.classList.add("active-pop");
      cardEl.style.borderColor = word.color;

      const rip = document.createElement("div");
      rip.className = "tap-ripple";
      rip.style.borderColor = word.color;
      cardEl.appendChild(rip);
      setTimeout(() => rip.remove(), 580);

      playSfx("pop");

      if (!state.learned[word.id]) {
        state.learned[word.id] = true;
        state.stars += 1;
        saveState();
        cardEl.classList.add("learned");
        const newDone = ep.words.filter(x => state.learned[x.id]).length;
        document.getElementById("board-count").textContent = `✓ ${newDone} / ${ep.words.length}`;
        if (newDone === ep.words.length) {
          state.stars += 5;
          saveState();
          showToast(T("🎉 Episode complete! +5 bonus stars!", "এপিসোড সম্পন্ন! +৫ বোনাস তারা!"));
          if (ep.id === 1 && !state.unlocked) {
            state.ep1PromptShown = true;
            saveState();
            setTimeout(() => {
              if (!state.unlocked) openPaywall("promo");
            }, 1900);
          }
        }
      }

      playWordBilingual({ ...word, epId: ep.id }, () => {
        setTimeout(() => {
          cardEl.classList.remove("active-pop");
          cardEl.style.borderColor = "";
        }, 350);
      });
    });
  });
}

// ============================================================================
// TIMED QUIZ CHALLENGE
// ============================================================================
function renderQuizSetup(main) {
  const cfg = state.quizCfg;
  const isFree = !state.unlocked;
  const payAmt = APP_CONFIG.payAmount;
  const poolSize = isFree ? 8 : getAllWords(cfg.levelFilter).length;
  main.innerHTML = `
    <div class="quiz-panel">
      <div class="quiz-head">
        <div style="font-size:38px;">🏆</div>
        <div class="qh-title">${bi("Timed Quiz Challenge", "টাইমড কুইজ চ্যালেঞ্জ", "c")}</div>
        <div class="ar qh-ar">تَحَدِّي الْكَلِمَات</div>
        ${bip("See the picture, beat the timer and tap the right Arabic word!", "ছবি দেখুন, সময়ের আগে সঠিক আরবি শব্দে ট্যাপ করুন!", "qh-sub")}
      </div>

      ${isFree ? `
        <div class="unlock-banner" id="quiz-unlock-banner" style="margin-bottom:14px;">
          <div class="unlock-banner-txt">
            <div class="unlock-banner-title">🎁 ${bi("Free preview: EP 01 (8-word quiz)", "ফ্রি প্রিভিউ: EP 01 (৮ শব্দের কুইজ)")}</div>
            <div class="unlock-banner-sub">${bi(`Unlock 50–200 word quizzes for ৳${payAmt}!`, `৫০–২০০ শব্দের কুইজ আনলক করুন ৳${payAmt}-এ!`)}</div>
          </div>
          <button class="unlock-banner-cta" type="button">${bi(`৳${payAmt}`, "আনলক", "c")}</button>
        </div>
      ` : ''}

      <div class="q-step">${bi("1. Level scope", "১. লেভেল বাছাই")}</div>
      <div class="option-row" id="q-levels">
        ${isFree ? `
          <button class="chip-btn selected" data-lv="ep1">${bi("EP 01 free (8 words)", "EP 01 ফ্রি (৮ শব্দ)", "c")}</button>
          <button class="chip-btn locked-chip" data-locked="1">🔒 ${bi("All levels", "সব লেভেল", "c")}</button>
          ${LEVELS.map(l => `<button class="chip-btn locked-chip" data-locked="1">🔒 ${bi(`Level ${l.id}`, `লেভেল ${bnum(l.id)}`, "c")}</button>`).join("")}
        ` : `
          <button class="chip-btn ${cfg.levelFilter === 'all' ? 'selected' : ''}" data-lv="all">${bi("All levels", "সব লেভেল", "c")}</button>
          ${LEVELS.map(l => `<button class="chip-btn ${String(cfg.levelFilter) === String(l.id) ? 'selected' : ''}" data-lv="${l.id}">${bi(`Level ${l.id}`, `লেভেল ${bnum(l.id)}`, "c")}</button>`).join("")}
        `}
      </div>

      <div class="q-step">${bi("2. Challenge size", "২. কতগুলো শব্দ")}</div>
      <div class="option-row" id="q-counts">
        ${[8, 50, 100, 150, 200].map(c => {
          const lockCnt = isFree && c > 8;
          return `<button class="chip-btn ${lockCnt ? 'locked-chip' : (cfg.count === c || (isFree && c === 8) ? 'selected' : '')}" data-cnt="${c}" ${lockCnt ? 'data-locked="1"' : ''}>${lockCnt ? '🔒 ' : ''}${bi(`${c} words`, `${bnum(c)} শব্দ`, "c")}</button>`;
        }).join("")}
      </div>

      <div class="q-step">${bi("3. Timer per picture", "৩. প্রতি ছবির সময়")}</div>
      <div class="option-row" id="q-secs">
        ${[[12, "Relaxed", "আরামে"], [8, "Standard", "সাধারণ"], [5, "Fast", "দ্রুত"]].map(([s, en, bn]) => `
          <button class="chip-btn ${cfg.seconds === s ? 'selected' : ''}" data-sec="${s}">${bi(`${en} (${s}s)`, `${bn} (${bnum(s)} সে.)`, "c")}</button>
        `).join("")}
      </div>

      ${isFree
        ? bip("EP 01 (Means of Transportation) — 8 free words are ready for the quiz!", "EP 01 (যানবাহন) — কুইজের জন্য ৮টি ফ্রি শব্দ প্রস্তুত!", "q-note")
        : bip(`${poolSize} live words in this scope${cfg.count > poolSize ? ` (the marathon repeats all ${poolSize} words)` : ""}.`, `এই স্কোপে ${bnum(poolSize)}টি শব্দ আছে${cfg.count > poolSize ? ` (ম্যারাথনে সব ${bnum(poolSize)}টি শব্দ ঘুরে আসবে)` : ""}।`, "q-note")}

      <button class="primary-btn" id="btn-start-quiz">🚀 ${isFree
        ? bi("Start free EP 01 quiz (8 words)", "ফ্রি EP 01 কুইজ শুরু (৮ শব্দ)", "c")
        : bi(`Start ${cfg.count}-word challenge`, `${bnum(cfg.count)} শব্দের চ্যালেঞ্জ শুরু`, "c")}</button>
    </div>
  `;

  const qBanner = document.getElementById("quiz-unlock-banner");
  if (qBanner) qBanner.addEventListener("click", () => { playSfx("pop"); openPaywall("pay"); });

  main.querySelectorAll("[data-locked='1']").forEach(b => b.addEventListener("click", () => {
    playSfx("pop");
    openPaywall("pay", T(
      `Pay ৳${payAmt} once (lifetime access) to unlock all levels and 50–200 word quizzes!`,
      `সব লেভেল ও ৫০–২০০ শব্দের বড় কুইজ আনলক করতে মাত্র ৳${payAmt} (আজীবন এক্সেস) পেমেন্ট করুন!`));
  }));

  if (!isFree) {
    main.querySelectorAll("#q-levels .chip-btn").forEach(b => b.addEventListener("click", () => {
      state.quizCfg.levelFilter = b.dataset.lv; render();
    }));
    main.querySelectorAll("#q-counts .chip-btn").forEach(b => b.addEventListener("click", () => {
      state.quizCfg.count = Number(b.dataset.cnt); render();
    }));
  }
  main.querySelectorAll("#q-secs .chip-btn").forEach(b => b.addEventListener("click", () => {
    state.quizCfg.seconds = Number(b.dataset.sec); render();
  }));
  document.getElementById("btn-start-quiz").addEventListener("click", () => {
    playSfx("pop");
    if (isFree) {
      startQuiz({ levelFilter: "1", count: 8, seconds: state.quizCfg.seconds, episodeId: 1 });
    } else {
      startQuiz({ ...state.quizCfg, episodeId: null });
    }
  });
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function startQuiz(cfg, customWords = null) {
  let pool = customWords || getAllWords(cfg.levelFilter, cfg.episodeId);
  if (pool.length < 4) pool = getAllWords("all");
  const allPool = getAllWords("all");

  let questions = [];
  while (questions.length < cfg.count) {
    questions = questions.concat(shuffle(pool));
  }
  questions = questions.slice(0, cfg.count);

  // Preload first 3 questions' episode audio packs silently
  questions.slice(0, 3).forEach(q => { if (q.epId) preloadEpisodeAudio(q.epId); });

  state.quizRun = {
    cfg,
    allPool,
    questions,
    idx: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    missed: [],
    locked: false,
    startedAt: Date.now(),
  };
  state.tab = "quiz_play";
  render();
}

function renderQuizPlay(main) {
  const run = state.quizRun;
  if (!run || run.idx >= run.questions.length) {
    finishQuiz();
    return;
  }
  const target = run.questions[run.idx];
  // Preload upcoming 2 questions' audio silently
  for (let k = 0; k <= 2; k++) {
    const q = run.questions[run.idx + k];
    if (q && q.epId) preloadEpisodeAudio(q.epId);
  }

  const safePool = run.allPool.filter(w =>
    w.id !== target.id &&
    w.ar !== target.ar &&
    w.en.toLowerCase() !== target.en.toLowerCase() &&
    (!target.emoji || w.emoji !== target.emoji)
  );
  const sameLevel = safePool.filter(w => w.epLevel === target.epLevel);
  const dPool = sameLevel.length >= 3 ? sameLevel : safePool;
  const distractors = shuffle(dPool).slice(0, 3);
  const choices = shuffle([target, ...distractors]);
  const imgUrl = getImageUrl(target.key);

  main.innerHTML = `
    <div class="board-header">
      <button class="back-btn" id="btn-quit-quiz">✕ ${bi("Quit", "বাদ দিন", "c")}</button>
      <div class="header-stats">
        <div class="stat-chip">${run.idx + 1} / ${run.questions.length}</div>
        <div class="stat-chip" style="color:#EA580C;">🔥 ${run.streak}</div>
        <div class="stat-chip" style="color:#16A34A;">✓ ${run.score}</div>
      </div>
    </div>

    <div class="quiz-panel" style="margin:8px 12px;">
      <div class="q-prompt">
        <span>${bi("Tap the matching Arabic word!", "মিল থাকা আরবি শব্দে ট্যাপ করুন!")}</span>
        <span id="q-timer-text">${run.cfg.seconds}s</span>
      </div>
      <div class="timer-track"><div class="timer-fill" id="q-timer-fill" style="width:100%;"></div></div>

      <div class="quiz-stage-img">
        ${target.epEn ? `<div class="quiz-cat-tag">${bi(esc(target.epEn), esc(target.epBn || ""), "c")}</div>` : ''}
        ${imgUrl ? `<img src="${imgUrl}" alt="${esc(target.en)}" draggable="false">` : `<div class="big-emoji">${target.emoji}</div>`}
        <div class="quiz-en-clue">${bi(esc(target.en), esc(target.bn || ""), "c")}</div>
      </div>

      <div class="quiz-choices" id="quiz-choices">
        ${choices.map(c => `<button class="choice-btn ar" data-wid="${c.id}">${c.ar}</button>`).join("")}
      </div>
    </div>
  `;

  document.getElementById("btn-quit-quiz").addEventListener("click", () => {
    clearQuizTimer(); stopVoice();
    state.tab = "quiz"; render();
  });

  run.locked = false;
  let timeLeft = run.cfg.seconds * 1000;
  const totalMs = timeLeft;

  const handleAnswer = (pickedId, btnEl) => {
    if (run.locked) return;
    run.locked = true;
    clearQuizTimer();

    const correctBtn = main.querySelector(`.choice-btn[data-wid="${target.id}"]`);
    if (pickedId === target.id) {
      run.score++;
      run.streak++;
      if (run.streak > run.bestStreak) run.bestStreak = run.streak;
      if (btnEl) btnEl.classList.add("correct");
      playSfx("correct");
    } else {
      run.streak = 0;
      if (!run.missed.some(m => m.id === target.id)) run.missed.push(target);
      if (btnEl) btnEl.classList.add("wrong");
      if (correctBtn) correctBtn.classList.add("correct");
      playSfx("wrong");
    }

    playWordBilingual(target, () => {});
    setTimeout(() => {
      if (state.tab !== "quiz_play") return;
      run.idx++;
      if (run.idx >= run.questions.length) finishQuiz();
      else renderQuizPlay(main);
    }, 1150);
  };

  main.querySelectorAll(".choice-btn").forEach(btn => {
    btn.addEventListener("click", () => handleAnswer(btn.dataset.wid, btn));
  });

  clearQuizTimer();
  quizTimerId = setInterval(() => {
    timeLeft -= 100;
    const pct = Math.max(0, (timeLeft / totalMs) * 100);
    const fill = document.getElementById("q-timer-fill");
    const txt = document.getElementById("q-timer-text");
    if (fill) fill.style.width = pct + "%";
    if (txt) txt.textContent = Math.max(0, Math.ceil(timeLeft / 1000)) + "s";
    if (timeLeft <= 0) handleAnswer(null, null);
  }, 100);
}

function finishQuiz() {
  clearQuizTimer();
  const run = state.quizRun;
  const acc = Math.round((run.score / run.questions.length) * 100);
  const earnedStars = acc >= 90 ? 10 : acc >= 70 ? 6 : acc >= 50 ? 3 : 1;
  state.stars += earnedStars;
  state.quizHistory.unshift({
    date: new Date().toLocaleDateString(),
    count: run.questions.length,
    score: run.score,
    acc,
  });
  saveState();
  state.tab = "quiz_result";
  render();
}

function renderQuizResult(main) {
  const run = state.quizRun;
  const acc = Math.round((run.score / run.questions.length) * 100);
  const trophy = acc >= 85 ? "🏆" : acc >= 60 ? "🥈" : "🌟";
  const payAmt = APP_CONFIG.payAmount;

  main.innerHTML = `
    <div class="quiz-panel" style="text-align:center;">
      <div style="font-size:64px;line-height:1.1;">${trophy}</div>
      <div class="qr-title">${bi("Challenge complete!", "চ্যালেঞ্জ সম্পন্ন!", "c")}</div>
      <div class="ar qr-ar">أَحْسَنْتَ يَا بَطَل!</div>

      <div class="qr-stats">
        <div class="qr-stat" style="background:#EFF6FF;">
          <div class="qr-num" style="color:#2563EB;">${run.score}/${run.questions.length}</div>
          <div class="qr-lbl">${bi("SCORE", "স্কোর", "c")}</div>
        </div>
        <div class="qr-stat" style="background:#ECFDF5;">
          <div class="qr-num" style="color:#16A34A;">${acc}%</div>
          <div class="qr-lbl">${bi("ACCURACY", "সঠিকতা", "c")}</div>
        </div>
        <div class="qr-stat" style="background:#FFFBEB;">
          <div class="qr-num" style="color:#D97706;">🔥 ${run.bestStreak}</div>
          <div class="qr-lbl">${bi("BEST STREAK", "সেরা ধারা", "c")}</div>
        </div>
      </div>

      ${run.missed.length > 0 ? `
        <button class="primary-btn blue" id="btn-retry-missed" style="margin-bottom:10px;">
          🔁 ${bi(`Practice ${run.missed.length} missed words`, `${bnum(run.missed.length)}টি ভুল শব্দ অনুশীলন`, "c")}
        </button>
      ` : ''}
      ${!state.unlocked ? `
        <button class="primary-btn gold" id="btn-quiz-unlock" style="margin-bottom:10px;">
          🔓 ${bi(`Unlock the other 1,000 words for ৳${payAmt}`, `মাত্র ৳${payAmt}-এ বাকি ১,০০০ শব্দ আনলক`, "c")}
        </button>
      ` : ''}
      <button class="primary-btn" id="btn-play-again" style="margin-bottom:10px;">▶ ${bi("Play again", "আবার খেলুন", "c")}</button>
      <button class="secondary-btn" id="btn-go-home" style="width:100%;">🏠 ${bi("Back to levels", "লেভেলে ফিরুন", "c")}</button>
    </div>
  `;

  const retryBtn = document.getElementById("btn-retry-missed");
  if (retryBtn) {
    retryBtn.addEventListener("click", () => {
      startQuiz({ ...run.cfg, count: run.missed.length }, run.missed);
    });
  }
  const qUnlockBtn = document.getElementById("btn-quiz-unlock");
  if (qUnlockBtn) qUnlockBtn.addEventListener("click", () => { playSfx("pop"); openPaywall("pay"); });
  document.getElementById("btn-play-again").addEventListener("click", () => startQuiz(run.cfg));
  document.getElementById("btn-go-home").addEventListener("click", () => { state.tab = "home"; render(); });
}

function renderProgress(main) {
  const learnedCount = Object.keys(state.learned).length;
  const payAmt = APP_CONFIG.payAmount;
  main.innerHTML = `
    <div class="quiz-panel">
      <div style="text-align:center;margin-bottom:16px;">
        <div style="font-size:48px;">⭐</div>
        <div class="pg-stars">${bi(`${state.stars} total stars`, `${bnum(state.stars)}টি মোট তারা`, "c")}</div>
        <div class="pg-sub">${bi(`${learnedCount} / 1,000 words learned`, `${bnum(learnedCount)} / ১,০০০ শব্দ শেখা`, "c")}</div>
        ${state.unlocked && APP_CONFIG.apiAvailable ? `<div class="cloud-sync-pill">☁️ ${state.cloudSyncStatus === 'syncing' ? bi("Cloud backup: syncing...", "ক্লাউড ব্যাকআপ: সিংক হচ্ছে", "c") : bi("Cloud backup: active", "ক্লাউড ব্যাকআপ: চালু", "c")}</div>` : ''}
      </div>

      <div class="q-step">${bi("Recent quizzes", "সাম্প্রতিক কুইজ")}</div>
      ${state.quizHistory.length === 0
        ? bip("No quizzes yet. Tap “Quiz” to test yourself!", "এখনো কোনো কুইজ হয়নি। নিজেকে পরীক্ষা করতে “কুইজ” চাপুন!", "q-note")
        : state.quizHistory.map(h => `
          <div class="hist-row">
            <span class="hist-l">🏆 ${bi(`${h.count}-word challenge`, `${bnum(h.count)} শব্দের চ্যালেঞ্জ`)}<small>${esc(h.date)}</small></span>
            <span class="hist-r">${h.score}/${h.count} (${h.acc}%)</span>
          </div>
        `).join("")}

      <div class="pg-access ${state.unlocked ? 'ok' : 'free'}">
        ${state.unlocked ? `
          <div class="pg-access-t">✅ ${bi("Lifetime access is active!", "লাইফটাইম এক্সেস চালু!", "c")}</div>
          ${state.unlockCode ? `<div class="pg-access-s">${bi("Your code:", "আপনার কোড:", "c")} <span class="mono">${esc(state.unlockCode)}</span></div>` : ''}
        ` : `
          <div class="pg-access-t">🔒 ${bi("Free preview mode (EP 01)", "ফ্রি প্রিভিউ মোড (EP 01)", "c")}</div>
          <button class="primary-btn" id="btn-prog-unlock" style="padding:11px 14px;font-size:14px;margin-top:8px;">🔓 ${bi(`Unlock 1,000 words for ৳${payAmt}`, `মাত্র ৳${payAmt}-এ ১,০০০ শব্দ আনলক`, "c")}</button>
        `}
      </div>

      <button class="secondary-btn danger" id="btn-reset-prog" style="width:100%;margin-top:12px;">${bi("Reset learning progress", "প্রোগ্রেস রিসেট করুন", "c")}</button>
    </div>
  `;
  const progUnlock = document.getElementById("btn-prog-unlock");
  if (progUnlock) progUnlock.addEventListener("click", () => { playSfx("pop"); openPaywall("pay"); });
  document.getElementById("btn-reset-prog").addEventListener("click", () => {
    state.learned = {}; state.stars = 0; state.quizHistory = [];
    saveState();
    showToast(T("Progress reset (your lifetime unlock is safe).", "প্রোগ্রেস রিসেট হয়েছে (আনলক নিরাপদ আছে)।"));
    render();
  });
}

// ============================================================================
// INSTANT APP INSTALL (PWA)  —  one tap on Android/Chrome/Brave/Edge,
// short guide on iPhone (Safari does not allow a one-tap install)
// ============================================================================
let deferredInstallPrompt = null;
const INSTALL_KEY = "ns_install_dismissed";
const UA = navigator.userAgent || "";
const IS_IOS = /iphone|ipad|ipod/i.test(UA) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const IS_INAPP = /FBAN|FBAV|FB_IAB|Instagram|Messenger|Line\/|Snapchat|TikTok/i.test(UA);

function isStandalone() {
  try {
    return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  } catch (e) { return false; }
}
function installDismissedRecently() {
  try {
    const t = Number(localStorage.getItem(INSTALL_KEY) || 0);
    return t && (Date.now() - t) < 3 * 24 * 3600 * 1000;
  } catch (e) { return false; }
}
function rememberInstallDismiss() {
  try { localStorage.setItem(INSTALL_KEY, String(Date.now())); } catch (e) {}
}

function installHowToHTML() {
  if (IS_INAPP) {
    return `<div class="is-step"><b>1</b>${bi("Tap the ⋮ menu and choose “Open in browser” (Chrome).", "⋮ মেনু চেপে “Open in browser” (Chrome) বাছুন।")}</div>
            <div class="is-step"><b>2</b>${bi("Then tap Install here again.", "তারপর এখানে আবার ইনস্টল চাপুন।")}</div>`;
  }
  if (IS_IOS) {
    return `<div class="is-step"><b>1</b>${bi("Open this page in Safari and tap the Share button ⎋", "Safari-তে খুলে শেয়ার বাটন ⎋ চাপুন")}</div>
            <div class="is-step"><b>2</b>${bi("Choose “Add to Home Screen”", "“Add to Home Screen” বাছুন")}</div>
            <div class="is-step"><b>3</b>${bi("Tap “Add” — the app icon appears on your home screen", "“Add” চাপুন — হোম স্ক্রিনে অ্যাপ আইকন আসবে")}</div>`;
  }
  return `<div class="is-step"><b>1</b>${bi("Open the browser menu ⋮ (top right)", "ব্রাউজারের ⋮ মেনু খুলুন (ওপরে ডানে)")}</div>
          <div class="is-step"><b>2</b>${bi("Tap “Install app” or “Add to Home screen”", "“Install app” বা “Add to Home screen” চাপুন")}</div>
          <div class="is-step"><b>3</b>${bi("Confirm — the app opens full-screen like a normal app", "নিশ্চিত করুন — অ্যাপটি সাধারণ অ্যাপের মতো ফুল-স্ক্রিনে খুলবে")}</div>`;
}

function closeInstallSheet(remember) {
  const el = document.getElementById("install-sheet");
  if (el) el.remove();
  if (remember) rememberInstallDismiss();
}

function openInstallSheet() {
  if (isStandalone()) return;
  closeInstallSheet(false);
  const canPrompt = !!deferredInstallPrompt;
  const sheet = document.createElement("div");
  sheet.id = "install-sheet";
  sheet.className = "install-sheet";
  sheet.innerHTML = `
    <div class="is-card">
      <button class="is-x" id="is-x" aria-label="Close">✕</button>
      <div class="is-top">
        <img class="is-logo" src="/assets/icon-192.png" alt="@NS" width="56" height="56">
        <div class="is-txt">
          <div class="is-title">${bi("Install the @NS app", "@NS অ্যাপ ইনস্টল করুন")}</div>
          ${bip("Opens full-screen, works offline, no browser bar.", "ফুল-স্ক্রিনে খোলে, অফলাইনে চলে, ব্রাউজার বার নেই।", "is-sub")}
        </div>
      </div>
      ${canPrompt ? "" : `<div class="is-steps">${installHowToHTML()}</div>`}
      <div class="is-btns">
        ${canPrompt ? `<button class="primary-btn" id="is-go">📲 ${bi("Install now", "এখনই ইনস্টল", "c")}</button>` : ""}
        <button class="secondary-btn" id="is-later">${bi(canPrompt ? "Not now" : "Got it", canPrompt ? "পরে" : "বুঝেছি", "c")}</button>
      </div>
    </div>`;
  document.body.appendChild(sheet);
  requestAnimationFrame(() => sheet.classList.add("open"));
  document.getElementById("is-x").onclick = () => closeInstallSheet(true);
  document.getElementById("is-later").onclick = () => closeInstallSheet(true);
  const go = document.getElementById("is-go");
  if (go) go.onclick = triggerInstall;
}

async function triggerInstall() {
  if (!deferredInstallPrompt) { openInstallSheet(); return; }
  const p = deferredInstallPrompt;
  deferredInstallPrompt = null;
  closeInstallSheet(false);
  try {
    p.prompt();
    const res = await p.userChoice;
    if (res && res.outcome === "accepted") {
      showToast(T("📲 Installing the app!", "অ্যাপ ইনস্টল হচ্ছে!"));
    } else {
      rememberInstallDismiss();
    }
  } catch (e) {}
}

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  if (!isStandalone() && !installDismissedRecently()) {
    setTimeout(() => { if (deferredInstallPrompt && !document.getElementById("install-sheet") && !document.getElementById("paywall-overlay").classList.contains("open")) openInstallSheet(); }, 4500);
  }
});
window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  closeInstallSheet(false);
  const b = document.getElementById("btn-install");
  if (b) b.style.display = "none";
  showToast(T("✅ App installed! Open it from your home screen.", "অ্যাপ ইনস্টল হয়েছে! হোম স্ক্রিন থেকে খুলুন।"));
});

(function initInstallButton() {
  const btn = document.getElementById("btn-install");
  if (!btn) return;
  if (isStandalone()) { btn.style.display = "none"; return; }
  btn.classList.add("show");
  btn.addEventListener("click", () => { playSfx("pop"); triggerInstall(); });
  // iPhone Safari never fires beforeinstallprompt: show the short guide once
  if (IS_IOS && !IS_INAPP && !installDismissedRecently()) {
    setTimeout(() => { if (!document.getElementById("install-sheet")) openInstallSheet(); }, 8000);
  }
})();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

// Global Navigation & Sound Toggle Listeners
document.querySelectorAll(".nav-tab").forEach(btn => {
  btn.addEventListener("click", () => {
    playSfx("pop"); stopVoice();
    state.tab = btn.dataset.tab;
    render();
  });
});
document.getElementById("btn-mute").addEventListener("click", () => {
  state.muted = !state.muted;
  if (state.muted) stopVoice();
  updateHeaderStats();
  showToast(state.muted ? T("🔇 Sound muted", "সাউন্ড বন্ধ") : T("🔊 Sound on", "সাউন্ড চালু"));
});

// Boot App
(async function boot() {
  loadState();
  try {
    await loadEpisodesData();
    render();
    preloadEpisodeAudio(1); // Preload free EP 01 silently
    initCloudflareBackend();
  } catch (e) {
    document.getElementById("main-view").innerHTML = `
      <div class="quiz-panel" style="text-align:center;">
        <div style="font-size:40px;">⚠️</div>
        <div style="font-weight:900;margin-top:8px;">${bi("Could not load the lessons.", "পাঠের ডাটা লোড করা যায়নি।", "c")}</div>
        <button class="primary-btn" style="margin-top:14px;" onclick="location.reload()">↻ ${bi("Reload", "রিলোড", "c")}</button>
      </div>
    `;
  }
})();
