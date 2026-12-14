// ============================================================================
// @NS — 1,000 Arabic Words for Kids (v2.0 Cloudflare Edition)
// Fast On-Demand Episode Audio Packs + PWA Offline + Cloudflare Worker & D1 API
// ============================================================================

const LEVELS = [
  { id: 1, name: "Level 1: My World", ar: "عَالَمِي الصَّغِير", icon: "🌍", color: "#0284C7", bg: "linear-gradient(155deg, #E0F2FE 0%, #F0F9FF 55%, #FFFFFF 100%)", lip: "#7DD3FC", desc: "Everyday nouns: vehicles, fruits, animals, colors, body, home & school.", epStart: 1, epEnd: 25 },
  { id: 2, name: "Level 2: Daily Actions", ar: "أَفْعَالِي الْيَوْمِيَّة", icon: "🏃", color: "#EA580C", bg: "linear-gradient(155deg, #FFEDD5 0%, #FFF7ED 55%, #FFFFFF 100%)", lip: "#FDBA74", desc: "Core action verbs: eat, drink, read, write, play, help, pray & smile.", epStart: 26, epEnd: 50 },
  { id: 3, name: "Level 3: Qualities & Opposites", ar: "الصِّفَاتُ وَالْأَضْدَاد", icon: "✨", color: "#9333EA", bg: "linear-gradient(155deg, #F3E8FF 0%, #FAF5FF 55%, #FFFFFF 100%)", lip: "#D8B4FE", desc: "Adjectives & feelings: big/small, fast/slow, happy, kind & honest.", epStart: 51, epEnd: 75 },
  { id: 4, name: "Level 4: Sentence Keys & Deen", ar: "مَفَاتِيحُ الْجُمْلَة", icon: "🕌", color: "#16A34A", bg: "linear-gradient(155deg, #DCFCE7 0%, #F0FDF4 55%, #FFFFFF 100%)", lip: "#86EFAC", desc: "Pronouns, question words, directions & essential Islamic words.", epStart: 76, epEnd: 100 },
  { id: 5, name: "Level 5: Mini Phrases", ar: "عِبَارَاتٌ قَصِيرَة", icon: "💬", color: "#D97706", bg: "linear-gradient(155deg, #FEF9C3 0%, #FEFCE8 55%, #FFFFFF 100%)", lip: "#FDE047", desc: "Real-life 2-3 word phrases for home, madrasa, masjid & friends.", epStart: 101, epEnd: 125 },
];

const EP_PALETTES = [
  { bg: "linear-gradient(160deg, #E0F2FE 0%, #FFFFFF 100%)", lip: "#7DD3FC", badge: "#0284C7" },
  { bg: "linear-gradient(160deg, #FFEDD5 0%, #FFFFFF 100%)", lip: "#FDBA74", badge: "#EA580C" },
  { bg: "linear-gradient(160deg, #DCFCE7 0%, #FFFFFF 100%)", lip: "#86EFAC", badge: "#16A34A" },
  { bg: "linear-gradient(160deg, #F3E8FF 0%, #FFFFFF 100%)", lip: "#D8B4FE", badge: "#9333EA" },
  { bg: "linear-gradient(160deg, #FEF9C3 0%, #FFFFFF 100%)", lip: "#FDE047", badge: "#D97706" },
];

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
  payAmount: 30,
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
        method: "bKash Payment",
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
          showToast("⚠️ আপনার আনলক কোডটি বাতিল করা হয়েছে।");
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
    return { ok: false, msg: "সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।" };
  }
  const cleanTrx = (trx || "").trim().toUpperCase().replace(/\s+/g, "");
  const minLen = 8;
  if (cleanTrx.length < minLen || cleanTrx.length > 14 || !/^[A-Z0-9]+$/.test(cleanTrx)) {
    return {
      ok: false,
      msg: "সঠিক bKash Transaction ID দিন (সাধারণত ১০ অক্ষরের হয়, যেমন: BH74K92M1P)।"
    };
  }
  const hasLetter = /[A-Z]/.test(cleanTrx);
  const hasDigit = /[0-9]/.test(cleanTrx);
  const uniqueChars = new Set(cleanTrx.split("")).size;
  const banned = ["12345678", "123456789", "1234567890", "ABCDEFGH", "TEST1234", "FAKE1234", "00000000", "11111111"];
  if (!hasLetter || !hasDigit || uniqueChars < 4 || banned.some(b => cleanTrx.includes(b))) {
    return { ok: false, msg: "অনুগ্রহ করে bKash SMS-এ পাওয়া আসল Transaction ID (অক্ষর ও সংখ্যা মিলিয়ে) পেস্ট করুন।" };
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
  showToast("🎉 আলহামদুলিল্লাহ! ১,০০০ আরবি শব্দ আজীবনের জন্য আনলক হয়েছে!");
  render();
}

function renderPaywall() {
  const card = document.getElementById("paywall-card");
  if (!card) return;
  const payNum = APP_CONFIG.payNumber;
  const payAmt = APP_CONFIG.payAmount;

  if (pwState.step === "promo") {
    card.innerHTML = `
      <button class="pw-close" id="pw-close-btn" aria-label="Close">✕</button>
      <div style="text-align:center;">
        <div style="font-size:48px;line-height:1.1;margin-bottom:6px;">🎉</div>
        <div class="pw-hero-badge">✨ মাশাআল্লাহ! Episode 01 কমপ্লিট!</div>
        <div class="pw-title">মাত্র ৳${payAmt} দিয়ে ১,০০০ ওয়ার্ড ব্যাংক আনলক করুন!</div>
        <div class="pw-sub">প্রথম এপিসোডের মতোই আরও ১২৪টি আকর্ষণীয় এপিসোড, স্টুডিও ভয়েস এবং টাইমড কুইজ অপেক্ষা করছে।</div>
      </div>
      <div class="pw-price-box">
        <div>
          <div style="font-size:13px;font-weight:700;color:#0F172A;">একবার সাবস্ক্রিপশন</div>
          <div class="pw-price-meta">আজীবন এক্সেস • কোনো মাসিক চার্জ নেই</div>
        </div>
        <div class="pw-price-big">৳${payAmt}</div>
      </div>
      <div class="pw-perks">
        <div class="pw-perk">📚 ১,০০০ আরবি শব্দ</div>
        <div class="pw-perk">🎙️ স্টুডিও পুরুষ কণ্ঠ</div>
        <div class="pw-perk">🎬 ১২৫টি এপিসোড</div>
        <div class="pw-perk">🏆 ২০০ শব্দের কুইজ</div>
      </div>
      <button class="primary-btn bn" id="pw-go-pay" style="margin-bottom:9px;">🔓 মাত্র ৳${payAmt} দিয়ে আনলক করুন</button>
      <button class="secondary-btn bn" id="pw-try-quiz" style="width:100%;">🏆 আগে EP 01-এর ফ্রি কুইজ খেলুন</button>
      <div class="pw-foot-links">
        <button class="pw-link-btn bn" id="pw-has-code">আগে থেকেই কোড আছে?</button>
        <a class="pw-wa-link bn" href="https://wa.me/88${payNum}?text=${encodeURIComponent('আসসালামু আলাইকুম, 1000 Arabic Words অ্যাপ আনলক নিয়ে সাহায্য চাই।')}" target="_blank" rel="noopener">💬 WhatsApp হেল্প</a>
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
    const mName = "bKash";
    const isManual = APP_CONFIG.verifyMode === "manual";
    const icoLock = `<svg class="pw-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="3"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`;
    const icoPay = `<svg class="pw-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20"/><path d="M6 15h4"/></svg>`;
    const icoCopy = `<svg class="pw-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
    const icoWarn = `<svg class="pw-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`;
    const icoCheck = `<svg class="pw-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/></svg>`;
    card.innerHTML = `
      <button class="pw-close" id="pw-close-btn" aria-label="Close">✕</button>
      <div class="pw-hero-badge">${icoLock}<span>একবার ৳${payAmt} পেমেন্ট • আজীবন এক্সেস</span></div>
      <div class="pw-title">১,০০০ আরবি শব্দ আনলক করুন</div>
      ${pwState.reasonText ? `<div class="pw-sub" style="margin-bottom:10px;color:#0369A1;font-weight:700;">${pwState.reasonText}</div>` : `<div class="pw-sub" style="margin-bottom:10px;">নিচের নম্বরে <strong>bKash Payment</strong> অপশনে যেয়ে মাত্র <strong>৳${payAmt} Payment</strong> করে Transaction ID বসালেই ${isManual ? 'ভেরিফিকেশন শেষে' : 'অটো'} আনলক কোড পাবেন।</div>`}

      <div class="pw-methods">
        <button class="pw-method-btn active-bkash" id="m-bkash" type="button">${icoPay}<span>bKash Payment</span></button>
      </div>

      <div class="pw-number-card">
        <div>
          <div class="pw-num-lbl">bKash Payment <span class="pw-amt-pill">৳${payAmt}</span></div>
          <div class="pw-num-val">${payNum}</div>
        </div>
        <button class="pw-copy-btn bn" id="pw-copy-num">${icoCopy}<span>কপি</span></button>
      </div>

      <div class="pw-pay-warn">
        ${icoWarn}
        <span>এটি <strong>Payment নম্বর</strong>, তাই <strong>Send Money</strong> করা যাবে না।</span>
      </div>

      <div class="pw-steps">
        <div class="pw-step-row"><span class="pw-step-num">১</span><span>আপনার <strong>${mName}</strong> অ্যাপের <strong>Payment</strong> অপশনে যেয়ে <strong>৳${payAmt} Payment</strong> করুন।</span></div>
        <div class="pw-step-row"><span class="pw-step-num">২</span><span>পেমেন্ট শেষে পাওয়া <strong>Transaction ID (TrxID)</strong> কপি করুন।</span></div>
        <div class="pw-step-row"><span class="pw-step-num">৩</span><span>নিচে বসিয়ে সাবমিট করলেই ${isManual ? 'অ্যাডমিন যাচাই করে সাথে সাথে আনলক করে দেবেন!' : 'সাথে সাথে আনলক কোড তৈরি হবে!'}</span></div>
      </div>

      <div class="pw-err" id="pw-err"></div>

      <div class="pw-field">
        <label>আপনার ${mName} নম্বর (যে নম্বর থেকে Payment করেছেন)</label>
        <input class="pw-input" id="inp-phone" type="tel" inputmode="numeric" maxlength="14" placeholder="01XXXXXXXXX" value="${pwState.lastPhone}">
      </div>
      <div class="pw-field">
        <label>${mName} Transaction ID (TrxID)</label>
        <input class="pw-input" id="inp-trx" type="text" maxlength="16" placeholder="যেমন: BH74K92M1P" style="text-transform:uppercase;" value="${pwState.lastTrx}">
      </div>

      <button class="primary-btn bn pw-cta-btn" id="pw-submit-trx">${icoCheck}<span>ভেরিফাই ও আনলক কোড নিন</span></button>

      <div class="pw-foot-links">
        <button class="pw-link-btn bn" id="pw-has-code">আগে থেকেই কোড আছে?</button>
        <a class="pw-wa-link bn" href="https://wa.me/88${payNum}?text=${encodeURIComponent(`আসসালামু আলাইকুম, 1000 Arabic Words অ্যাপে ৳${payAmt} পেমেন্ট করেছি।`)}" target="_blank" rel="noopener">💬 WhatsApp: ${payNum}</a>
      </div>
    `;

    document.getElementById("pw-close-btn").onclick = closePaywall;
    document.getElementById("m-bkash").onclick = () => { pwState.method = "bkash"; };
    document.getElementById("pw-copy-num").onclick = () => copyTextSafe(payNum, `✓ ${payNum} কপি হয়েছে!`);
    document.getElementById("pw-has-code").onclick = () => { pwState.step = "enter_code"; renderPaywall(); };
    document.getElementById("pw-submit-trx").onclick = async () => {
      const phone = document.getElementById("inp-phone").value;
      const trx = document.getElementById("inp-trx").value;
      pwState.lastPhone = phone;
      pwState.lastTrx = trx;
      const res = validateTrxInput(pwState.method, phone, trx);
      const errEl = document.getElementById("pw-err");
      if (!res.ok) {
        errEl.textContent = "⚠️ " + res.msg;
        errEl.classList.add("show");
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
            const e2 = document.getElementById("pw-err");
            if (e2) {
              e2.textContent = "⚠️ " + (data.msg || "ভেরিফিকেশন ব্যর্থ হয়েছে, আবার চেষ্টা করুন।");
              e2.classList.add("show");
            }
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
        <div class="pw-title" style="margin-top:12px;">Transaction ID যাচাই হচ্ছে...</div>
        <div class="pw-sub">অনুগ্রহ করে একটু অপেক্ষা করুন, Cloudflare সার্ভারে আপনার পেমেন্ট যাচাই হচ্ছে।</div>
      </div>
    `;
    return;
  }

  if (pwState.step === "pending") {
    const waTxt = `আসসালামু আলাইকুম, 1000 Arabic Words অ্যাপে ৳${payAmt} পেমেন্ট করেছি।\nMethod: ${pwState.method}\nPhone: ${pwState.lastPhone}\nTrxID: ${pwState.lastTrx}\nঅনুগ্রহ করে অ্যাপ্রুভ করে দিন।`;
    card.innerHTML = `
      <button class="pw-close" id="pw-close-btn" aria-label="Close">✕</button>
      <div style="text-align:center;">
        <div style="font-size:44px;line-height:1;">⏳</div>
        <div class="pw-title" style="margin-top:6px;">পেমেন্ট জমা হয়েছে!</div>
        <div class="pw-sub" style="margin-bottom:8px;">আপনার Transaction ID সার্ভারে জমা হয়েছে। অ্যাডমিন অ্যাপ্রুভ করলেই নিচের বাটনে ক্লিক করে আনলক করতে পারবেন।</div>
      </div>
      <div class="pw-pending-box">
        <div style="font-size:12px;font-weight:700;">TrxID: <strong>${pwState.lastTrx}</strong> • Phone: <strong>${pwState.lastPhone}</strong></div>
        <div style="font-size:12px;margin-top:4px;opacity:0.85;">সাধারণত ১–৫ মিনিটের মধ্যে অ্যাপ্রুভ হয়।</div>
      </div>
      <div class="pw-err" id="pw-err"></div>
      <button class="primary-btn bn" id="pw-check-pending" style="margin-bottom:9px;background:linear-gradient(135deg,#0284C7,#0369A1);">🔄 অ্যাপ্রুভাল স্ট্যাটাস চেক করুন</button>
      <a class="secondary-btn bn" style="display:block;width:100%;text-align:center;text-decoration:none;margin-bottom:9px;color:#16A34A;border-color:#86EFAC;" href="https://wa.me/88${payNum}?text=${encodeURIComponent(waTxt)}" target="_blank" rel="noopener">💬 দ্রুত অ্যাপ্রুভের জন্য WhatsApp করুন</a>
      <div class="pw-foot-links">
        <button class="pw-link-btn bn" id="pw-new-pay">অন্য TrxID দিন</button>
        <button class="pw-link-btn bn" id="pw-has-code">কোড আছে?</button>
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
          errEl.textContent = "⚠️ পেমেন্টটি বাতিল (Rejected) হয়েছে। সঠিক TrxID দিন বা WhatsApp করুন।";
          errEl.classList.add("show");
          playSfx("wrong");
        } else {
          errEl.textContent = "⏳ এখনো পেন্ডিং আছে। একটু পর আবার চেক করুন অথবা WhatsApp-এ মেসেজ দিন।";
          errEl.classList.add("show");
        }
      } catch (e) {
        errEl.textContent = "⚠️ ইন্টারনেট সংযোগ চেক করে আবার চেষ্টা করুন।";
        errEl.classList.add("show");
      }
    };
    return;
  }

  if (pwState.step === "code_ready") {
    card.innerHTML = `
      <button class="pw-close" id="pw-close-btn" aria-label="Close">✕</button>
      <div style="text-align:center;">
        <div style="font-size:44px;line-height:1;">🎉</div>
        <div class="pw-title" style="margin-top:6px;">আপনার আনলক কোড তৈরি হয়েছে!</div>
        <div class="pw-sub" style="margin-bottom:8px;">কোডটি কপি বা স্ক্রিনশট নিয়ে রাখুন — ভবিষ্যতে নতুন ফোনেও এটি দিয়ে আজীবন আনলক ও প্রোগ্রেস রিস্টোর করতে পারবেন।</div>
      </div>

      <div class="pw-code-box">
        <div style="font-size:11.5px;font-weight:700;color:#047857;margin-bottom:4px;">YOUR LIFETIME UNLOCK CODE</div>
        <div class="pw-code-str" id="gen-code-txt">${pwState.generatedCode}</div>
        <button class="pw-copy-btn bn" id="pw-copy-code" style="margin-top:8px;background:#059669;">📋 কোড কপি করুন</button>
      </div>

      <div class="pw-field">
        <label>কোডটি নিচে বসিয়ে আনলক বাটনে ক্লিক করুন:</label>
        <input class="pw-input" id="inp-apply-code" type="text" value="${pwState.generatedCode}" style="text-align:center;letter-spacing:1px;text-transform:uppercase;">
      </div>
      <div class="pw-err" id="pw-err"></div>
      <button class="primary-btn bn" id="pw-activate-now" style="background:linear-gradient(135deg,#10B981,#059669);box-shadow:0 6px 0 #047857;">🚀 সব ১,০০০ শব্দ আজীবনের জন্য আনলক করুন</button>
    `;
    document.getElementById("pw-close-btn").onclick = closePaywall;
    document.getElementById("pw-copy-code").onclick = () => copyTextSafe(pwState.generatedCode, "✓ আনলক কোড কপি হয়েছে!");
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
          errEl.textContent = "⚠️ " + (d.msg || "কোডটি সঠিক নয়!");
          errEl.classList.add("show");
          playSfx("wrong");
          return;
        } catch (e) {}
      }
      if (!isValidUnlockCodeLocal(val)) {
        errEl.textContent = "⚠️ কোডটি সঠিক নয়! উপরের কোডটি হুবহু বসান।";
        errEl.classList.add("show");
        playSfx("wrong");
        return;
      }
      applyLifetimeUnlock(val, pwState.lastTrx, pwState.method);
    };
    return;
  }

  if (pwState.step === "enter_code") {
    card.innerHTML = `
      <button class="pw-close" id="pw-close-btn" aria-label="Close">✕</button>
      <div class="pw-hero-badge">🔑 Lifetime Unlock Code</div>
      <div class="pw-title">আপনার আনলক কোড বসান</div>
      <div class="pw-sub">আগে পেমেন্ট করে পাওয়া কোড বা উস্তাদের দেওয়া স্টুডেন্ট কোড নিচে বসিয়ে আনলক করুন।</div>
      <div class="pw-err" id="pw-err"></div>
      <div class="pw-field">
        <label>Unlock Code</label>
        <input class="pw-input" id="inp-existing-code" type="text" placeholder="NS-XXXX-XXXX" style="text-align:center;letter-spacing:1px;text-transform:uppercase;">
      </div>
      <button class="primary-btn bn" id="pw-verify-code" style="margin-bottom:10px;">🔓 আনলক করুন</button>
      <button class="secondary-btn bn" id="pw-back-pay" style="width:100%;">← নতুন করে ৳${payAmt} পেমেন্ট করুন</button>
    `;
    document.getElementById("pw-close-btn").onclick = closePaywall;
    document.getElementById("pw-back-pay").onclick = () => { pwState.step = "pay"; renderPaywall(); };
    document.getElementById("pw-verify-code").onclick = async () => {
      const val = document.getElementById("inp-existing-code").value.trim().toUpperCase();
      const errEl = document.getElementById("pw-err");
      if (!val) {
        errEl.textContent = "⚠️ অনুগ্রহ করে একটি কোড লিখুন।";
        errEl.classList.add("show");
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
          errEl.textContent = "⚠️ " + (d.msg || "কোডটি সঠিক নয়! দয়া করে সঠিক কোড দিন।");
          errEl.classList.add("show");
          playSfx("wrong");
          return;
        } catch (e) {}
      }
      if (!isValidUnlockCodeLocal(val)) {
        errEl.textContent = "⚠️ কোডটি সঠিক নয়! দয়া করে সঠিক কোড দিন।";
        errEl.classList.add("show");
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

function showToast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2200);
}

function getAllWords(levelFilter = "all", episodeId = null) {
  if (episodeId && EPISODES[episodeId]) {
    const ep = EPISODES[episodeId];
    return ep.words.map(w => ({ ...w, epId: ep.id, epEn: ep.en, epLevel: ep.level }));
  }
  let list = [];
  Object.values(EPISODES).forEach(ep => {
    if (levelFilter === "all" || String(ep.level) === String(levelFilter)) {
      ep.words.forEach(w => list.push({ ...w, epId: ep.id, epEn: ep.en, epLevel: ep.level }));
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
// RENDERERS (Preserving 100% of Original Storybook UI & Flows)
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
}

function renderHome(main) {
  const learnedCount = Object.keys(state.learned).length;
  const pct = Math.min(100, Math.round((learnedCount / 1000) * 100));
  const payAmt = APP_CONFIG.payAmount;
  main.innerHTML = `
    <div class="hero-card">
      <span class="hero-sparkle s1">✨</span>
      <span class="hero-sparkle s2">🌟</span>
      <div class="hero-ar ar">أَلْفُ كَلِمَةٍ عَرَبِيَّةٍ لِلْأَطْفَال</div>
      <div class="hero-en-pill">1,000 Arabic Words for Kids</div>
      <div class="hero-sub">Tap colorful pictures to hear clear Arabic + English, then play timed challenges!</div>
      <div class="hero-progress"><div class="hero-progress-fill" style="width:${Math.max(pct, 4)}%"></div></div>
      <div class="hero-meta"><span>🌟 ${learnedCount} of 1,000 Mastered</span><span>${pct}% Complete</span></div>
    </div>

    ${!state.unlocked ? `
      <div class="unlock-banner bn" id="home-unlock-banner">
        <div class="unlock-banner-txt">
          <div class="unlock-banner-title">🔓 মাত্র ৳${payAmt}-এ ১,০০০ আরবি শব্দ আনলক করুন!</div>
          <div class="unlock-banner-sub">EP 01 সম্পূর্ণ ফ্রি • বাকি ১২৪টি এপিসোড আজীবন এক্সেস</div>
        </div>
        <button class="unlock-banner-cta bn" type="button">আনলক (৳${payAmt})</button>
      </div>
    ` : `
      <div class="pro-active-banner bn">
        <span>✅ লাইফটাইম প্রো আনলকড — ১,০০০ শব্দ ওপেন!</span>
        <span style="font-size:11px;opacity:0.85;">${state.unlockCode || 'LIFETIME'}</span>
      </div>
    `}

    <div class="section-title">
      <span>🌈 Choose a Level</span>
      <button class="quick-play-btn" id="quick-ep1-btn">▶ Free EP 01</button>
    </div>
    <div class="levels-grid">
      ${LEVELS.map(lv => {
        const lCount = countLearnedInLevel(lv.id);
        const lPct = Math.round((lCount / 200) * 100);
        return `
          <div class="level-card" data-level="${lv.id}" style="background:${lv.bg};box-shadow:0 7px 0 ${lv.lip}, 0 14px 26px rgba(15,23,42,0.08);">
            <div class="level-top">
              <span class="level-badge" style="background:${lv.color};">LEVEL ${lv.id}</span>
              <div class="level-icon-medallion">${lv.icon}</div>
            </div>
            <div class="level-titles">
              <div class="level-name">${lv.name.replace(/^Level \d+:\s*/, '')}</div>
              <div class="level-ar ar" style="color:${lv.color};">${lv.ar}</div>
            </div>
            <div class="level-desc">${lv.desc}</div>
            <div class="level-bar"><div class="level-bar-fill" style="width:${Math.max(lPct, lCount > 0 ? 5 : 0)}%;background:${lv.color};"></div></div>
            <div class="level-foot">
              <span class="level-pill-tag">EP ${String(lv.epStart).padStart(2,'0')}–${lv.epEnd}</span>
              ${!state.unlocked ? (lv.id === 1
                ? `<span class="level-free-tag">EP 01 FREE</span>`
                : `<span class="level-lock-tag">🔒 ৳${payAmt} Unlock</span>`)
              : `<span class="level-pill-tag" style="color:${lv.color};">${lCount} / 200 Words</span>`}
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
      const badgeTxt = unlocked
        ? (ep.id === 1 && !state.unlocked ? `EP 01 • FREE` : `EP ${String(ep.id).padStart(2,'0')} • PLAY`)
        : `🔒 EP ${String(ep.id).padStart(2,'0')} • ৳${payAmt}`;
      const badgeBg = unlocked ? (ep.id === 1 && !state.unlocked ? "#16A34A" : pal.badge) : "#64748B";
      cards.push(`
        <div class="ep-card ${unlocked ? 'playable' : 'locked-ep'}" data-ep="${ep.id}" data-ep-title="${ep.en}" style="background:${pal.bg};box-shadow:0 6px 0 ${pal.lip}, 0 12px 22px rgba(15,23,42,0.07);">
          <span class="ep-num" style="background:${badgeBg};">${badgeTxt}</span>
          <div class="ep-medallion">
            ${use3dCar ? `<img src="/assets/images/car.webp" alt="${ep.en}">` : `<div class="ep-emoji">${ep.icon}</div>`}
            ${!unlocked ? `<div class="ep-lock-badge">🔒</div>` : ''}
          </div>
          <div class="ep-ar ar">${ep.ar}</div>
          <div class="ep-en">${ep.en}</div>
          <div class="ep-stars-pill">${unlocked ? `${starStr} ${doneCount}/8` : `🔒 ৳${payAmt} Lifetime`}</div>
        </div>
      `);
    }
  }

  main.innerHTML = `
    <div class="level-banner" style="background:${lv.bg};box-shadow:0 6px 0 ${lv.lip}, 0 12px 24px rgba(15,23,42,0.08);">
      <button class="back-btn" id="btn-back-home">← Levels</button>
      <div class="level-banner-info">
        <div>
          <div style="font-size:15.5px;font-weight:900;color:#0F172A;">${lv.name}</div>
          <div class="ar" style="font-size:17px;font-weight:900;color:${lv.color};">${lv.ar}</div>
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
      openPaywall("pay", `🔒 Episode ${String(el.dataset.ep).padStart(2,'0')} (${el.dataset.epTitle}) আনলক করতে মাত্র ৳${payAmt} (আজীবন এক্সেস) পেমেন্ট করুন!`);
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
      <button class="back-btn" id="btn-back-ep">← Episodes</button>
      <div class="header-stats">
        <div class="stat-chip" id="board-count">✓ ${doneCount} / ${ep.words.length}</div>
        <button class="icon-btn" id="btn-ep-quiz" style="background:#EA580C;color:#fff;border-color:#fff;">🏆 Quiz</button>
      </div>
    </div>

    <div class="board-title-wrap">
      <div class="board-ar-title ar">${ep.ar}</div>
      <div class="board-en-pill">${ep.en}</div>
      ${!audioLoaded ? `<div id="ep-audio-badge"><span class="audio-loading-badge">🎙️ Loading studio audio...</span></div>` : ""}
    </div>

    <div class="vocab-grid" id="vocab-grid">
      ${ep.words.map(w => {
        const imgUrl = getImageUrl(w.key);
        const isLearned = !!state.learned[w.id];
        return `
          <div class="v-card ${isLearned ? 'learned' : ''}" data-wid="${w.id}" style="background:${w.bg};">
            <div class="v-en-pop">${w.en}</div>
            <div class="v-check">✓</div>
            <div class="v-art">
              ${imgUrl ? `<img src="${imgUrl}" alt="${w.en}">` : `<div class="big-emoji">${w.emoji}</div>`}
            </div>
            <div class="v-pill" style="background:${w.pill};">
              <span class="v-pill-inner ar">${w.ar}</span>
            </div>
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
        c.style.borderColor = "rgba(255,255,255,0.96)";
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
          showToast("🎉 Episode Complete! +5 Bonus Stars!");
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
          cardEl.style.borderColor = "rgba(255,255,255,0.96)";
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
      <div style="text-align:center;margin-bottom:14px;">
        <div style="font-size:38px;">🏆</div>
        <div style="font-size:22px;font-weight:900;">Timed Quiz Challenge</div>
        <div class="ar" style="font-size:20px;font-weight:800;color:#0284C7;">تَحَدِّي الْكَلِمَات</div>
        <div style="font-size:13px;color:#64748B;font-weight:600;margin-top:4px;">See the picture, beat the timer, and tap the right Arabic word!</div>
      </div>

      ${isFree ? `
        <div class="unlock-banner bn" id="quiz-unlock-banner" style="margin-bottom:14px;">
          <div class="unlock-banner-txt">
            <div class="unlock-banner-title">🎁 ফ্রি প্রিভিউ: EP 01 (৮ শব্দের কুইজ)</div>
            <div class="unlock-banner-sub">৫০–২০০ শব্দের বড় কুইজ আনলক করতে মাত্র ৳${payAmt}!</div>
          </div>
          <button class="unlock-banner-cta bn" type="button">৳${payAmt} আনলক</button>
        </div>
      ` : ''}

      <div style="font-size:13px;font-weight:900;color:#334155;">1. Select Level Scope</div>
      <div class="option-row" id="q-levels">
        ${isFree ? `
          <button class="chip-btn selected" data-lv="ep1">EP 01 Free (8 Words)</button>
          <button class="chip-btn locked-chip" data-locked="1">🔒 All Levels</button>
          ${LEVELS.map(l => `<button class="chip-btn locked-chip" data-locked="1">🔒 Level ${l.id}</button>`).join("")}
        ` : `
          <button class="chip-btn ${cfg.levelFilter === 'all' ? 'selected' : ''}" data-lv="all">All Levels</button>
          ${LEVELS.map(l => `<button class="chip-btn ${String(cfg.levelFilter) === String(l.id) ? 'selected' : ''}" data-lv="${l.id}">Level ${l.id}</button>`).join("")}
        `}
      </div>

      <div style="font-size:13px;font-weight:900;color:#334155;">2. Challenge Size (Words)</div>
      <div class="option-row" id="q-counts">
        ${[8, 50, 100, 150, 200].map(c => {
          const lockCnt = isFree && c > 8;
          return `<button class="chip-btn ${lockCnt ? 'locked-chip' : (cfg.count === c || (isFree && c === 8) ? 'selected' : '')}" data-cnt="${c}" ${lockCnt ? 'data-locked="1"' : ''}>${lockCnt ? '🔒 ' : ''}${c} Words</button>`;
        }).join("")}
      </div>

      <div style="font-size:13px;font-weight:900;color:#334155;">3. Timer per Picture</div>
      <div class="option-row" id="q-secs">
        ${[[12, "Relaxed (12s)"], [8, "Standard (8s)"], [5, "Fast (5s)"]].map(([s, lbl]) => `
          <button class="chip-btn ${cfg.seconds === s ? 'selected' : ''}" data-sec="${s}">${lbl}</button>
        `).join("")}
      </div>

      <div style="font-size:12px;color:#64748B;font-weight:700;margin-bottom:14px;text-align:center;">
        ${isFree ? 'EP 01 (Means of Transportation) — 8 free words ready for quiz!' : `${poolSize} live vocabulary words active in this scope ${cfg.count > poolSize ? `(marathon shuffles across all ${poolSize} live words)` : ''}.`}
      </div>

      <button class="primary-btn" id="btn-start-quiz">🚀 ${isFree ? 'Start Free EP 01 Quiz (8 Words)' : `Start ${cfg.count}-Word Challenge`}</button>
    </div>
  `;

  const qBanner = document.getElementById("quiz-unlock-banner");
  if (qBanner) qBanner.addEventListener("click", () => { playSfx("pop"); openPaywall("pay"); });

  main.querySelectorAll("[data-locked='1']").forEach(b => b.addEventListener("click", () => {
    playSfx("pop");
    openPaywall("pay", `🔒 সব লেভেল ও ৫০–২০০ শব্দের বড় কুইজ আনলক করতে মাত্র ৳${payAmt} (আজীবন এক্সেস) পেমেন্ট করুন!`);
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
      <button class="back-btn" id="btn-quit-quiz">✕ Quit</button>
      <div class="header-stats">
        <div class="stat-chip">${run.idx + 1} / ${run.questions.length}</div>
        <div class="stat-chip" style="color:#EA580C;">🔥 ${run.streak}</div>
        <div class="stat-chip" style="color:#16A34A;">✓ ${run.score}</div>
      </div>
    </div>

    <div class="quiz-panel" style="margin:8px 12px;">
      <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:800;color:#475569;">
        <span>Tap the matching Arabic word!</span>
        <span id="q-timer-text">${run.cfg.seconds}s</span>
      </div>
      <div class="timer-track"><div class="timer-fill" id="q-timer-fill" style="width:100%;"></div></div>

      <div class="quiz-stage-img">
        ${target.epEn ? `<div class="quiz-cat-tag">${target.epEn}</div>` : ''}
        ${imgUrl ? `<img src="${imgUrl}" alt="${target.en}">` : `<div class="big-emoji">${target.emoji}</div>`}
        <div class="quiz-en-clue">${target.en}</div>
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
      <div style="font-size:26px;font-weight:900;margin-top:6px;">Challenge Complete!</div>
      <div class="ar" style="font-size:24px;font-weight:800;color:#16A34A;margin-bottom:14px;">أَحْسَنْتَ يَا بَطَل!</div>

      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:18px;">
        <div style="background:#F0F9FF;border-radius:18px;padding:12px;">
          <div style="font-size:22px;font-weight:900;color:#0284C7;">${run.score}/${run.questions.length}</div>
          <div style="font-size:11px;font-weight:800;color:#64748B;">SCORE</div>
        </div>
        <div style="background:#DCFCE7;border-radius:18px;padding:12px;">
          <div style="font-size:22px;font-weight:900;color:#16A34A;">${acc}%</div>
          <div style="font-size:11px;font-weight:800;color:#64748B;">ACCURACY</div>
        </div>
        <div style="background:#FEF3C7;border-radius:18px;padding:12px;">
          <div style="font-size:22px;font-weight:900;color:#D97706;">🔥 ${run.bestStreak}</div>
          <div style="font-size:11px;font-weight:800;color:#64748B;">BEST STREAK</div>
        </div>
      </div>

      ${run.missed.length > 0 ? `
        <button class="primary-btn" id="btn-retry-missed" style="margin-bottom:10px;background:linear-gradient(135deg,#0284C7,#0369A1);">
          🔁 Practice ${run.missed.length} Missed Words
        </button>
      ` : ''}
      ${!state.unlocked ? `
        <button class="primary-btn bn" id="btn-quiz-unlock" style="margin-bottom:10px;background:linear-gradient(135deg,#F59E0B,#EA580C);box-shadow:0 6px 0 #C2410C;">
          🔓 মাত্র ৳${payAmt}-এ বাকি ১,০০০ শব্দ আনলক করুন
        </button>
      ` : ''}
      <button class="primary-btn" id="btn-play-again" style="margin-bottom:10px;">▶ Play Again</button>
      <button class="secondary-btn" id="btn-go-home" style="width:100%;">🏠 Back to Levels</button>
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
        <div style="font-size:24px;font-weight:900;">${state.stars} Total Stars</div>
        <div style="font-size:14px;color:#64748B;font-weight:700;">${learnedCount} / 1,000 Arabic Words Learned</div>
        ${state.unlocked && APP_CONFIG.apiAvailable ? `<div class="cloud-sync-pill">☁️ Cloud Backup: ${state.cloudSyncStatus === 'syncing' ? 'Syncing...' : 'Active'}</div>` : ''}
      </div>

      <div style="font-size:14px;font-weight:900;margin-bottom:10px;">Recent Quiz Challenges</div>
      ${state.quizHistory.length === 0 ? `
        <div style="text-align:center;padding:18px;color:#64748B;font-size:13px;font-weight:600;">
          No quizzes completed yet. Tap "Quiz Challenge" to test your skills!
        </div>
      ` : state.quizHistory.map(h => `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;background:#F8FAFC;border-radius:14px;margin-bottom:8px;font-size:13px;font-weight:800;">
          <span>🏆 ${h.count}-Word Challenge (${h.date})</span>
          <span style="color:#16A34A;">${h.score}/${h.count} (${h.acc}%)</span>
        </div>
      `).join("")}

      <div class="bn" style="margin-top:14px;padding:12px 14px;border-radius:18px;background:${state.unlocked ? '#DCFCE7' : '#FEF3C7'};border:1.5px solid ${state.unlocked ? '#86EFAC' : '#FDE68A'};text-align:center;">
        ${state.unlocked ? `
          <div style="font-size:13.5px;font-weight:800;color:#166534;">✅ লাইফটাইম এক্সেস অ্যাক্টিভ!</div>
          ${state.unlockCode ? `<div style="font-size:12px;font-weight:700;color:#047857;margin-top:3px;">আপনার কোড: <span style="font-family:monospace;">${state.unlockCode}</span></div>` : ''}
        ` : `
          <div style="font-size:13.5px;font-weight:800;color:#92400E;margin-bottom:6px;">🔒 ফ্রি প্রিভিউ মোড (EP 01)</div>
          <button class="primary-btn bn" id="btn-prog-unlock" style="padding:10px 14px;font-size:13.5px;">🔓 মাত্র ৳${payAmt}-এ ১,০০০ শব্দ আনলক করুন</button>
        `}
      </div>

      <button class="secondary-btn" id="btn-reset-prog" style="width:100%;margin-top:12px;color:#DC2626;border-color:#FECACA;">Reset Learning Progress</button>
    </div>
  `;
  const progUnlock = document.getElementById("btn-prog-unlock");
  if (progUnlock) progUnlock.addEventListener("click", () => { playSfx("pop"); openPaywall("pay"); });
  document.getElementById("btn-reset-prog").addEventListener("click", () => {
    state.learned = {}; state.stars = 0; state.quizHistory = [];
    saveState(); showToast("Learning progress reset (Lifetime unlock kept safe!)."); render();
  });
}

// ============================================================================
// PWA INSTALL PROMPT & SERVICE WORKER
// ============================================================================
let deferredInstallPrompt = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  const btn = document.getElementById("btn-install");
  if (btn) btn.classList.add("show");
});
const installBtn = document.getElementById("btn-install");
if (installBtn) {
  installBtn.addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    const res = await deferredInstallPrompt.userChoice;
    if (res && res.outcome === "accepted") {
      installBtn.classList.remove("show");
      showToast("📲 অ্যাপ ইনস্টল হচ্ছে!");
    }
    deferredInstallPrompt = null;
  });
}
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
  showToast(state.muted ? "🔇 Sound Muted" : "🔊 Sound On");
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
        <div style="font-weight:900;margin-top:8px;">Could not load curriculum data.</div>
        <button class="primary-btn" style="margin-top:14px;" onclick="location.reload()">↻ Reload</button>
      </div>
    `;
  }
})();
