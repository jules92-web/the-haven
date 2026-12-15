// The drag-and-drop pack builder. Haven.startBuilder(map) works with any map definition.
(function () {
  var H = window.Haven, $ = H.$, esc = H.esc, short = H.short;

  H.startBuilder = function (map, opts) {
    var B = H.board, haven = H.haven;
    var names = {}, aliases = {};
    function norm(v) { return String(v).toLowerCase().replace(/[^a-z0-9]/g, ''); }
    map.zones.forEach(function (z) { names[z.id] = z.name; [z.name].concat(z.aliases || []).forEach(function (a) { aliases[norm(a)] = z.id; }); });
    var rooms = map.zones.map(function (z) { return { id: z.id, name: z.name }; });
    // Zoom: screen pixels per map unit. The smallest step keeps names readable; "Whole map" is an overview.
    var ZOOMS = [0.4, 0.5, 0.62, 0.78], zoom = 0, whole = false, size = null;
    var STORE = haven.draftKey + (H.SAMPLE ? '-sample' : '');
    var S = { place: {}, sel: null, search: '', undo: null };
    var drag = null, suppressClick = false, plans;
    var view = H.mapView(map);

    H.page({ title: opts.title, other: opts.other, sub: 'Try out who could live where at the ' + haven.name + '. Nothing here changes the real plan.', body: pageHtml() });

    function pageHtml() {
      return '<div class="card"><h2>How it works</h2><ol class="steps">' +
          '<li>Pick a starting point, or begin empty. Then drag dogs from <b>All dogs</b> into <b>Coming to / currently at the ' + esc(haven.name) + '</b>.</li>' +
          '<li>Drag them from there into a room or yard. You can move them again any time.</li>' +
          '<li>Happy? Give your plan a name and publish it for others to see and comment on.</li></ol>' +
          '<p class="small" style="margin:8px 0 0">On a phone, press and hold a dog, then drag. Or just tap a dog and then tap <b>Put here</b> on the place you want.</p></div>' +
        '<div class="card" aria-label="Starting points"><h2>Where do you want to start?</h2><div class="row">' +
          '<button class="btn primary" id="fromHere" type="button">Begin with the dogs currently here</button>' +
          '<button class="btn" id="fromPlanned" type="button">Begin with the dogs planned to stay here (tentative)</button>' +
          '<button class="btn" id="clear" type="button">Begin empty</button></div>' +
          '<p class="small" style="margin:8px 0 0">Both come from the live dog list. Your changes here never touch it.</p></div>' +
        '<div class="kpis" aria-label="Summary">' +
          '<div class="kpi"><div class="l">Coming to / currently at ' + esc(haven.name) + '</div><div class="v" id="kChosen">0</div></div>' +
          '<div class="kpi"><div class="l">In a room or yard</div><div class="v" id="kPlaced">0</div></div>' +
          '<div class="kpi"><div class="l">Not in a room yet</div><div class="v" id="kWaiting">0</div></div></div>' +
        '<div class="card movebar" id="moveBar" hidden></div>' +
        '<div class="builder"><section class="card pool" aria-label="All dogs"><h2>All dogs <span id="poolN"></span></h2>' +
          '<input type="search" id="search" placeholder="Find a dog…" aria-label="Find a dog" autocomplete="off">' +
          '<div class="zone list" data-zone="pool"><div class="drop" id="poolDrop"></div></div>' +
          '<h2 class="unsure-h">Not decided yet (?) <span id="unsureN"></span></h2><div class="zone unsure" data-zone="pool"><div class="drop" id="unsureDrop"></div></div>' + H.sexLegend + '</section>' +
          '<div class="right"><div class="zone" data-zone="chosen" id="chosenZone"></div>' +
          '<section class="card" id="planCard" aria-label="Site plan"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Site plan</h2>' +
            '<label class="toggle"><input type="checkbox" id="showFences" autocomplete="off" checked> Show fences and gates</label></div>' +
            '<div class="row zoombar"><button type="button" class="btn" id="zoomOut" aria-label="Zoom out">&minus;</button><button type="button" class="btn" id="zoomIn" aria-label="Zoom in">+</button>' +
              '<button type="button" class="btn" id="zoomAll" aria-pressed="false">Whole map</button><button type="button" class="btn" id="fullToggle" aria-pressed="false">Full screen</button><span class="small">Swipe or scroll to move around. Drop dogs in the outlined boxes.</span></div>' +
            '<div class="planbox" id="planbox" tabindex="0" aria-label="Site plan, scrolls sideways"><svg id="plan" role="group" aria-label="Site plan of the ' + esc(haven.name) + '. Drop dogs into rooms and yards."></svg></div>' +
            '<div class="plegend">' +
              '<span><i class="sw box"></i>Dog area</span>' +
              '<span><i class="sw fence"></i>Fence</span>' +
              '<span><i class="sw gate"></i>Gate</span>' +
              '<span><i class="sw door"></i>Door</span></div>' +
            '</section>' +
          '<details class="card listview"><summary>See every room as a list</summary><div class="rooms" id="rooms"></div></details>' +
          '<div class="row"><button class="btn" id="copyMine" type="button">Copy my plan as text</button><button class="btn" type="button" data-save="mine" data-kind="png">Save as picture (PNG)</button><button class="btn" type="button" data-save="mine" data-kind="pdf">Save as PDF</button><span class="small" id="copyMsg" role="status"></span></div>' +
          '<div class="small" id="saved"></div></div></div>' +
        H.plansHtml(map) + B.discussionHtml();
    }

    function zoneOf(name) { return S.place[name] || 'pool'; }
    function dogsIn(zone) { return H.dogs.filter(function (n) { return zoneOf(n) === zone; }); }

    // ---------- rendering ----------
    function chip(name) { return H.chip(name, 'data-dog="' + esc(name) + '" aria-pressed="' + (S.sel === name) + '"'); }
    function putHere(zone) {
      if (!S.sel || zoneOf(S.sel) === zone) return '';
      return '<button type="button" class="here" data-put="' + zone + '">Put ' + esc(short(S.sel)) + ' here</button>';
    }
    function render() {
      var q = S.search.trim().toLowerCase();
      var pool = dogsIn('pool'), shownPool = q ? pool.filter(function (n) { return n.toLowerCase().indexOf(q) >= 0; }) : pool;
      $('poolN').textContent = '(' + pool.length + ')';
      $('poolDrop').innerHTML = shownPool.length ? shownPool.map(chip).join('') :
        '<span class="none">' + (H.dogs.length ? (q ? 'No dog with that name.' : 'Everyone has been picked.') : 'No dogs loaded yet.') + '</span>';
      // The "?" dogs also stay in All dogs; this is the same dogs, grouped.
      var undecided = H.dogsUndecided(), unsure = undecided.filter(function (n) { return zoneOf(n) === 'pool'; });
      $('unsureN').textContent = '(' + unsure.length + ')';
      $('unsureDrop').innerHTML = unsure.length ? unsure.map(chip).join('') :
        '<span class="none">' + (!H.dogs.length ? 'No dogs loaded yet.' : undecided.length ? 'All of them have been picked.' : 'No dog is marked with a question mark.') + '</span>';
      var chosen = dogsIn('chosen');
      $('chosenZone').innerHTML = '<div class="zt"><span>Coming to / currently at the ' + esc(haven.name) + ', not in a room yet</span><span class="n">' + chosen.length + '</span></div><div class="drop">' +
        (chosen.length ? chosen.map(chip).join('') : '<span class="none">Drag dogs here from the list.</span>') + '</div>' +
        '<div class="row chosen-btns">' + putHere('chosen') + (chosen.length ? '<button type="button" class="btn" data-clear-chosen="1">Clear this list</button>' : '') + '</div>';
      $('rooms').innerHTML = rooms.map(function (r) {
        var d = dogsIn(r.id);
        return '<div class="zone" data-zone="' + r.id + '"><div class="zt"><span>' + esc(r.name) + '</span><span class="n">' + d.length + '</span></div><div class="drop">' +
          (d.length ? d.map(chip).join('') : '<span class="none">Empty</span>') + '</div>' + putHere(r.id) + '</div>';
      }).join('');
      size = view.render($('plan'), { sel: S.sel, zoneOf: zoneOf, dogsIn: dogsIn, showFences: $('showFences').checked });
      sizeMap();
      var placed = H.dogs.filter(function (n) { var z = zoneOf(n); return z !== 'pool' && z !== 'chosen'; }).length;
      $('kChosen').textContent = chosen.length + placed;
      $('kPlaced').textContent = placed;
      $('kWaiting').textContent = chosen.length;
      var bar = $('moveBar');
      if (S.sel) {
        bar.hidden = false;
        bar.innerHTML = '<div class="row"><span>Moving <b>' + esc(short(S.sel)) + '</b>. Tap a room or yard on the map (or <b>Put here</b> in the list below)' + (zoneOf(S.sel) !== 'pool' ? ', or send them back to the list' : '') + '.</span>' +
          (zoneOf(S.sel) !== 'pool' ? '<button type="button" class="here" data-put="pool">Back to the list</button>' : '') + '<button type="button" class="btn" data-cancel="1">Cancel</button></div>';
      } else bar.hidden = true;
      if ($('search').value !== S.search) $('search').value = S.search;
      save();
    }

    // ---------- zoom ----------
    function sizeMap() {
      var box = $('planbox'), fit = box.clientWidth / size.width;
      if (isFull()) fit = Math.min(fit, box.clientHeight / size.height);   // in full screen, "Whole map" shows all of it
      var scale = whole ? fit : ZOOMS[zoom];
      $('plan').style.width = Math.floor(size.width * scale) + 'px';
      $('plan').style.height = Math.floor(size.height * scale) + 'px';
      $('zoomOut').disabled = !whole && zoom === 0; $('zoomIn').disabled = !whole && zoom === ZOOMS.length - 1;
      $('zoomAll').textContent = whole ? 'Readable size' : 'Whole map'; $('zoomAll').setAttribute('aria-pressed', whole);
    }
    // Keeps the middle of what you were looking at in the middle.
    function setZoom(step, all) {
      var box = $('planbox'), mid = (box.scrollLeft + box.clientWidth / 2) / box.scrollWidth;
      zoom = Math.max(0, Math.min(ZOOMS.length - 1, step)); whole = all; sizeMap();
      box.scrollLeft = mid * box.scrollWidth - box.clientWidth / 2;
    }
    $('zoomOut').addEventListener('click', function () { setZoom(whole ? 0 : zoom - 1, false); });
    $('zoomIn').addEventListener('click', function () { setZoom(whole ? 0 : zoom + 1, false); });
    $('zoomAll').addEventListener('click', function () { setZoom(zoom, !whole); });
    window.addEventListener('resize', function () { if (whole) sizeMap(); });

    // ---------- full screen ----------
    // Covers the page with the map. Done with styling, because iPhones have no real full screen for this.
    function isFull() { return $('planCard').classList.contains('full'); }
    function setFull(on) {
      $('planCard').classList.toggle('full', on);
      document.body.classList.toggle('mapfull', on);
      $('fullToggle').textContent = on ? 'Exit full screen' : 'Full screen';
      $('fullToggle').setAttribute('aria-pressed', on);
      sizeMap();
      if (!on) $('planCard').scrollIntoView({ block: 'nearest' });
    }
    $('fullToggle').addEventListener('click', function () { setFull(!isFull()); });

    // ---------- moving dogs ----------
    function moveDog(name, zone) {
      if (!H.info[name]) return;
      if (zone === 'pool') delete S.place[name]; else S.place[name] = zone;
      S.sel = null; S.undo = null;
      render();
    }
    // A click that ends a drag is not a tap.
    document.addEventListener('click', function (e) { if (suppressClick) { suppressClick = false; e.stopPropagation(); e.preventDefault(); } }, true);
    H.onClick('data-put', function (zone) { if (S.sel) moveDog(S.sel, zone); });
    H.onClick('data-cancel', function () { S.sel = null; render(); });
    H.onClick('data-dog', function (n, el) {
      var from = el.closest('#unsureDrop') ? '#unsureDrop ' : '';   // keep focus in the list that was tapped
      S.sel = S.sel === n ? null : n; render();
      var again = document.querySelector(from + '[data-dog][aria-pressed="true"]'); if (again) again.focus();
    });
    H.onClick('data-zone', function (zone, el) { if (S.sel && el.classList.contains('target')) moveDog(S.sel, zone); });
    $('search').addEventListener('input', function () { S.search = this.value; render(); $('search').focus(); });
    $('showFences').addEventListener('change', function () { var g = $('fencesG'); if (g) { if (this.checked) g.removeAttribute('hidden'); else g.setAttribute('hidden', ''); } });

    // Press-and-drag (mouse and touch). Touch needs a short hold so scrolling still works.
    document.addEventListener('pointerdown', function (e) {
      var c = e.target.closest ? e.target.closest('[data-dog]') : null;
      if (!c || (e.pointerType === 'mouse' && e.button !== 0)) return;
      drag = { name: c.getAttribute('data-dog'), el: c, x: e.clientX, y: e.clientY, id: e.pointerId, touch: e.pointerType !== 'mouse', on: false, ghost: null, over: null, timer: null };
      if (drag.touch) drag.timer = setTimeout(function () { if (drag) startDrag(drag.x, drag.y); }, 260);
    });
    function startDrag(x, y) {
      if (!drag || drag.on) return;
      drag.on = true; clearTimeout(drag.timer);
      var tmp = document.createElement('div'); tmp.innerHTML = chip(drag.name); var g = tmp.firstChild; g.classList.add('ghost'); g.removeAttribute('aria-pressed'); document.body.appendChild(g);
      drag.ghost = g; drag.el.classList.add('lifted'); drag.px = x; drag.py = y; follow(x, y);
      requestAnimationFrame(edgeScroll);
      if (navigator.vibrate) try { navigator.vibrate(15); } catch (e) {}
    }
    function follow(x, y) {
      var g = drag.ghost; g.style.left = (x - g.offsetWidth / 2) + 'px'; g.style.top = (y - g.offsetHeight - 10) + 'px';
      var hit = document.elementFromPoint(x, y), ze = hit && hit.closest ? hit.closest('[data-zone],[data-in]') : null;
      var id = ze ? (ze.getAttribute('data-zone') || ze.getAttribute('data-in')) : null;
      var z = !id ? null : (ze.hasAttribute('data-in') ? document.querySelector('.mz[data-zone="' + id + '"]') : ze);
      if (drag.over && drag.over !== z) drag.over.classList.remove('over');
      if (z) z.classList.add('over');
      drag.over = z; drag.overId = id;
    }
    // Holding a dragged dog near an edge scrolls the page or the map, so any room can be reached.
    function edgeScroll() {
      if (!drag || !drag.on) return;
      var x = drag.px, y = drag.py, box = $('planbox'), r = box.getBoundingClientRect(), moved = false, EDGE = 48, STEP = 10;
      var down = y > window.innerHeight - EDGE ? STEP : y < EDGE ? -STEP : 0;
      if (down) {
        var scroller = isFull() ? box : document.scrollingElement, was = scroller.scrollTop;
        scroller.scrollTop += down; moved = scroller.scrollTop !== was;
      }
      if (y > r.top && y < r.bottom) {
        var side = x > r.right - EDGE ? STEP : x < r.left + EDGE ? -STEP : 0;
        if (side) { var left = box.scrollLeft; box.scrollLeft += side; moved = moved || box.scrollLeft !== left; }
      }
      if (moved) follow(x, y);
      requestAnimationFrame(edgeScroll);
    }
    document.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var moved = Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
      if (!drag.on) {
        if (drag.touch) { if (moved > 10) { clearTimeout(drag.timer); drag = null; } else { drag.x = e.clientX; drag.y = e.clientY; } return; }
        if (moved > 5) startDrag(e.clientX, e.clientY); else return;
      }
      drag.px = e.clientX; drag.py = e.clientY; follow(e.clientX, e.clientY);
    });
    document.addEventListener('touchmove', function (e) { if (drag && drag.on && e.cancelable) e.preventDefault(); }, { passive: false });
    function endDrag(drop) {
      if (!drag) return;
      clearTimeout(drag.timer);
      var d = drag; drag = null;
      if (!d.on) return;
      suppressClick = true; setTimeout(function () { suppressClick = false; }, 0);
      d.ghost.remove(); d.el.classList.remove('lifted');
      if (d.over) d.over.classList.remove('over');
      if (drop && d.over && d.overId) moveDog(d.name, d.overId); else render();
    }
    document.addEventListener('pointerup', function (e) { if (drag && e.pointerId === drag.id) endDrag(true); });
    document.addEventListener('pointercancel', function (e) { if (drag && e.pointerId === drag.id) endDrag(false); });
    document.addEventListener('contextmenu', function (e) { if (drag && drag.on) e.preventDefault(); });
    document.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.namespaceURI && /svg/.test(e.target.namespaceURI) && e.target.getAttribute && e.target.getAttribute('role') === 'button') { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (drag && drag.on) endDrag(false); else if (S.sel) { S.sel = null; render(); } else if (isFull()) setFull(false); } });

    // ---------- starting points ----------
    function undo() { if (S.undo == null) return; S.place = JSON.parse(S.undo); S.undo = null; H.notice(''); render(); }
    // Replaces what is in the builder, keeping one step of undo.
    function replace(place, message) {
      S.undo = JSON.stringify(S.place); S.place = place; S.sel = null; render();
      H.notice(message, true, [{ label: 'Undo', fn: undo }]);
    }
    function startFrom(column, find, what) {
      if (!H.dogs.length) { H.notice('The dog list has not loaded yet. Try again in a moment.'); return; }
      if (!H.has[column]) { H.notice('The dog list has no "' + (column === 'current' ? 'Current' : 'Proposed') + ' Location" column.'); return; }
      var dogs = find();
      if (!dogs.length) { H.notice('No dog in the list is marked as ' + what + '.'); return; }
      var next = {};
      dogs.forEach(function (n) { next[n] = 'chosen'; });
      replace(next, 'Started from the ' + dogs.length + (dogs.length === 1 ? ' dog ' : ' dogs ') + what + '. Everything else was cleared.');
    }
    $('fromHere').addEventListener('click', function () { startFrom('current', H.dogsCurrentlyHere, 'currently here'); });
    $('fromPlanned').addEventListener('click', function () { startFrom('proposed', H.dogsPlannedHere, 'planned to stay here (tentative)'); });
    $('clear').addEventListener('click', function () {
      if (!Object.keys(S.place).length) { H.notice('Already empty.'); return; }
      replace({}, 'Started again from empty.');
    });

    // Sends everyone not in a room yet back to All dogs. Dogs already in rooms stay where they are.
    H.onClick('data-clear-chosen', function () {
      var next = {}, n = 0;
      Object.keys(S.place).forEach(function (d) { if (S.place[d] === 'chosen') n++; else next[d] = S.place[d]; });
      replace(next, 'Cleared ' + n + (n === 1 ? ' dog' : ' dogs') + ' from the list. Dogs already in rooms stay put.');
    });

    // ---------- saving on this device ----------
    // Turns an old zone id or an old room name into today's zone id.
    function renamed(z) { return (map.renamedZones || {})[z] || (names[z] ? z : aliases[norm(z)] || z); }
    function save() {
      try { localStorage.setItem(STORE, JSON.stringify(S.place)); $('saved').textContent = Object.keys(S.place).length ? 'Saved on this device' : ''; } catch (e) {}
    }
    function restore() { try { var v = JSON.parse(localStorage.getItem(STORE) || 'null'); if (v && typeof v === 'object') { Object.keys(v).forEach(function (n) { v[n] = renamed(v[n]); }); S.place = v; } } catch (e) {} }

    function currentPlan() {
      var out = {}; H.dogs.forEach(function (n) { var z = zoneOf(n); if (z !== 'pool') (out[z] = out[z] || []).push(n); }); return out;
    }
    // Loads a published plan into the builder. Returns how many dogs are no longer in the list.
    function load(place) {
      var next = {}, missing = 0;
      Object.keys(place || {}).forEach(function (z) {
        var zz = renamed(z);
        if (zz !== 'chosen' && !names[zz]) return;
        (place[z] || []).forEach(function (n) { var c = H.current(n); if (H.info[c]) next[c] = zz; else missing++; });
      });
      S.undo = JSON.stringify(S.place); S.place = next; S.sel = null; render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return missing;
    }

    plans = H.startPlans({ map: map, showFences: function () { return $('showFences').checked; }, rooms: rooms, renamed: renamed, currentPlan: currentPlan, load: load, undo: undo, title: opts.title });
    B.start();
    restore(); render();
    if ($('planbox').clientWidth < 600) $('planbox').scrollLeft = (map.startAt || 0) * ZOOMS[0];
    function dogsChanged() {
      Object.keys(S.place).forEach(function (n) {
        if (H.info[n]) return;
        var c = H.current(n); // renamed in the sheet: the dog stays where it was put
        if (c !== n && H.info[c] && !S.place[c]) S.place[c] = S.place[n];
        delete S.place[n];
      });
      if (!drag) render();
    }
    var first = true;
    H.poll(function () {
      var p = H.loadDogs(dogsChanged);
      if (first) { first = false; p.then(B.load); } else B.load();
    }, function () { return !!drag; });
  };
})();
