// ============================================================================
// @NS — 1,000 Arabic Words — Google Sheet Payment Logger (Apps Script)
// Target Sheet: https://docs.google.com/spreadsheets/d/1FAJptQutPHd7Mq-DDc_pGAClkgei3BbDC1sNAJut4qE/edit
//
// SETUP:
// 1. Open your Google Sheet -> Extensions -> Apps Script
// 2. Delete existing code and paste this entire script -> Save
// 3. Click Deploy -> New deployment -> Select type: Web app
//    - Execute as: Me
//    - Who has access: Anyone
// 4. Click Deploy -> Authorize -> Copy the Web App URL (ends with /exec)
// 5. Paste that URL into /admin -> Live Settings -> Google Sheets Backup Webhook URL
//    (or into wrangler.toml -> SHEET_WEBHOOK_URL)
// ============================================================================

const SHEET_ID = "1FAJptQutPHd7Mq-DDc_pGAClkgei3BbDC1sNAJut4qE";

function getTargetSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(SHEET_ID);
  const sheet = ss.getSheets()[0];
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(["Date & Time (BD)", "Method", "Phone", "TrxID", "Amount (BDT)", "Unlock Code", "Status"]);
    sheet.getRange(1, 1, 1, 7).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function doGet() {
  return ContentService
    .createTextOutput(JSON.stringify({ ok: true, service: "@NS 1,000 Arabic Words Sheet Logger" }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    const data = JSON.parse(raw);
    const sheet = getTargetSheet();
    const bdTime = Utilities.formatDate(new Date(), "Asia/Dhaka", "yyyy-MM-dd hh:mm:ss a");

    sheet.appendRow([
      bdTime,
      data.method || "bKash Payment",
      "'" + String(data.phone || ""),
      String(data.trx || "").toUpperCase(),
      Number(data.amount || 30),
      String(data.code || ""),
      String(data.status || "approved")
    ]);

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
