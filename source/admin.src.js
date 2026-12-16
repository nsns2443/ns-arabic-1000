const app = document.getElementById("app");
let activeTab = "payments"; // payments | codes | settings
let overview = null;
let searchQ = "";
let statusFilter = "all";

function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.style.display = "block";
  setTimeout(() => (el.style.display = "none"), 2200);
}

async function api(path, opts = {}) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...opts,
  });
  const data = await res.json().catch(() => ({ ok: false, msg: "Server error" }));
  return { status: res.status, data };
}

function renderLogin(errMsg = "") {
  app.innerHTML = `
    <div class="login-box">
      <div style="font-size:20px;font-weight:900;margin-bottom:4px;">🔐 @NS Admin</div>
      <div style="font-size:12.5px;color:#64748B;margin-bottom:14px;">1,000 Arabic Words — Cloudflare D1 Dashboard</div>
      ${errMsg ? `<div style="background:#FEF2F2;color:#DC2626;padding:8px 10px;border-radius:9px;margin-bottom:10px;font-weight:700;font-size:12px;">${errMsg}</div>` : ""}
      <div class="field">
        <label>Admin Password</label>
        <input type="password" id="pwd" placeholder="Enter ADMIN_PASSWORD" autofocus>
      </div>
      <button class="btn btn-primary" style="width:100%;padding:9px;" id="btn-login">Sign In</button>
      <div style="margin-top:12px;text-align:center;">
        <a href="/" style="font-size:12px;color:#0284C7;font-weight:700;text-decoration:none;">← Back to App</a>
      </div>
    </div>
  `;
  const go = async () => {
    const pwd = document.getElementById("pwd").value;
    const { data } = await api("/api/admin/login", { method: "POST", body: JSON.stringify({ password: pwd }) });
    if (data.ok) loadOverview();
    else renderLogin(data.msg || "Wrong password");
  };
  document.getElementById("btn-login").onclick = go;
  document.getElementById("pwd").addEventListener("keydown", e => { if (e.key === "Enter") go(); });
}

async function loadOverview() {
  const qs = new URLSearchParams({ q: searchQ, status: statusFilter });
  const { status, data } = await api("/api/admin/overview?" + qs.toString());
  if (status === 401) { renderLogin(); return; }
  if (!data.ok) {
    app.innerHTML = `<div class="card"><strong>Error:</strong> ${data.msg || "Could not load dashboard"}</div>`;
    return;
  }
  overview = data;
  renderDashboard();
}

function renderDashboard() {
  const s = overview.stats;
  const set = overview.settings;
  app.innerHTML = `
    <div class="topbar">
      <div class="brand">🕌 @NS Admin <span style="font-size:11px;font-weight:700;color:#64748B;">Cloudflare D1</span></div>
      <div style="display:flex;gap:6px;">
        <a href="/" class="btn" style="text-decoration:none;">↗ App</a>
        <a href="/api/admin/export-csv" class="btn">⬇ CSV</a>
        <button class="btn btn-red" id="btn-logout">Logout</button>
      </div>
    </div>

    ${overview.usingDefaultPassword ? `
      <div class="warn-banner">⚠️ Security Notice: Using default password (ns2026). Set <code>ADMIN_PASSWORD</code> secret in Cloudflare Worker Settings!</div>
    ` : ""}

    <div class="stats">
      <div class="stat"><div class="stat-lbl">Revenue</div><div class="stat-val" style="color:#16A34A;">৳${s.revenue}</div></div>
      <div class="stat"><div class="stat-lbl">Approved</div><div class="stat-val" style="color:#0284C7;">${s.approved}</div></div>
      <div class="stat"><div class="stat-lbl">Pending</div><div class="stat-val" style="color:#D97706;">${s.pending}</div></div>
      <div class="stat"><div class="stat-lbl">Revoked</div><div class="stat-val" style="color:#DC2626;">${s.revoked}</div></div>
      <div class="stat"><div class="stat-lbl">Cloud Learners</div><div class="stat-val">${s.learners}</div></div>
    </div>

    <div class="tabs">
      <button class="tab ${activeTab === 'payments' ? 'active' : ''}" data-t="payments">💳 Payments (${s.totalPayments})</button>
      <button class="tab ${activeTab === 'codes' ? 'active' : ''}" data-t="codes">🔑 Gift / Student Codes (${overview.giftCodes.length})</button>
      <button class="tab ${activeTab === 'settings' ? 'active' : ''}" data-t="settings">⚙️ Live Settings</button>
    </div>

    <div id="tab-body"></div>
  `;

  document.getElementById("btn-logout").onclick = async () => {
    await api("/api/admin/logout", { method: "POST" });
    renderLogin();
  };
  document.querySelectorAll(".tab").forEach(b => {
    b.onclick = () => { activeTab = b.dataset.t; renderDashboard(); };
  });

  const body = document.getElementById("tab-body");
  if (activeTab === "payments") renderPaymentsTab(body);
  else if (activeTab === "codes") renderCodesTab(body);
  else renderSettingsTab(body, set);
}

function renderPaymentsTab(el) {
  el.innerHTML = `
    <div class="card">
      <div class="toolbar">
        <input id="inp-q" placeholder="Search phone, TrxID, code..." value="${searchQ}" style="flex:1;min-width:180px;">
        <select id="sel-st">
          <option value="all" ${statusFilter==='all'?'selected':''}>All Status</option>
          <option value="pending" ${statusFilter==='pending'?'selected':''}>Pending</option>
          <option value="approved" ${statusFilter==='approved'?'selected':''}>Approved</option>
          <option value="revoked" ${statusFilter==='revoked'?'selected':''}>Revoked</option>
        </select>
        <button class="btn btn-primary" id="btn-search">Search</button>
      </div>
      <div class="tbl-wrap">
        <table>
          <thead>
            <tr><th>Date</th><th>Method</th><th>Phone</th><th>TrxID</th><th>Code</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>
            ${overview.payments.length === 0 ? `<tr><td colspan="7" style="text-align:center;color:#64748B;padding:18px;">No payments recorded yet.</td></tr>` : overview.payments.map(p => `
              <tr>
                <td>${(p.created_at || "").slice(0, 16).replace("T", " ")}</td>
                <td>${'💗 bKash'} ৳${p.amount}</td>
                <td class="mono">${p.phone}</td>
                <td class="mono">${p.trx}</td>
                <td class="mono">${p.code}</td>
                <td><span class="badge b-${p.status}">${p.status.toUpperCase()}</span></td>
                <td>
                  <div class="actions">
                    ${p.status !== 'approved' ? `<button class="btn btn-green" data-act="approve" data-id="${p.id}">Approve</button>` : ''}
                    ${p.status !== 'revoked' ? `<button class="btn btn-red" data-act="revoke" data-id="${p.id}">Revoke</button>` : ''}
                    <a class="btn" style="text-decoration:none;" target="_blank" href="https://wa.me/88${p.phone}?text=${encodeURIComponent('আসসালামু আলাইকুম! আপনার 1,000 Arabic Words আনলক কোড: ' + p.code)}">WA</a>
                  </div>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
  const doSearch = () => {
    searchQ = document.getElementById("inp-q").value;
    statusFilter = document.getElementById("sel-st").value;
    loadOverview();
  };
  document.getElementById("btn-search").onclick = doSearch;
  document.getElementById("sel-st").onchange = doSearch;
  document.getElementById("inp-q").addEventListener("keydown", e => { if (e.key === "Enter") doSearch(); });

  el.querySelectorAll("[data-act]").forEach(btn => {
    btn.onclick = async () => {
      const id = Number(btn.dataset.id);
      const status = btn.dataset.act === "approve" ? "approved" : "revoked";
      const { data } = await api("/api/admin/payments/status", { method: "POST", body: JSON.stringify({ id, status }) });
      if (data.ok) { toast("Updated to " + status); loadOverview(); }
    };
  });
}

function renderCodesTab(el) {
  el.innerHTML = `
    <div class="card">
      <div style="font-weight:900;margin-bottom:10px;">➕ Create Custom Gift / Student Code</div>
      <div class="grid-2">
        <div class="field"><label>Custom Code (blank = auto NS-XXXX-XXXX)</label><input id="c-code" placeholder="e.g. MADRASA-2026" style="text-transform:uppercase;"></div>
        <div class="field"><label>Label / Note</label><input id="c-label" placeholder="e.g. Class 4 Students"></div>
        <div class="field"><label>Max Uses</label><input id="c-max" type="number" value="50" min="1"></div>
        <div class="field"><label>Expires At (Optional, YYYY-MM-DD)</label><input id="c-exp" type="date"></div>
      </div>
      <button class="btn btn-primary" id="btn-add-code">Create Code</button>
    </div>

    <div class="card">
      <div class="tbl-wrap">
        <table>
          <thead><tr><th>Code</th><th>Label</th><th>Used / Max</th><th>Expires</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            ${overview.giftCodes.map(c => `
              <tr>
                <td class="mono">${c.code}</td>
                <td>${c.label || '-'}</td>
                <td>${c.used_count} / ${c.max_uses}</td>
                <td>${c.expires_at || 'Never'}</td>
                <td><span class="badge ${c.active ? 'b-approved' : 'b-revoked'}">${c.active ? 'ACTIVE' : 'OFF'}</span></td>
                <td class="actions">
                  <button class="btn ${c.active ? 'btn-amber' : 'btn-green'}" data-toggle="${c.code}" data-next="${c.active ? 0 : 1}">${c.active ? 'Disable' : 'Enable'}</button>
                  <button class="btn btn-red" data-del="${c.code}">Delete</button>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
  document.getElementById("btn-add-code").onclick = async () => {
    const body = {
      code: document.getElementById("c-code").value,
      label: document.getElementById("c-label").value,
      max_uses: Number(document.getElementById("c-max").value || 50),
      expires_at: document.getElementById("c-exp").value,
    };
    const { data } = await api("/api/admin/codes/create", { method: "POST", body: JSON.stringify(body) });
    if (data.ok) { toast("Created: " + data.code); loadOverview(); }
  };
  el.querySelectorAll("[data-toggle]").forEach(b => {
    b.onclick = async () => {
      await api("/api/admin/codes/toggle", { method: "POST", body: JSON.stringify({ code: b.dataset.toggle, active: Number(b.dataset.next) }) });
      toast("Code status updated"); loadOverview();
    };
  });
  el.querySelectorAll("[data-del]").forEach(b => {
    b.onclick = async () => {
      if (!confirm("Delete code " + b.dataset.del + "?")) return;
      await api("/api/admin/codes/delete", { method: "POST", body: JSON.stringify({ code: b.dataset.del }) });
      toast("Deleted"); loadOverview();
    };
  });
}

function renderSettingsTab(el, set) {
  el.innerHTML = `
    <div class="card">
      <div style="font-weight:900;margin-bottom:10px;">⚙️ Live App Settings (Updates Immediately Without Redeploy!)</div>
      <div class="grid-2">
        <div class="field"><label>bKash Personal Number</label><input id="s-num" value="${set.payNumber || ''}"></div>
        <div class="field"><label>Lifetime Unlock Price (BDT ৳)</label><input id="s-amt" type="number" value="${set.payAmount || 20}"></div>
        <div class="field">
          <label>Payment Verification Mode</label>
          <select id="s-mode">
            <option value="instant" ${set.verifyMode==='instant'?'selected':''}>Instant Auto-Unlock (Can revoke fake TrxIDs later)</option>
            <option value="manual" ${set.verifyMode==='manual'?'selected':''}>Manual Admin Approval (Strict — Approve from panel first)</option>
          </select>
        </div>
        <div class="field"><label>Google Sheets Backup Webhook URL</label><input id="s-sheet" value="${set.sheetWebhookUrl || ''}"></div>
      </div>
      <button class="btn btn-primary" id="btn-save-set">💾 Save Settings</button>
    </div>
  `;
  document.getElementById("btn-save-set").onclick = async () => {
    const body = {
      payNumber: document.getElementById("s-num").value,
      payAmount: Number(document.getElementById("s-amt").value),
      verifyMode: document.getElementById("s-mode").value,
      sheetWebhookUrl: document.getElementById("s-sheet").value,
    };
    const { data } = await api("/api/admin/settings", { method: "POST", body: JSON.stringify(body) });
    if (data.ok) { toast("Settings saved live!"); loadOverview(); }
  };
}

loadOverview();
