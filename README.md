# @Shorif — 1,000 Arabic Words for Kids (v2.0 Cloudflare Edition)

## What's Upgraded
1. **140x Faster Load:** 7 MB single HTML split into ~50 KB app shell + 125 on-demand episode audio packs (`public/assets/ep/`) + 8 WebP images (`public/assets/images/`).
2. **PWA + Offline Mode:** Installable on Android/iOS (`manifest.json` + `sw.js`).
3. **Cloudflare Worker + D1 Backend (`src/worker.js`):**
   - Duplicate TrxID protection
   - Instant OR Manual Approval mode (toggleable live from `/admin`)
   - Code revocation & Custom Gift/Student Code Manager
   - Cloud Progress Sync across devices (by Unlock Code)
   - Automatic background logging to your existing Google Sheets webhook
4. **Built-in Admin Panel (`/admin`):** Manage payments, approve/revoke, export CSV, create student codes, and update bKash/Nagad number or price live without redeploying!

## Quick Deploy via GitHub Actions (No Local IDE Required)
1. Create a D1 database named `shorif-arabic-db` in Cloudflare Dashboard -> **Storage & Databases -> D1 SQL Database**. Copy its **Database ID**.
2. Open `wrangler.toml` and replace `REPLACE_WITH_YOUR_D1_DATABASE_ID` with your real Database ID.
3. Upload this project to a GitHub repository (`main` branch).
4. In GitHub Repo -> **Settings -> Secrets and variables -> Actions**, add:
   - `CLOUDFLARE_API_TOKEN` (from Cloudflare Profile -> API Tokens -> Edit Cloudflare Workers template)
   - `CLOUDFLARE_ACCOUNT_ID` (from Cloudflare Dashboard right sidebar)
5. Push or trigger **Actions -> Deploy to Cloudflare Workers**.
6. Set your Admin Password in Cloudflare Dashboard -> **Workers & Pages -> shorif-arabic-1000 -> Settings -> Variables and Secrets**:
   - Add Secret: `ADMIN_PASSWORD` = your strong password.
7. Open `https://shorif-arabic-1000.<your-subdomain>.workers.dev/admin`!
