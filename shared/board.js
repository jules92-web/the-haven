// Talks to the Apps Script (plans, comments, discussion), keeps "mine"/admin, and runs the Discussion board.
(function () {
  var H = window.Haven, $ = H.$, esc = H.esc;
  var B = H.board = { builds: [], notes: [], ok: 0, upgraded: false, failed: false };
  var listeners = [];
  B.onChange = function (fn) { listeners.push(fn); };
  function changed() { listeners.forEach(function (fn) { fn(); }); }

  var MINE_KEY = 'haven-my-plans', ADMIN_KEY = 'haven-admin-key';
  B.getMine = function () { try { return JSON.parse(localStorage.getItem(MINE_KEY) || '{}') || {}; } catch (e) { return {}; } };
  B.remember = function (id, code) { var m = B.getMine(); m[id] = code; try { localStorage.setItem(MINE_KEY, JSON.stringify(m)); } catch (e) {} };
  B.forget = function (id) { var m = B.getMine(); delete m[id]; try { localStorage.setItem(MINE_KEY, JSON.stringify(m)); } catch (e) {} };
  B.getAdmin = function () { try { return localStorage.getItem(ADMIN_KEY) || ''; } catch (e) { return ''; } };
  B.canChange = function (id) { return !!(B.getMine()[id] || B.getAdmin()); };

  // Why nothing can be sent right now, or '' if it can.
  B.blocked = function () {
    if (H.SAMPLE) return 'This is the sample page, so nothing is really saved.';
    if (!H.boardUrl()) return "This isn't switched on yet.";
    // An older script ignores the Haven and would file everything under the New Haven.
    if (H.haven.id !== 'new' && !B.upgraded) return "Can't post just yet. Wait a moment and try again.";
    return '';
  };
  B.post = function (obj) {
    obj.haven = H.haven.id;
    return fetch(H.boardUrl(), { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(obj) });
  };
  B.load = function () {
    var url = H.boardUrl();
    if (!url) { changed(); return Promise.resolve(); }
    return H.fetchText(url + (url.indexOf('?') < 0 ? '?' : '&') + 'haven=' + H.haven.id).then(function (t) {
      var j = JSON.parse(t);
      if (!j || !Array.isArray(j.builds)) throw new Error('bad');
      B.upgraded = !!j.haven;
      var usable = B.upgraded || H.haven.id === 'new';
      B.builds = usable ? j.builds : [];
      B.notes = usable && Array.isArray(j.notes) ? j.notes : [];
      B.ok = Date.now(); B.failed = false; changed();
    }).catch(function () { B.failed = true; changed(); });
  };

  // Delete buttons with an "are you sure" step, used for messages and comments.
  var confirming = null;
  B.deleteControls = function (id, what, kind) {
    if (!B.canChange(id)) return '';
    if (confirming === id) return '<span class="small">Delete this ' + what + '?</span> <button type="button" class="btn danger" data-xyes="' + esc(id) + '" data-kind="' + kind + '">Yes, delete</button> <button type="button" class="btn" data-xno="1">Keep it</button>';
    return '<button type="button" class="btn" data-xdel="' + esc(id) + '">' + (B.getMine()[id] ? 'Delete my ' + what : 'Delete (admin)') + '</button>';
  };
  function exists(kind, id) {
    var list = kind === 'note' ? B.notes : B.builds.reduce(function (a, b) { return a.concat(b.comments || []); }, []);
    return list.some(function (x) { return x.id === id; });
  }
  H.onClick('data-xdel', function (id) { confirming = id; changed(); });
  H.onClick('data-xno', function () { confirming = null; changed(); });
  H.onClick('data-xyes', function (id, el) {
    var kind = el.getAttribute('data-kind'), what = kind === 'note' ? 'message' : 'comment';
    var msg = $(kind === 'note' ? 'noteMsg' : 'buildsMsg');
    confirming = null; changed();
    if (B.blocked()) { msg.textContent = B.blocked(); return; }
    msg.textContent = 'Deleting…';
    B.post({ action: 'delete', kind: kind, id: id, code: B.getMine()[id] || '', admin: B.getAdmin() }).then(function () {
      setTimeout(function () { B.load().then(function () {
        if (exists(kind, id)) msg.textContent = 'That ' + what + " wasn't deleted. Only the person who wrote it (on the same phone or browser) or the Haven admin can delete it.";
        else { B.forget(id); msg.textContent = 'Deleted.'; }
      }); }, 3000);
    }).catch(function () { msg.textContent = "Couldn't delete right now. Check your connection and try again."; });
  });

  // ---------- discussion board ----------
  B.discussionHtml = function () {
    return '<section class="card" id="discussion" aria-label="Discussion"><h2>' + esc(H.haven.name) + ' discussion <span id="notesN"></span></h2>' +
      '<p class="small" style="margin-top:0">Share ideas, questions and thoughts about the ' + esc(H.haven.name) + '. Anyone can read these, so please keep them kind and don\'t include phone numbers or private details. Your message is shared with everyone who opens this page.</p>' +
      '<label for="nText">Your message</label><textarea id="nText" maxlength="500" placeholder="' + esc(H.haven.noteExample) + '"></textarea>' +
      '<div class="pub"><div><label for="nAuthor">Your first name (optional)</label><input type="text" id="nAuthor" maxlength="40" autocomplete="off"></div>' +
      '<div class="trap" aria-hidden="true"><label for="nWeb">Leave this empty</label><input type="text" id="nWeb" tabindex="-1" autocomplete="off"></div></div>' +
      '<div class="row"><button class="btn primary" id="postNote" type="button">Post message</button><span class="small" id="noteMsg" role="status"></span></div>' +
      '<div class="notes" id="notes"></div></section>' +
      '<div><p class="small" style="margin:0"><button type="button" class="btn" data-admin="1" style="padding:4px 10px;font-weight:400">Haven admin</button></p>' +
      '<div class="row" id="adminBox" hidden style="margin-top:8px"><input type="text" id="adminKey" aria-label="Admin key" placeholder="Admin key" style="max-width:240px;margin:0" autocomplete="off"><button type="button" class="btn" id="adminSave">Turn on admin mode</button></div></div>';
  };
  var lastNotes = null;
  function renderNotes() {
    $('notesN').textContent = B.notes.length ? '(' + B.notes.length + ')' : '';
    var empty = !H.boardUrl() ? "The discussion isn't switched on yet." :
      B.failed && !B.ok ? "Couldn't load the discussion right now." :
      !B.ok ? 'Loading messages…' :
      (!B.upgraded && H.haven.id !== 'new') ? "This discussion isn't ready yet." : 'Nobody has posted yet. Be the first!';
    var stale = B.failed && B.ok ? '<p class="small" style="margin:0">Couldn\'t refresh, showing messages from ' + H.clock(B.ok) + '</p>' : '';
    var html = stale + (B.notes.length ? B.notes.map(function (n) {
      return '<article class="note"><p>' + esc(n.text) + '</p><div class="small">' + (n.author ? esc(n.author) + ' · ' : '') + esc(H.day(n.time)) + '</div><div class="del">' + B.deleteControls(n.id, 'message', 'note') + '</div></article>';
    }).join('') : '<p class="small" style="margin:0">' + empty + '</p>');
    if (html !== lastNotes) $('notes').innerHTML = lastNotes = html;
  }

  var noteBusy = false;
  function postNote() {
    var text = $('nText').value.trim(), author = $('nAuthor').value.trim(), msg = $('noteMsg');
    if (B.blocked()) { msg.textContent = B.blocked(); return; }
    if (!text) { msg.textContent = 'Please write a message first.'; $('nText').focus(); return; }
    if (noteBusy) return;
    var id = H.rnd(6), code = H.rnd(10); noteBusy = true; $('postNote').disabled = true; msg.textContent = 'Posting…';
    B.post({ action: 'note', id: id, code: code, text: text, author: author, website: $('nWeb').value })
      .then(function () {
        B.remember(id, code); $('nText').value = ''; msg.textContent = 'Posted! It should show below in a few seconds.';
        B.notes.unshift({ id: id, time: new Date().toISOString(), text: text, author: author }); renderNotes();
        setTimeout(B.load, 3000);
      }).catch(function () { msg.textContent = "Couldn't post. Check your connection and try again."; })
      .then(function () { setTimeout(function () { noteBusy = false; $('postNote').disabled = false; }, 3000); });
  }

  // ---------- admin mode ----------
  function adminSave() {
    var k = $('adminKey').value.trim(); if (!k) return;
    if (H.SAMPLE || !H.boardUrl()) { H.notice('Admin mode is not available on the sample page.'); return; }
    $('adminSave').disabled = true;
    fetch(H.boardUrl(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'checkadmin', admin: k }) })
      .then(function (r) { return r.json(); }).then(function (j) {
        if (j && j.ok) { try { localStorage.setItem(ADMIN_KEY, k); } catch (e) {} $('adminKey').value = ''; $('adminBox').hidden = true; changed(); H.notice('Admin mode is on for this device. You can now edit or delete anything people have published.', true); }
        else H.notice("That key isn't right, so admin mode stays off.");
      }).catch(function () { H.notice("Couldn't check the key. Make sure the script has been updated (New version), then try again."); })
      .then(function () { $('adminSave').disabled = false; });
  }
  H.onClick('data-admin', function () {
    if (B.getAdmin()) { try { localStorage.removeItem(ADMIN_KEY); } catch (e) {} changed(); H.notice('Admin mode is off on this device.', true); return; }
    $('adminBox').hidden = !$('adminBox').hidden; if (!$('adminBox').hidden) $('adminKey').focus();
  });

  // Call once the page markup (including discussionHtml) is in place.
  B.start = function () {
    $('postNote').addEventListener('click', postNote);
    $('adminSave').addEventListener('click', adminSave);
    B.onChange(renderNotes);
    renderNotes();
  };
})();
