# @NS — 1,000 Arabic Words (v2.3 Device Lock + Usage & Value Analytics)

## What's New in v2.3
1. **Strict 1 Payment = 1 Device Lock:**
   - Every paid unlock code is automatically bound to the first device that activates it (`device_id` stored in Cloudflare D1).
   - Sharing the code on a second phone/PC is automatically blocked with a clear Bangla message.
   - Includes a 1-click **Reset Device** button inside `/admin -> Payments` if a genuine customer changes phones.
2. **User Usage & Value Analytics (`/admin -> Usage & Value`):**
   - Tracks how many times each user opens the app (`Opens`), total word taps (`Word Taps`), words mastered (`x/1000`), quizzes played, active learning minutes, and last active time.
   - Automatic **Value Score** (`High`, `Good`, `Mid`, `Low`) and **Repeat Users %** so you can measure real engagement and value.
3. **All v2.2 Features Preserved:**
   - Right-click & DevTools shortcuts disabled, obfuscated JS, encrypted `curriculum.bin`, 1,000 English+Bangla floating word pills, custom `@NS 1000` badge-free PWA install, Aurora Royal UI, and ৳30 bKash Payment.
