/**
 * Google Apps Script for "Little Apps" — Secure App Suggestion Form
 *
 * Features:
 * - Payload size guard & strict field validation
 * - Global burst / DDoS rate limiting via CacheService
 * - Per-email rate limiting & duplicate submission caching (SHA-256)
 * - Concurrency safety via LockService
 * - Bot protection (honeypot + minimum fill-time check)
 * - Google Sheets formula-injection sanitization
 * - Email notification to chandakpiyush4@gmail.com via MailApp
 *
 * Setup:
 * 1. Create a Google Sheet (e.g. "App Suggestions").
 * 2. Open Extensions -> Apps Script.
 * 3. Paste this entire file into Code.gs and save.
 * 4. Click Deploy -> New deployment -> Select type: Web app.
 * 5. Set "Execute as" = Me, and "Who has access" = Anyone.
 * 6. Authorize (grant Sheets + Mail permissions) and copy the Web app URL.
 * 7. Paste that URL into APPS_SCRIPT_URL in app.js.
 */

const CONFIG = {
  SHEET_NAME: "Suggestions",
  NOTIFY_EMAIL: "chandakpiyush4@gmail.com",
  MAX_PAYLOAD_BYTES: 4096,
  GLOBAL_MAX_PER_MIN: 20,      // DDoS / burst limit across all users
  EMAIL_MAX_PER_10MIN: 3,      // Max submissions per email in 10 minutes
  DUPLICATE_TTL_SEC: 900,      // 15 minutes duplicate content block
  MIN_FILL_TIME_MS: 1500,      // Reject instant bot submissions (< 1.5s)
  LOCK_TIMEOUT_MS: 5000
};

function doPost(e) {
  const lock = LockService.getScriptLock();

  try {
    // 1. Payload presence & size guard (before acquiring lock or opening sheet)
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : "";
    if (!raw || raw.length > CONFIG.MAX_PAYLOAD_BYTES) {
      return jsonResponse({ ok: false, error: "Invalid or oversized payload." });
    }

    // 2. Global burst / DDoS rate limiting via CacheService
    const cache = CacheService.getScriptCache();
    if (isGlobalRateLimited(cache)) {
      return jsonResponse({ ok: false, error: "Too many requests. Please try again shortly." });
    }

    // 3. Parse JSON safely
    let data;
    try {
      data = JSON.parse(raw);
    } catch (_) {
      return jsonResponse({ ok: false, error: "Malformed JSON payload." });
    }

    // 4. Bot protection: honeypot & minimum fill-time
    if (data.website && String(data.website).trim() !== "") {
      // Silently pretend success for bots
      return jsonResponse({ ok: true, message: "Suggestion received." });
    }

    if (data.elapsedMs !== undefined && Number(data.elapsedMs) < CONFIG.MIN_FILL_TIME_MS) {
      return jsonResponse({ ok: false, error: "Submission was too fast. Please try again." });
    }

    // 5. Validate & normalize fields
    const userName = cleanText(data.userName, 80);
    const email = cleanText(data.email, 120).toLowerCase();
    const description = cleanText(data.description, 1000);

    if (userName.length < 2) {
      return jsonResponse({ ok: false, error: "Please enter your name (at least 2 characters)." });
    }
    if (!isValidEmail(email)) {
      return jsonResponse({ ok: false, error: "Please enter a valid email address." });
    }
    if (description.length < 10) {
      return jsonResponse({ ok: false, error: "Please describe your idea (at least 10 characters)." });
    }

    // 6. Per-email rate limiting & duplicate submission check
    if (isEmailRateLimited(cache, email)) {
      return jsonResponse({ ok: false, error: "Rate limit reached for this email. Please wait a few minutes." });
    }

    const contentHash = sha256Hex(email + "|" + description.toLowerCase());
    if (cache.get("dup_" + contentHash)) {
      return jsonResponse({ ok: false, error: "Duplicate submission detected." });
    }

    // 7. Acquire script lock before writing to Sheet
    if (!lock.tryLock(CONFIG.LOCK_TIMEOUT_MS)) {
      return jsonResponse({ ok: false, error: "Server busy. Please retry in a moment." });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(CONFIG.SHEET_NAME);

    if (!sheet) {
      sheet = ss.insertSheet(CONFIG.SHEET_NAME);
      sheet.appendRow(["Timestamp", "Name", "Email", "Description"]);
      sheet.getRange(1, 1, 1, 4).setFontWeight("bold");
      sheet.setFrozenRows(1);
    }

    // Sanitize against spreadsheet formula injection (=, +, -, @)
    sheet.appendRow([
      new Date(),
      sanitizeForSheet(userName),
      sanitizeForSheet(email),
      sanitizeForSheet(description)
    ]);

    // Mark duplicate hash in cache after successful write
    cache.put("dup_" + contentHash, "1", CONFIG.DUPLICATE_TTL_SEC);

    // 8. Send email notification to chandakpiyush4@gmail.com
    sendNotificationEmail(userName, email, description);

    return jsonResponse({ ok: true, message: "Suggestion saved." });
  } catch (err) {
    return jsonResponse({ ok: false, error: "Server error: " + String(err) });
  } finally {
    try {
      lock.releaseLock();
    } catch (_) {
      // Lock was not held
    }
  }
}

function isGlobalRateLimited(cache) {
  const minuteBucket = Math.floor(Date.now() / 60000);
  const key = "global_rl_" + minuteBucket;
  const count = Number(cache.get(key) || "0") + 1;
  cache.put(key, String(count), 70);
  return count > CONFIG.GLOBAL_MAX_PER_MIN;
}

function isEmailRateLimited(cache, email) {
  const bucket = Math.floor(Date.now() / 600000); // 10-minute window
  const key = "email_rl_" + sha256Hex(email) + "_" + bucket;
  const count = Number(cache.get(key) || "0") + 1;
  cache.put(key, String(count), 620);
  return count > CONFIG.EMAIL_MAX_PER_10MIN;
}

function sendNotificationEmail(userName, email, description) {
  try {
    if (MailApp.getRemainingDailyQuota() <= 0) {
      return;
    }

    const subject = "New Little Apps Suggestion from " + userName;
    const plainBody =
      "You received a new app suggestion!\n\n" +
      "Name: " + userName + "\n" +
      "Email: " + email + "\n" +
      "Description:\n" + description + "\n\n" +
      "Submitted at: " + new Date().toISOString();

    const htmlBody =
      '<div style="font-family:sans-serif;max-width:560px;line-height:1.5;color:#1e293b;">' +
      '<h2 style="color:#4f46e5;margin-bottom:12px;">New App Suggestion</h2>' +
      '<p><strong>Name:</strong> ' + escapeHtml(userName) + '</p>' +
      '<p><strong>Email:</strong> <a href="mailto:' + escapeHtml(email) + '">' + escapeHtml(email) + '</a></p>' +
      '<p><strong>Description:</strong></p>' +
      '<blockquote style="background:#f8fafc;border-left:4px solid #6366f1;padding:12px 16px;margin:8px 0;">' +
      escapeHtml(description).replace(/\n/g, "<br>") +
      "</blockquote>" +
      '<p style="font-size:12px;color:#64748b;margin-top:16px;">Logged in Google Sheet: ' +
      escapeHtml(CONFIG.SHEET_NAME) + "</p></div>";

    MailApp.sendEmail({
      to: CONFIG.NOTIFY_EMAIL,
      replyTo: email,
      subject: subject,
      body: plainBody,
      htmlBody: htmlBody
    });
  } catch (_) {
    // Do not fail the user's submission if email notification fails
  }
}

function cleanText(value, maxLen) {
  return String(value || "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, maxLen);
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function sanitizeForSheet(value) {
  const str = String(value || "");
  return /^[=+\-@\t\r]/.test(str) ? "'" + str : str;
}

function sha256Hex(input) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, input, Utilities.Charset.UTF_8);
  return bytes.map(b => ("0" + ((b & 0xff).toString(16))).slice(-2)).join("");
}

function escapeHtml(value) {
  return String(value || "").replace(/[&<>"']/g, function(ch) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[ch];
  });
}

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}
