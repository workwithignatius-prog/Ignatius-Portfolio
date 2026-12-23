/**
 * The itsigni.com lead sheet: every message sent through the site's contact form becomes a row here.
 *
 * The site's mail route (the Cloudflare Worker in worker/src/index.js) emails each message to
 * hello@itsigni.com and also posts it to this script. The script lives in the sheet
 * (Extensions > Apps Script) and runs as a web app. The README's "Lead sheet" section has the steps.
 *
 * Columns are found by their header, so you can move them around or add your own. If a header
 * below goes missing, it is added back at the end, so nothing is lost.
 */

const TAB = "Leads";
const HEADERS = ["Received", "Name", "Email", "Topic", "Message", "Link", "Status", "Notes"];
const STATUSES = ["New", "Replied", "Done"];
const WHEN = "ddd d mmm yyyy, h:mm am/pm";
const MAX = { name: 80, email: 254, topic: 60, message: 5000, link: 200, url: 300 }; // the form's own limits

/**
 * Run this once from the editor: pick setUp next to the Run button, then click Run. The first time,
 * Google asks you to allow the script to edit your spreadsheets. It then remembers which spreadsheet
 * is the lead sheet, which a web app can't work out by itself. Running it again does no harm.
 */
function setUp() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  PropertiesService.getScriptProperties().setProperty("SHEET_ID", book.getId());
  columns_(leadsTab_(book));
  console.log("Connected to \"" + book.getName() + "\". Next: Deploy > New deployment > Web app.");
}

/** Each message from the contact form arrives here, as JSON. */
function doPost(e) {
  let lead = null;
  try {
    lead = JSON.parse(e.postData.contents);
  } catch (err) {
    lead = null;
  }
  if (!lead || typeof lead !== "object") return answer_({ ok: false, error: "unreadable" });

  const name = clean_(lead.name, MAX.name);
  const email = clean_(lead.email, MAX.email);
  const message = clean_(lead.message, MAX.message);
  if (!name || !email || !message) return answer_({ ok: false, error: "incomplete" });

  const book = openBook_();
  if (!book) return answer_({ ok: false, error: "not_set_up" });

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return answer_({ ok: false, error: "busy" });
  try {
    const sheet = leadsTab_(book);
    const col = columns_(sheet);
    const sent = new Date(lead.sentAt);
    const link = clean_(lead.link, MAX.link);
    const url = clean_(lead.linkUrl, MAX.url);
    const row = new Array(sheet.getLastColumn()).fill("");
    row[col.Received - 1] = isNaN(sent.getTime()) ? new Date() : sent;
    row[col.Name - 1] = literal_(name);
    row[col.Email - 1] = literal_(email);
    row[col.Topic - 1] = literal_(clean_(lead.topic, MAX.topic) || "Something else");
    row[col.Message - 1] = literal_(message);
    row[col.Link - 1] = literal_(link);
    row[col.Status - 1] = "New";
    sheet.appendRow(row);

    // The email address and a web link become clickable. If Sheets won't take a link, the text stays.
    const at = sheet.getLastRow();
    linkUp_(sheet.getRange(at, col.Email), email, "mailto:" + email.replace(/[%?#&]/g, encodeURIComponent));
    if (link && /^https?:\/\/[^\s"<>]+$/i.test(url)) linkUp_(sheet.getRange(at, col.Link), link, url);
    SpreadsheetApp.flush();
  } catch (err) {
    console.error(err);
    return answer_({ ok: false, error: "failed", detail: String((err && err.message) || err).slice(0, 200) });
  } finally {
    lock.releaseLock();
  }
  return answer_({ ok: true });
}

/** Opening the web app's address in a browser says whether it's connected. It never shows the sheet. */
function doGet() {
  return ContentService.createTextOutput(openBook_()
    ? "The itsigni.com lead sheet is connected. Messages from the contact form go to its " + TAB + " tab."
    : "The lead sheet isn't connected yet. In the sheet, open Extensions > Apps Script and run setUp.");
}

/* ---------- Helpers (a name ending in _ keeps it out of the editor's Run menu) ---------- */

// The lead sheet, found by the ID that setUp saved. Falls back to the sheet this script is attached to.
function openBook_() {
  try {
    const id = PropertiesService.getScriptProperties().getProperty("SHEET_ID");
    return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  } catch (err) {
    return null;
  }
}

// The Leads tab. In a brand-new spreadsheet, the empty first tab becomes it.
function leadsTab_(book) {
  const sheet = book.getSheetByName(TAB);
  if (sheet) return sheet;
  const sheets = book.getSheets();
  if (sheets.length === 1 && sheets[0].getLastRow() === 0) return sheets[0].setName(TAB);
  return book.insertSheet(TAB);
}

// Where each header is, as { Received: 1, Name: 2, ... }. An empty tab gets the headers first.
function columns_(sheet) {
  if (sheet.getLastRow() === 0) layOut_(sheet);
  let last = sheet.getLastColumn();
  const found = sheet.getRange(1, 1, 1, Math.max(last, 1)).getValues()[0].map((h) => String(h).trim().toLowerCase());
  const col = {};
  HEADERS.forEach((header) => {
    const i = found.indexOf(header.toLowerCase());
    if (i >= 0) {
      col[header] = i + 1;
      return;
    }
    last += 1;
    if (last > sheet.getMaxColumns()) sheet.insertColumnAfter(sheet.getMaxColumns());
    sheet.getRange(1, last).setValue(header).setFontWeight("bold");
    col[header] = last;
  });
  return col;
}

// Headers and formats for an empty tab. (The itsigni.com lead sheet was made with these already.)
function layOut_(sheet) {
  sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS])
    .setFontWeight("bold").setFontColor("#f5f0e6").setBackground("#1c1a17");
  sheet.setFrozenRows(1);
  const rows = sheet.getMaxRows() - 1;
  if (rows < 1) return;
  sheet.getRange(2, 1, rows, HEADERS.length).setVerticalAlignment("top");
  sheet.getRange(2, HEADERS.indexOf("Received") + 1, rows, 1).setNumberFormat(WHEN);
  sheet.getRange(2, HEADERS.indexOf("Message") + 1, rows, 1).setWrap(true);
  sheet.getRange(2, HEADERS.indexOf("Status") + 1, rows, 1)
    .setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).build());
}

// A visitor's words go in exactly as typed: the leading apostrophe stops Sheets reading them as a
// formula, a number or a date, and it doesn't show in the cell.
function literal_(text) {
  return text ? "'" + text : "";
}

// Text from the form, without control characters and cut to the form's limits. Anything else is "".
function clean_(value, max) {
  return typeof value === "string" ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, max) : "";
}

function linkUp_(range, text, url) {
  try {
    range.setRichTextValue(SpreadsheetApp.newRichTextValue().setText(text).setLinkUrl(url).build());
  } catch (err) {
    console.warn("Left " + range.getA1Notation() + " without a link: " + err);
  }
}

function answer_(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
