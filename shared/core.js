// Shared basics: settings, the two Havens, the dog list, page frame and small helpers.
(function () {
  var H = window.Haven = {};
  var CFG = window.HAVEN_CONFIG || {};
  H.SAMPLE = /[?&]sample=1/.test(location.search);
  H.POLL_MS = (CFG.POLL_SECONDS || 60) * 1000;

  // "match" lists the exact sheet values (Current or Proposed Location) that count as this Haven.
  H.HAVENS = {
    'new': { id: 'new', name: 'New Haven', match: ['new haven'], draftKey: 'haven-build-draft-v1',
      noteExample: 'e.g. The Nest feels crowded with five dogs. Could Moofy go to the Terrace?' },
    main: { id: 'main', name: 'Main Haven', match: ['main haven', 'old haven'], draftKey: 'haven-build-draft-main-v1',
      noteExample: 'e.g. Which dogs would do best staying at the Main Haven?' }
  };
  H.DOGS_URL = H.SAMPLE ? '../shared/sample/dogs.csv' : (CFG.DOGS_CSV_URL || '');
  H.boardUrl = function () { return H.SAMPLE ? '../shared/sample/board-' + H.haven.id + '.json' : (CFG.BUILDS_API_URL || ''); };

  // ---------- small helpers ----------
  H.$ = function (id) { return document.getElementById(id); };
  var $ = H.$;
  H.esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  H.short = function (n) { return String(n).replace(/\s*\(.*?\)\s*/g, ' ').trim() || n; };
  H.clock = function (t) { return new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); };
  H.day = function (t) { return t ? new Date(t).toLocaleDateString([], { day: 'numeric', month: 'short' }) : ''; };
  H.rnd = function (n) { var a = new Uint8Array(n); try { crypto.getRandomValues(a); } catch (e) { for (var i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 256); } return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('').slice(0, n * 2); };
  H.fetchText = function (url) {
    var u = url + (url.indexOf('?') < 0 ? '?' : '&') + '_=' + Date.now();
    return fetch(u, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); });
  };
  H.parseCsv = function (text) {
    var rows = [], row = [], f = '', q = false, i, c;
    text = String(text).replace(/^﻿/, '');
    for (i = 0; i < text.length; i++) {
      c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); f = ''; rows.push(row); row = []; }
      else f += c;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows;
  };

  // One click listener for the whole page: H.onClick('data-something', function (value, element) {}).
  var clicks = {};
  H.onClick = function (attr, fn) { clicks[attr] = fn; };
  document.addEventListener('click', function (e) {
    var keys = Object.keys(clicks);
    if (!keys.length || !e.target.closest) return;
    var t = e.target.closest(keys.map(function (k) { return '[' + k + ']'; }).join(','));
    if (!t) return;
    keys.some(function (k) { if (!t.hasAttribute(k)) return false; clicks[k](t.getAttribute(k), t); return true; });
  });

  // ---------- page frame ----------
  H.page = function (opts) {
    document.title = opts.title;
    $('app').innerHTML = '<nav class="nav" aria-label="Site"><a href="../">&larr; The Haven home</a><a href="' + opts.other.href + (H.SAMPLE ? '?sample=1' : '') + '">' + H.esc(opts.other.label) + ' &rarr;</a></nav>' +
      '<header><div><h1>' + H.esc(opts.title) + '</h1><p class="sub">' + H.esc(opts.sub) + '</p></div><span class="status" id="status">Loading the dog list…</span></header>' +
      '<div class="notice" id="notice" hidden><span id="noticeText"></span><span class="row" id="noticeBtns"></span></div>' + opts.body;
  };
  H.notice = function (text, good, buttons) {
    $('noticeText').textContent = text || '';
    $('notice').hidden = !text;
    $('notice').className = 'notice' + (good ? ' good' : '');
    var box = $('noticeBtns'); box.innerHTML = '';
    (buttons || []).forEach(function (b) {
      var el = document.createElement('button'); el.type = 'button'; el.className = 'btn'; el.textContent = b.label; el.addEventListener('click', b.fn); box.appendChild(el);
    });
  };

  // ---------- dog list (Dog Database tab) ----------
  H.dogs = [];   // names, sorted
  H.info = {};   // name -> { gender, current, proposed }
  H.oldNames = {}; // current name -> its earlier names (from the "Old Name" column), written oldest first
  var renameOf = {}; // earlier name (lower case) -> current name
  // Today's name for a dog, whatever name it was saved under. Unknown names come back unchanged.
  H.current = function (name) { return H.info[name] ? name : renameOf[String(name).trim().toLowerCase()] || name; };
  H.has = { current: false, proposed: false };
  H.atHaven = function (value) { return H.haven.match.indexOf(String(value || '').replace(/\s+/g, ' ').trim().toLowerCase()) >= 0; };
  H.dogsCurrentlyHere = function () { return H.dogs.filter(function (n) { return H.atHaven(H.info[n].current); }); };
  H.dogsPlannedHere = function () { return H.dogs.filter(function (n) { return H.atHaven(H.info[n].proposed); }); };
  // A "?" in Proposed Location: nobody has decided yet, so it belongs to neither Haven.
  H.dogsUndecided = function () { return H.dogs.filter(function (n) { return String(H.info[n].proposed || '').trim() === '?'; }); };
  H.sex = function (name) { var g = String((H.info[name] || {}).gender || '').trim().toUpperCase(); return g === 'M' || g === 'F' ? g : ''; };
  H.sexWord = function (g) { return g === 'M' ? 'male' : g === 'F' ? 'female' : 'sex not listed'; };
  H.sexLegend = '<div class="legend"><span class="key"><i class="sx M"></i>Male</span><span class="key"><i class="sx F"></i>Female</span><span class="key"><i class="sx"></i>Not listed</span></div>';

  // A dog name chip: the dog's own colour, a male/female dot, then the name.
  // The dot is only colour, so every chip also says "male" or "female" to screen readers and on hover.
  // With attrs it is a button that can be picked up; without, it is just a label.
  H.chip = function (name, attrs) {
    var g = H.sex(name), short = H.short(name), said = H.esc(short + ', ' + H.sexWord(g));
    var inner = '<i class="sx ' + g + '" aria-hidden="true"></i>' + H.esc(short);
    var style = ' style="--c:' + H.chipColour(name) + '" title="' + said + '"';
    return attrs ? '<button type="button" class="dchip"' + style + ' aria-label="' + said + '" ' + attrs + '>' + inner + '</button>'
      : '<span class="dchip"' + style + '>' + inner + '<span class="sr">, ' + H.sexWord(g) + '</span></span>';
  };

  var lastDogsJson = '', dogsOk = 0, dogNotice = '';
  H.loadDogs = function (onChange) {
    function problem(text) { dogNotice = text; H.notice(text); }
    if (!H.DOGS_URL) { $('status').textContent = 'No dog list connected yet'; problem('This page has no dog list yet. Add the Dog Database link to shared/config.js.'); return Promise.resolve(); }
    return H.fetchText(H.DOGS_URL).then(H.parseCsv).then(function (rows) {
      var head = (rows[0] || []).map(function (h) { return String(h).trim().toLowerCase(); });
      var iN = head.indexOf('dog name'), iP = head.indexOf('proposed location'), iG = head.indexOf('gender'), iC = head.indexOf('current location'), iO = head.indexOf('old name');
      if (iN < 0) throw new Error('layout');
      var dogs = [], info = {}, olds = {};
      rows.slice(1).forEach(function (r) {
        var n = String(r[iN] || '').trim(); if (!n || info[n]) return;
        if (/^[\d.,\s]+$/.test(n) || /^(total|count|sum)\b/i.test(String(r[0] || '').trim())) return; // skip total/count rows
        dogs.push(n);
        info[n] = { gender: iG >= 0 ? r[iG] : '', current: iC >= 0 ? r[iC] : '', proposed: iP >= 0 ? r[iP] : '' };
        var o = iO >= 0 ? String(r[iO] || '').split(/[,;\/]/).map(function (x) { return x.trim(); }).filter(Boolean) : [];
        if (o.length) olds[n] = o;
      });
      // An earlier name only counts if no dog is called that today.
      var ren = {}, kept = {};
      Object.keys(olds).forEach(function (n) {
        olds[n].forEach(function (o) { if (!info[o] && !ren[o.toLowerCase()]) { ren[o.toLowerCase()] = n; (kept[n] = kept[n] || []).push(o); } });
      });
      if (!dogs.length) throw new Error('empty');
      dogs.sort(function (a, b) { return H.short(a).localeCompare(H.short(b)); });
      var j = JSON.stringify([dogs, info, kept]);
      dogsOk = Date.now();
      $('status').textContent = 'Dog list updated ' + H.clock(dogsOk);
      if (dogNotice && $('noticeText').textContent === dogNotice) H.notice('');
      dogNotice = '';
      if (j !== lastDogsJson) {
        lastDogsJson = j; H.dogs = dogs; H.info = info; H.oldNames = kept; renameOf = ren; H.has = { current: iC >= 0, proposed: iP >= 0 };
        onChange();
      }
    }).catch(function (e) {
      if (dogsOk) { $('status').textContent = "Couldn't refresh, showing dogs from " + H.clock(dogsOk); return; }
      $('status').textContent = "Couldn't load the dog list";
      problem(e && e.message === 'layout' ? 'The dog list tab does not have a "Dog Name" column.' :
        e && e.message === 'empty' ? 'The dog list is empty at the moment.' :
        'The dog list could not be reached. Check your connection and try again in a minute.');
    });
  };

  // Runs now, whenever the tab becomes visible again, and about once a minute.
  H.poll = function (fn, busy) {
    function tick() { if (document.visibilityState === 'visible' && !(busy && busy())) fn(); }
    fn();
    document.addEventListener('visibilitychange', tick);
    setInterval(tick, H.POLL_MS);
  };
})();
