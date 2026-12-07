// Haven Pack Planners – saves, lists, edits and removes published plans, comments and discussion messages.
// Paste this into the "Haven plans" Google Sheet: Extensions > Apps Script. It contains no passwords.
// After changing it: Deploy > Manage deployments > pencil > Version: New version > Deploy.
var MAX_PLANS_SHOWN = 100;
var MAX_NOTES_SHOWN = 200;
var MAX_COMMENTS_PER_PLAN = 100;
// Plans tab columns:    A time, B plan name, C made by, D dogs, E hidden (x), F plan data, G plan id, H owner code, I Haven
// Notes tab columns:    A time, B note, C made by, D hidden (x), E note id, F owner code, G Haven
// Comments tab columns: A time, B comment, C made by, D hidden (x), E comment id, F owner code, G plan id
// A row with an empty Haven counts as New Haven.

// Finds a tab, creating it with its headings if needed.
function tab_(name, headings) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    try {
      sh = ss.insertSheet(name);
      sh.appendRow(headings);
      sh.setFrozenRows(1);
    } catch (x) { sh = ss.getSheetByName(name); }     // two visitors at once: the other one made it
  }
  return sh;
}
// Adds a heading to an existing tab that doesn't have it yet.
function heading_(sh, cell, text) {
  if (!sh.getRange(cell).getValue()) sh.getRange(cell).setValue(text);
}
function sheet_() {
  var sh = tab_('Plans', ['Time', 'Plan name', 'Made by', 'Dogs', 'Hide? (type x)', 'Plan data', 'Plan id', 'Owner code', 'Haven']);
  heading_(sh, 'G1', 'Plan id'); heading_(sh, 'H1', 'Owner code'); heading_(sh, 'I1', 'Haven');
  return sh;
}
function notesSheet_() {
  var sh = tab_('Notes', ['Time', 'Note', 'Made by', 'Hide? (type x)', 'Note id', 'Owner code', 'Haven']);
  heading_(sh, 'G1', 'Haven');
  return sh;
}
function commentsSheet_() {
  return tab_('Comments', ['Time', 'Comment', 'Made by', 'Hide? (type x)', 'Comment id', 'Owner code', 'Plan id']);
}
// "main" or "Main Haven" means the Main Haven. Anything else, including nothing, means the New Haven.
function haven_(v) {
  return /^\s*main/i.test(String(v || '')) ? 'Main Haven' : 'New Haven';
}
// The admin key is typed by you in the "Settings" tab, cell B1. Leave it empty to switch admin deleting off.
function adminKey_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName('Settings');
  if (!sh) {
    sh = ss.insertSheet('Settings');
    sh.getRange('A1').setValue('Admin key (type a password only you know in B1)');
  }
  return String(sh.getRange('B1').getValue() || '').trim();
}
function reply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
// Stops a typed value from being read as a spreadsheet formula.
function safe_(s) {
  s = String(s || '').replace(/[\r\n\t]+/g, ' ').trim();
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
function token_(s) {
  s = String(s || '');
  return /^[A-Za-z0-9]{6,40}$/.test(s) ? s : '';
}
function newId_(d) {
  return token_(d.id) || Utilities.getUuid().replace(/-/g, '').slice(0, 12);
}
// May this request change a row owned by "owner"? Yes for the person who made it, or the admin.
function allowed_(d, owner) {
  var admin = adminKey_();
  if (admin !== '' && String(d.admin || '') === admin) return true;
  owner = String(owner || '');
  return owner !== '' && owner === String(d.code || '');
}
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var d = JSON.parse(e.postData.contents);
    if (d.website) return reply_({ ok: true });            // hidden trap field: bots fill it in
    lock.waitLock(10000);
    if (d.action === 'checkadmin') { var k = adminKey_(); return reply_({ ok: k !== '' && String(d.admin || '') === k }); }
    if (d.action === 'note') {
      var text = safe_(d.text).slice(0, 500);
      if (!text) return reply_({ ok: false });
      notesSheet_().appendRow([new Date(), text, safe_(d.author).slice(0, 40), '', newId_(d), token_(d.code), haven_(d.haven)]);
      return reply_({ ok: true });
    }
    if (d.action === 'comment') return addComment_(d);
    if (d.action === 'delete' && d.kind === 'note') return hideRow_(notesSheet_(), d);
    if (d.action === 'delete' && d.kind === 'comment') return hideRow_(commentsSheet_(), d);
    if (d.action === 'delete') return deletePlan_(d);
    var title = safe_(d.title).slice(0, 60);
    var author = safe_(d.author).slice(0, 40);
    if (!title) return reply_({ ok: false });
    var clean = {}, count = 0;
    Object.keys(d.place || {}).slice(0, 40).forEach(function (zone) {
      var list = d.place[zone];
      if (!Array.isArray(list)) return;
      clean[String(zone).slice(0, 20)] = list.slice(0, 200).map(function (n) { return String(n).slice(0, 80); });
      count += clean[String(zone).slice(0, 20)].length;
    });
    if (!count || count > 300) return reply_({ ok: false });
    if (d.action === 'update') return updatePlan_(d, title, author, count, clean);
    sheet_().appendRow([new Date(), title, author, count, '', JSON.stringify(clean), newId_(d), token_(d.code), haven_(d.haven)]);
    return reply_({ ok: true });
  } catch (err) {
    return reply_({ ok: false });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}
// The row (as { i, values }) of a plan, or null. Very old rows have no id and are known by row number.
function findPlan_(sh, id) {
  var rows = sh.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][6] || 'r' + (i + 1)) === String(id)) return { i: i, values: rows[i] };
  }
  return null;
}
// Overwrites an existing plan in place. Its Haven never changes.
function updatePlan_(d, title, author, count, clean) {
  var sh = sheet_(), p = findPlan_(sh, d.id);
  if (!p || String(p.values[4]).trim() !== '' || !allowed_(d, p.values[7])) return reply_({ ok: false });   // hidden or deleted plans stay as they are
  sh.getRange(p.i + 1, 1, 1, 4).setValues([[new Date(), title, author, count]]);
  sh.getRange(p.i + 1, 6).setValue(JSON.stringify(clean));
  return reply_({ ok: true });
}
// "Deleting" hides the row (puts an x in column E) so you can always bring a plan back.
function deletePlan_(d) {
  var sh = sheet_(), p = findPlan_(sh, d.id);
  if (!p || !allowed_(d, p.values[7])) return reply_({ ok: false });
  sh.getRange(p.i + 1, 5).setValue('x');
  return reply_({ ok: true });
}
// Messages and comments share one layout: hidden in column D, id in E, owner code in F.
function hideRow_(sh, d) {
  var rows = sh.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][4]) !== String(d.id)) continue;
    if (!allowed_(d, rows[i][5])) return reply_({ ok: false });
    sh.getRange(i + 1, 4).setValue('x');
    return reply_({ ok: true });
  }
  return reply_({ ok: false });
}
function addComment_(d) {
  var text = safe_(String(d.text || '').slice(0, 500));
  if (!text) return reply_({ ok: false });
  var plans = sheet_(), p = findPlan_(plans, d.plan);
  if (!p || String(p.values[4]).trim() !== '') return reply_({ ok: false });
  // Write the id down for very old plans, so comments stay with them even if rows move.
  if (!p.values[6]) plans.getRange(p.i + 1, 7).setValue(String(d.plan));
  commentsSheet_().appendRow([new Date(), text, safe_(d.author).slice(0, 40), '', newId_(d), token_(d.code), String(d.plan)]);
  return reply_({ ok: true });
}
// Visible comments, oldest first, grouped by plan id.
function comments_() {
  var rows = commentsSheet_().getDataRange().getValues(), by = {};
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    if (String(r[3]).trim() !== '' || !r[4]) continue;
    (by['p' + r[6]] = by['p' + r[6]] || []).push({ id: String(r[4]), time: new Date(r[0]).toISOString(), text: String(r[1]), author: String(r[2]) });
  }
  return by;
}
// ?haven=new or ?haven=main. With no haven (the older page) you get the New Haven.
function doGet(e) {
  var haven = haven_(e && e.parameter && e.parameter.haven);
  var rows = sheet_().getDataRange().getValues(), by = comments_();
  var out = [];
  for (var i = rows.length - 1; i >= 1 && out.length < MAX_PLANS_SHOWN; i--) {
    var r = rows[i];
    if (String(r[4]).trim() !== '' || haven_(r[8]) !== haven) continue;   // hidden, deleted, or the other Haven
    try {
      var id = String(r[6] || 'r' + (i + 1));
      out.push({ id: id, time: new Date(r[0]).toISOString(), title: r[1], author: r[2], place: JSON.parse(r[5]), comments: (by['p' + id] || []).slice(-MAX_COMMENTS_PER_PLAN) });
    } catch (x) {}
  }
  var nrows = notesSheet_().getDataRange().getValues(), notes = [];
  for (var j = nrows.length - 1; j >= 1 && notes.length < MAX_NOTES_SHOWN; j--) {
    var n = nrows[j];
    if (String(n[3]).trim() !== '' || !n[4] || haven_(n[6]) !== haven) continue;
    notes.push({ id: String(n[4]), time: new Date(n[0]).toISOString(), text: n[1], author: n[2] });
  }
  return reply_({ haven: haven, builds: out, notes: notes });
}
