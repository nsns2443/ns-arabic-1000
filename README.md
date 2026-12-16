# @NS — 1,000 Arabic Words for Kids (v2.0 Cloudflare Edition)

## What's Included
1. **140x Faster Load:** Split into ~50 KB app shell + 125 on-demand episode audio packs (`public/assets/ep/`) + 8 WebP images (`public/assets/images/`).
2. **PWA + Offline Mode:** Installable on Android/iOS (`manifest.json` + `sw.js`).
3. **Cloudflare Worker + D1 Backend (`src/worker.js`):**
   - bKash-only Payment (`01312816484`) with Duplicate TrxID protection
   - Instant OR Manual Approval mode (toggleable live from `/admin`)
   - Code revocation & Custom Gift/Student Code Manager (`NS-XXXX-XXXX`)
   - Cloud Progress Sync across devices (by Unlock Code)
   - Automatic background logging to your Google Sheet via Apps Script Webhook
4. **Built-in Admin Panel (`/admin`):** Manage payments, approve/revoke, export CSV, create student codes, and update bKash number, price, or Google Sheet Webhook URL live without redeploying!

## Quick Deploy via GitHub Actions
1. Confirm your D1 database in Cloudflare Dashboard -> **Storage & Databases -> D1 SQL Database** is named `ns-arabic-db` and check its **Database ID** matches `wrangler.toml`.
2. Push this project to your GitHub repository (`main` branch).
3. In GitHub Repo -> **Settings -> Secrets and variables -> Actions**, ensure you have:
   - `CLOUDFLARE_API_TOKEN`
   - `CLOUDFLARE_ACCOUNT_ID`
4. Push or run **Actions -> Deploy to Cloudflare Workers**.
5. Set your Admin Password in Cloudflare Dashboard -> **Workers & Pages -> ns-arabic-1000 -> Settings -> Variables and Secrets**:
   - Add Secret: `ADMIN_PASSWORD` = your strong password (default fallback: `ns2026`).
6. Open `https://ns-arabic-1000.<your-subdomain>.workers.dev/admin`.

## Google Sheet Backup Setup
1. Open your Google Sheet (`ns-arabic-1000`) -> **Extensions -> Apps Script**.
2. Copy all code from `google-apps-script.js` and paste it there, then Save.
3. Click **Deploy -> New deployment -> Web app** (`Execute as: Me`, `Who has access: Anyone`).
4. Copy the generated Web App URL (`https://script.google.com/macros/s/.../exec`).
5. Paste it in `/admin -> Live Settings -> Google Sheets Backup Webhook URL` and click **Save Settings** (or put it in `wrangler.toml`).


## v3.0 — What changed
- New logo + PNG app icons (installs as a real app, no browser logo), new design, every label shown **English (left) | Bangla (right)**, Bangla meaning on all 1,000 words.
- One-tap **Install** button + install sheet (Android/Chrome/Brave/Edge); short guide on iPhone.
- Code protection: `public/js/*.js` are obfuscated, right-click / copy / dev-tools shortcuts are blocked.

## Editing & rebuilding (important)
- `public/` is the **protected** copy that Cloudflare serves. Do not edit files in `public/js` by hand.
- The readable source is in `source/`. After editing a file in `source/`, run:
  `cd tools && npm install && npm run build`  (this rewrites `public/`).
- **Keep this GitHub repository PRIVATE**, otherwise `source/` is public to everyone.
