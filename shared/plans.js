// Publishing plans, the list of published plans, and the comments under each one.
(function () {
  var H = window.Haven, $ = H.$, esc = H.esc, short = H.short;

  H.plansHtml = function (map) {
    return '<section class="card" aria-label="Publish your plan"><h2>Publish your plan</h2>' +
        '<p class="small" style="margin-top:0">Published plans are <b>public</b>: anyone with the link can see the plan name, your name if you add one, and the dog names in each room. Please don\'t put anything private in the name.</p>' +
        '<form id="pubForm" class="pub" autocomplete="off">' +
          '<div><label for="pTitle">Plan name (required)</label><input type="text" id="pTitle" maxlength="60" placeholder="' + esc(map.examplePlanName || '') + '"></div>' +
          '<div><label for="pAuthor">Your first name (optional)</label><input type="text" id="pAuthor" maxlength="40"></div>' +
          '<div class="trap" aria-hidden="true"><label for="pWeb">Leave this empty</label><input type="text" id="pWeb" tabindex="-1" autocomplete="off"></div></form>' +
        '<p class="small" id="editBanner" hidden style="margin:0 0 8px"></p>' +
        '<div class="row"><button class="btn primary" id="publish" type="button">Publish my plan</button><button class="btn" id="publishNew" type="button" hidden>Publish as a new plan</button><button class="btn" id="stopEdit" type="button" hidden>Stop editing</button><span class="small" id="pubMsg" role="status"></span></div></section>' +
      '<section class="card" aria-label="Published plans"><h2>Plans other people have published <span id="buildsN"></span></h2>' +
        '<p class="small" id="buildsMsg" role="status" style="margin-top:0"></p><div class="builds" id="builds"></div></section>';
  };

  // builder = { map, showFences(), rooms, renamed(zone), currentPlan(), load(place), undo(), title }
  H.startPlans = function (builder) {
    var B = H.board, rooms = builder.rooms;
    var editing = null;          // { id, title } while the builder holds a plan the person may overwrite
    var confirmPlan = null, pubBusy = false;
    var open = {}, drafts = {}, said = {};   // kept across refreshes: opened sections, half-typed comments, status lines

    // A saved plan with old zone ids moved to today's (two old yards may now be one).
    function today(saved) {
      var place = {};
      Object.keys(saved || {}).forEach(function (z) { var zz = builder.renamed(z); place[zz] = (place[zz] || []).concat((saved[z] || []).map(H.current)); });
      return place;
    }

    // ---------- copy as text ----------
    function planText(title, place) {
      // *stars* make bold in WhatsApp (and most chat apps)
      var lines = ['*' + (title || 'My plan') + '*', ''], total = 0;
      rooms.forEach(function (r) { var l = place[r.id]; if (l && l.length) { lines.push('*' + r.name + '*: ' + l.join(', ') + ' (' + l.length + ')'); total += l.length; } });
      if (place.chosen && place.chosen.length) { lines.push('*Not in a room yet*: ' + place.chosen.join(', ') + ' (' + place.chosen.length + ')'); total += place.chosen.length; }
      lines.push('', '*' + total + ' dogs* at the ' + H.haven.name + ' in this plan');
      return lines.join('\n');
    }
    function copyText(text, msgEl) {
      function done(ok) { msgEl.textContent = ok ? 'Copied! Paste it wherever you need it.' : "Couldn't copy. Please select the text yourself."; }
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(function () { done(true); }, function () { fallback(); }); } else fallback();
      function fallback() {
        var t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;left:-9999px;top:0';
        document.body.appendChild(t); t.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) {} t.remove(); done(ok);
      }
    }
    $('copyMine').addEventListener('click', function () {
      var plan = builder.currentPlan();
      if (!Object.keys(plan).length) { $('copyMsg').textContent = 'Nothing to copy yet. Add some dogs first.'; return; }
      copyText(planText($('pTitle').value.trim(), plan), $('copyMsg'));
    });

    // ---------- save as picture or PDF ----------
    var saving = false;
    // which = "mine" (what is in the builder) or the number of a published plan
    H.onClick('data-save', function (which, el) {
      var mine = which === 'mine', b = mine ? null : B.builds[+which], msg = $(mine ? 'copyMsg' : 'buildsMsg');
      if (!mine && !b) return;
      if (!H.dogs.length) { msg.textContent = 'The dog list has not loaded yet. Try again in a moment.'; return; }
      var saved = mine ? builder.currentPlan() : today(b.place), place = {}, count = 0, missing = 0;
      Object.keys(saved).forEach(function (z) {
        place[z] = saved[z].filter(function (n) { return H.info[n]; });
        count += place[z].length; missing += saved[z].length - place[z].length;
      });
      if (!count) { msg.textContent = 'Nothing to save yet. Add some dogs first.'; return; }
      if (saving) return;
      saving = true; msg.textContent = 'Making your file…';
      H.exportPlan({
        map: builder.map, place: place, missing: missing, showFences: builder.showFences(), kind: el.getAttribute('data-kind'),
        title: (mine ? $('pTitle').value.trim() : b.title) || (mine ? 'My plan' : 'Untitled plan'),
        author: mine ? $('pAuthor').value.trim() : b.author,
        date: new Date(mine || !b.time ? Date.now() : b.time).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })
      }).then(function (name) { msg.textContent = 'Saved ' + name + '. Look in your downloads.'; })
        .catch(function () { msg.textContent = "Couldn't make the file on this device. A screenshot of the map also works."; })
        .then(function () { saving = false; });
    });

    // ---------- publishing ----------
    function syncEdit() {
      $('publish').textContent = editing ? 'Save changes to this plan' : 'Publish my plan';
      $('publishNew').hidden = !editing; $('stopEdit').hidden = !editing; $('editBanner').hidden = !editing;
      if (editing) $('editBanner').innerHTML = 'You are editing <b>' + esc(editing.title || 'Untitled plan') + '</b>. "Save changes" replaces the published plan with what is in the builder now.';
    }
    function stopEditing() { editing = null; syncEdit(); }
    $('stopEdit').addEventListener('click', function () { stopEditing(); $('pubMsg').textContent = ''; });
    function normPlan(p) { var o = {}; Object.keys(p || {}).sort().forEach(function (z) { o[z] = (p[z] || []).slice().sort(); }); return JSON.stringify(o); }
    function doPublish(asNew) {
      var title = $('pTitle').value.trim(), plan = builder.currentPlan(), n = Object.keys(plan).reduce(function (a, z) { return a + plan[z].length; }, 0);
      var msg = $('pubMsg'), edit = asNew ? null : editing;
      if (B.blocked()) { msg.textContent = B.blocked(); return; }
      if (!title) { msg.textContent = 'Please give your plan a name first.'; $('pTitle').focus(); return; }
      if (!n) { msg.textContent = 'Add at least one dog to the ' + H.haven.name + ' first.'; return; }
      if (pubBusy) return;
      var author = $('pAuthor').value.trim();
      pubBusy = true; $('publish').disabled = true; $('publishNew').disabled = true; msg.textContent = edit ? 'Saving…' : 'Publishing…';
      var body, newId = H.rnd(6), newCode = H.rnd(10);
      if (edit) body = { action: 'update', id: edit.id, code: B.getMine()[edit.id] || '', admin: B.getAdmin(), title: title, author: author, place: plan, website: $('pWeb').value };
      else body = { id: newId, code: newCode, title: title, author: author, place: plan, website: $('pWeb').value };
      B.post(body).then(function () {
        if (edit) {
          // The script can't answer us directly, so check the list to see that the change really went in.
          var tries = 0;
          (function check() {
            B.load().then(function () {
              var b = B.builds.filter(function (x) { return x.id === edit.id; })[0];
              if (b && b.title === title && normPlan(b.place) === normPlan(plan)) { editing = { id: edit.id, title: title }; syncEdit(); msg.textContent = 'Saved. The published plan now matches what you see here.'; return; }
              if (++tries < 3) { setTimeout(check, 3500); return; }
              msg.textContent = "Couldn't confirm the change. Only the person who published it (on the same phone or browser) or the Haven admin can edit a plan. If that's you, check your connection and try again.";
            });
          })();
        } else {
          B.remember(newId, newCode);
          msg.textContent = 'Published! It should show in the list below in a few seconds.';
          $('pTitle').value = ''; stopEditing();
          setTimeout(B.load, 2500); setTimeout(B.load, 7000);
        }
      }).catch(function () { msg.textContent = edit ? "Couldn't save. Check your connection and try again." : "Couldn't publish. Check your connection and try again."; })
        .then(function () { setTimeout(function () { pubBusy = false; $('publish').disabled = false; $('publishNew').disabled = false; }, 4000); });
    }
    $('publish').addEventListener('click', function () { doPublish(false); });
    $('publishNew').addEventListener('click', function () { doPublish(true); });

    // ---------- published plans ----------
    function planControls(b, i) {
      if (!B.canChange(b.id)) return '';
      var mine = B.getMine()[b.id];
      var edit = '<button type="button" class="btn primary" data-edit="' + i + '">' + (mine ? 'Edit my plan' : 'Edit (admin)') + '</button>';
      if (confirmPlan === b.id) return edit + '<span class="small">Delete this plan?</span><button type="button" class="btn danger" data-delyes="' + esc(b.id) + '">Yes, delete</button><button type="button" class="btn" data-delno="1">Keep it</button>';
      return edit + '<button type="button" class="btn" data-del="' + esc(b.id) + '">' + (mine ? 'Delete my plan' : 'Delete (admin)') + '</button>';
    }
    function commentsHtml(b, i) {
      if (!B.upgraded) return '';   // the script doesn't do comments yet
      var list = b.comments || [], id = esc(b.id);
      return '<details class="comments" data-keep="c:' + id + '"><summary>Comments (' + list.length + ')</summary><div class="clist">' +
        (list.length ? list.map(function (c) {
          return '<div class="comment"><p>' + esc(c.text) + '</p><div class="small">' + (c.author ? esc(c.author) + ' · ' : '') + esc(H.day(c.time)) + '</div><div>' + B.deleteControls(c.id, 'comment', 'comment') + '</div></div>';
        }).join('') : '<span class="small">No comments yet.</span>') + '</div>' +
        '<label for="cText' + i + '">Your comment (public)</label><textarea id="cText' + i + '" maxlength="500" data-plan="' + id + '" data-field="text"></textarea>' +
        '<label for="cAuthor' + i + '">Your first name (optional)</label><input type="text" id="cAuthor' + i + '" maxlength="40" autocomplete="off" data-plan="' + id + '" data-field="author">' +
        '<div class="trap" aria-hidden="true"><label for="cWeb' + i + '">Leave this empty</label><input type="text" id="cWeb' + i + '" tabindex="-1" autocomplete="off" data-plan="' + id + '" data-field="website"></div>' +
        '<div class="row"><button type="button" class="btn" data-cpost="' + id + '">Post comment</button><span class="small" role="status" data-said="' + id + '"></span></div></details>';
    }
    var lastHtml = null;
    function renderBuilds() {
      var msg = !H.boardUrl() ? "Publishing isn't switched on yet. Once it is, plans people publish will appear here." :
        B.failed ? (B.ok ? "Couldn't refresh, showing plans from " + H.clock(B.ok) : "Couldn't load the published plans right now.") :
        !B.ok ? 'Loading published plans…' :
        B.builds.length ? 'Updated ' + H.clock(B.ok) + '. Open one to look at it or change it.' : 'Nobody has published a plan yet. Be the first!';
      $('buildsMsg').textContent = msg;
      $('buildsN').textContent = B.builds.length ? '(' + B.builds.length + ')' : '';
      var html = B.builds.map(function (b, i) {
        var place = today(b.place), total = 0, inRooms = 0, rows = '';
        Object.keys(place).forEach(function (z) { total += place[z].length; if (z !== 'chosen') inRooms += place[z].length; });
        rooms.concat([{ id: 'chosen', name: 'Not in a room yet' }]).forEach(function (r) {
          var l = place[r.id]; if (l && l.length) rows += '<li><b>' + esc(r.name) + ':</b> ' + l.map(function (n) { return esc(short(n)); }).join(', ') + '</li>';
        });
        return '<article class="build"><h3>' + esc(b.title || 'Untitled plan') + '</h3><div class="small">' + (b.author ? 'by ' + esc(b.author) + ' · ' : '') + esc(H.day(b.time)) + ' · ' + total + ' dogs, ' + inRooms + ' in rooms</div>' +
          '<details data-keep="r:' + esc(b.id) + '"><summary>See the rooms</summary><ul>' + rows + '</ul></details><div class="row"><button type="button" class="btn" data-open="' + i + '">Open in the builder</button><button type="button" class="btn" data-copy="' + i + '">Copy as text</button><button type="button" class="btn" data-save="' + i + '" data-kind="png">Save PNG</button><button type="button" class="btn" data-save="' + i + '" data-kind="pdf">Save PDF</button>' + planControls(b, i) + '</div>' + commentsHtml(b, i) + '</article>';
      }).join('');
      if (html === lastHtml) return;   // nothing new: leave the page (and anyone typing) alone
      var box = $('builds'), was = document.activeElement, wasId = was && box.contains(was) ? was.id : '', caret = wasId ? was.selectionStart : null;
      box.innerHTML = lastHtml = html;
      box.querySelectorAll('[data-keep]').forEach(function (el) { el.open = !!open[el.getAttribute('data-keep')]; });
      box.querySelectorAll('[data-field]').forEach(function (el) { el.value = (drafts[el.getAttribute('data-plan')] || {})[el.getAttribute('data-field')] || ''; });
      box.querySelectorAll('[data-said]').forEach(function (el) { el.textContent = said[el.getAttribute('data-said')] || ''; });
      if (wasId && $(wasId)) { $(wasId).focus(); if (caret != null) $(wasId).setSelectionRange(caret, caret); }
    }
    $('builds').addEventListener('input', function (e) {
      var el = e.target, id = el.getAttribute('data-plan'); if (!id) return;
      (drafts[id] = drafts[id] || {})[el.getAttribute('data-field')] = el.value;
    });
    $('builds').addEventListener('toggle', function (e) { var k = e.target.getAttribute('data-keep'); if (k) open[k] = e.target.open; }, true);

    // ---------- comments ----------
    function say(plan, text) {
      said[plan] = text;
      $('builds').querySelectorAll('[data-said]').forEach(function (el) { if (el.getAttribute('data-said') === plan) el.textContent = text; });
    }
    var commentBusy = false;
    H.onClick('data-cpost', function (plan) {
      var d = drafts[plan] || {}, text = (d.text || '').trim(), author = (d.author || '').trim();
      if (B.blocked()) { say(plan, B.blocked()); return; }
      if (!text) { say(plan, 'Please write a comment first.'); return; }
      if (commentBusy) return;
      var id = H.rnd(6), code = H.rnd(10); commentBusy = true; say(plan, 'Posting…');
      B.post({ action: 'comment', plan: plan, id: id, code: code, text: text, author: author, website: d.website || '' }).then(function () {
        B.remember(id, code); drafts[plan] = { author: d.author }; said[plan] = 'Posted!';
        B.builds.forEach(function (b) { if (b.id === plan) (b.comments = b.comments || []).push({ id: id, time: new Date().toISOString(), text: text, author: author }); });
        lastHtml = null; renderBuilds();
        setTimeout(B.load, 3000);
      }).catch(function () { say(plan, "Couldn't post. Check your connection and try again."); })
        .then(function () { setTimeout(function () { commentBusy = false; }, 3000); });
    });

    // ---------- open, edit, copy, delete ----------
    function openBuild(i) {
      var b = B.builds[+i]; if (!b) return;
      var missing = builder.load(b.place);
      H.notice('Opened "' + (b.title || 'Untitled plan') + '" in the builder.' + (missing ? ' ' + missing + ' dog(s) are no longer in the list and were left out.' : ''), true, [{ label: 'Undo', fn: builder.undo }]);
    }
    H.onClick('data-open', openBuild);
    H.onClick('data-edit', function (i) {
      var b = B.builds[+i]; if (!b) return;
      builder.load(b.place);
      editing = { id: b.id, title: b.title || '' };
      $('pTitle').value = b.title || ''; $('pAuthor').value = b.author || ''; $('pubMsg').textContent = '';
      syncEdit();
      H.notice('Editing "' + (b.title || 'Untitled plan') + '". Change it, then press "Save changes to this plan" in the Publish section.', true, [{ label: 'Undo', fn: builder.undo }]);
    });
    H.onClick('data-copy', function (i) { var b = B.builds[+i]; if (b) copyText(planText(b.title, today(b.place)), $('buildsMsg')); });
    H.onClick('data-del', function (id) { confirmPlan = id; renderBuilds(); });
    H.onClick('data-delno', function () { confirmPlan = null; renderBuilds(); });
    H.onClick('data-delyes', function (id) {
      confirmPlan = null; renderBuilds();
      var msg = $('buildsMsg');
      if (B.blocked()) { msg.textContent = B.blocked(); return; }
      msg.textContent = 'Deleting…';
      B.post({ action: 'delete', id: id, code: B.getMine()[id] || '', admin: B.getAdmin() }).then(function () {
        setTimeout(function () { B.load().then(function () {
          if (B.builds.some(function (b) { return b.id === id; })) msg.textContent = "That plan wasn't deleted. Only the person who published it (on the same phone or browser) or the Haven admin can delete it.";
          else { B.forget(id); if (editing && editing.id === id) stopEditing(); msg.textContent = 'Deleted.'; }
        }); }, 3000);
      }).catch(function () { msg.textContent = "Couldn't delete right now. Check your connection and try again."; });
    });

    B.onChange(renderBuilds);
    renderBuilds();
  };
})();
