/**
 * @OnlyCurrentDoc
 *
 * استقبال آراء المتدربين وطلبات موقع Zein Joukhadar في Google Sheets
 * =====================================================================
 * التركيب (مرة واحدة):
 *  1. افتحي https://sheets.new وسمّي الجدول مثلاً «آراء وطلبات الموقع».
 *  2. من القائمة: Extensions ← Apps Script.
 *  3. احذفي الكود الموجود، والصقي هذا الملف كاملاً، ثم اضغطي Save.
 *  4. Deploy ← New deployment ← النوع Web app:
 *       Execute as: Me
 *       Who has access: Anyone
 *     ثم Deploy، ووافقي على الصلاحيات (هذا الجدول فقط، وإرسال بريد إليكِ).
 *  5. انسخي رابط Web app الذي ينتهي بـ /exec والصقيه في لوحة التحكم:
 *     «الآراء والأرقام والصور» ← «ظهور الآراء تلقائياً»، ثم «نشر التعديلات».
 *
 * الآراء: كل رأي وافق صاحبه على نشره يظهر على الموقع فوراً، ويصلك بريد به.
 *   لإخفائه: من لوحة التحكم، أو اكتبي «لا» في عمود «ظاهر على الموقع».
 *   لحذفه نهائياً: احذفي سطره من الجدول.
 * الطلبات: يمكن استعمال الرابط نفسه في «التواصل والطلبات» لحفظ طلبات التسجيل (اختياري).
 */

// البريد الذي تصله الإشعارات. اتركيه فارغاً ليُرسل إلى صاحب الحساب.
const NOTIFY_EMAIL = "";
// true: يظهر الرأي فور إرساله. false: يُحفظ مخفياً حتى تكتبي «نعم» في عمود «ظاهر على الموقع».
const SHOW_AT_ONCE = true;

const REVIEW = "رأي متدرب", SHOWN = "ظاهر على الموقع", ID = "المعرّف", CONSENT = "الموافقة على النشر", WHEN = "تاريخ الاستلام";

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    let data = JSON.parse(e.postData.contents || "{}");
    const kind = String(data["نوع الطلب"] || "طلبات").slice(0, 90), isReview = kind === REVIEW;
    if (data.website) return json({ ok: true });          // hidden field: only robots fill it
    delete data.website;

    if (isReview) {
      const bad = checkReview(data); if (bad) return json({ ok: false, error: bad });
      const cache = CacheService.getScriptCache(), n = Number(cache.get("count") || 0);
      const same = "t" + Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, data["الاسم"] + "|" + data["الرأي"], Utilities.Charset.UTF_8));
      if (cache.get(same)) return json({ ok: true, repeated: true });
      if (n >= 40) return json({ ok: false, error: "busy" });
      cache.put("count", String(n + 1), 3600); cache.put(same, "1", 21600); cache.remove("reviews");
      data[ID] = Utilities.getUuid().slice(0, 13);
      data[SHOWN] = SHOW_AT_ONCE && data[CONSENT] === "نعم" ? "نعم" : "لا";
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(kind) || ss.insertSheet(kind);
    // headers: keep existing ones, add any new field at the end
    const keys = Object.keys(data).slice(0, 40);
    let headers = sheet.getLastRow() ? sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].filter(String) : [];
    if (!headers.length) headers = [WHEN];
    keys.forEach(function (k) { if (headers.indexOf(k) === -1) headers.push(k); });
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold");
    sheet.setFrozenRows(1);
    sheet.appendRow(headers.map(function (h) { return h === WHEN ? new Date() : (data[h] != null ? plain(data[h]) : ""); }));

    try {
      const to = NOTIFY_EMAIL || Session.getEffectiveUser().getEmail();
      const body = keys.map(function (k) { return k + ": " + data[k]; }).join("\n");
      const note = isReview ? (data[SHOWN] === "نعم" ? "\n\nهذا الرأي ظاهر الآن على الموقع. لإخفائه: لوحة التحكم ← الآراء والأرقام والصور." : "\n\nهذا الرأي غير ظاهر على الموقع.") : "";
      if (to) MailApp.sendEmail(to, (isReview ? "رأي جديد من متدرب: " : "طلب جديد من الموقع: " + kind + " ") + (isReview ? data["الاسم"] : ""), body + note + "\n\nالجدول: " + ss.getUrl());
    } catch (err) { /* the daily mail limit must not lose the request: it is saved in the sheet */ }

    return json({ ok: true, shown: isReview && data[SHOWN] === "نعم", review: isReview ? publicReview(data, new Date()) : undefined });
  } catch (err) {
    return json({ ok: false, error: "failed" });
  } finally {
    lock.releaseLock();
  }
}

/* the site asks here for the reviews it may show; nothing else in the sheet is ever sent */
function doGet(e) {
  if (!e || !e.parameter || !e.parameter.reviews) return ContentService.createTextOutput("يعمل. هذا الرابط يستقبل آراء وطلبات الموقع.");
  const cache = CacheService.getScriptCache(), ready = cache.get("reviews");
  if (ready) return ContentService.createTextOutput(ready).setMimeType(ContentService.MimeType.JSON);
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(REVIEW), list = [];
  if (sheet && sheet.getLastRow() > 1) {
    const rows = sheet.getDataRange().getValues(), head = rows[0];
    for (let i = rows.length - 1; i > 0 && list.length < 60; i--) {
      const r = {}; head.forEach(function (h, c) { r[h] = rows[i][c]; });
      if (String(r[SHOWN]).trim() === "نعم" && String(r[CONSENT]).trim() === "نعم" && r["الرأي"]) list.push(publicReview(r, r[WHEN]));
    }
  }
  const out = JSON.stringify({ ok: true, reviews: list });
  try { cache.put("reviews", out, 60); } catch (err) { /* too long to keep: read the sheet each time */ }
  return ContentService.createTextOutput(out).setMimeType(ContentService.MimeType.JSON);
}

function publicReview(r, when) {
  return { id: String(r[ID] || ""), name: String(r["الاسم"]), training: String(r["التدريب"] || ""), tid: String(r["معرّف التدريب"] || ""), rating: Number(r["التقييم"]) || null, text: String(r["الرأي"]), at: when instanceof Date ? when.toISOString().slice(0, 10) : "" };
}
function checkReview(d) {
  const allowed = ["نوع الطلب", "الاسم", "التدريب", "معرّف التدريب", "التقييم", "الرأي", CONSENT];
  Object.keys(d).forEach(function (k) { if (allowed.indexOf(k) === -1) delete d[k]; });
  ["الاسم", "التدريب", "معرّف التدريب", "الرأي"].forEach(function (k) { d[k] = String(d[k] || "").replace(/[\u0000-\u0009\u000B-\u001F]/g, " ").trim(); });
  const stars = Number(d["التقييم"]);
  if (d["الاسم"].length < 2 || d["الاسم"].length > 60 || d["التدريب"].length > 120 || d["معرّف التدريب"].length > 60) return "name";
  if (d["الرأي"].length < 10) return "short";
  if (d["الرأي"].length > 700) return "long";
  if ([1, 2, 3, 4, 5].indexOf(stars) === -1) return "stars";
  if (/https?:|www\.|<\/?[a-z]|\b[a-z0-9-]+\.(com|net|org|ru|info|xyz|top|shop|io|me|link)\b/i.test(d["الاسم"] + " " + d["الرأي"])) return "link";
  d["التقييم"] = stars; d[CONSENT] = d[CONSENT] === "نعم" ? "نعم" : "لا";
  return "";
}
/* text only: a value that starts like a formula must not run inside the sheet */
function plain(v) { if (typeof v === "number") return v; const t = String(v).slice(0, 2000); return /^[=+\-@]/.test(t) ? "'" + t : t; }
function json(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
