// Draws a site map from a map definition (see new-haven/map.js). Knows nothing about any particular Haven.
(function () {
  var H = window.Haven, esc = H.esc;

  H.mapView = function (map) {
    function interp(a, v) { var i = 1; while (i < a.length - 1 && v > a[i][0]) i++; var p = a[i - 1], q = a[i]; return p[1] + (v - p[0]) * (q[1] - p[1]) / (q[0] - p[0]); }
    function mx(x) { return interp(map.scaleX, x); }
    function my(y) { return interp(map.scaleY, y); }
    function pt(p) { return mx(p[0]).toFixed(1) + ',' + my(p[1]).toFixed(1); }
    function pts(a) { return a.map(pt).join(' '); }
    var zones = map.zones.map(function (z) {
      var o = {}; Object.keys(z).forEach(function (k) { o[k] = z[k]; });
      if (o.rect) { var r = o.rect; o.poly = [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]; o.box = r; }
      return o;
    });

    function layoutChips(items, w, h) {
      var n = items.length, gap = 6, longest = 0;
      items.forEach(function (i) { longest = Math.max(longest, i.label.length); });
      var sizes = [22, 21, 20, 19, 18, 17, 16, 15, 14];
      for (var s = 0; s < sizes.length; s++) {
        var fs = sizes[s], ch = fs + 14;
        for (var cols = 1; cols <= 6; cols++) {
          var cw = (w - (cols - 1) * gap) / cols;
          if (longest * fs * 0.56 + 36 > cw) continue;
          if (Math.ceil(n / cols) * (ch + gap) - gap <= h) return { fs: fs, ch: ch, cols: cols, cw: Math.min(cw, longest * fs * 0.6 + 44), shown: items, more: 0 };
        }
      }
      var f = 14, c2 = 28, k = Math.max(1, Math.min(3, Math.floor(w / 110))), cw2 = (w - (k - 1) * gap) / k;
      var cap = Math.max(1, Math.floor((h + gap) / (c2 + gap))) * k;
      var shown = n > cap ? items.slice(0, cap - 1) : items, maxChars = Math.max(4, Math.floor((cw2 - 36) / (f * 0.56)));
      shown = shown.map(function (i) { return { label: i.label.length > maxChars ? i.label.slice(0, maxChars - 1) + '…' : i.label, name: i.name }; });
      return { fs: f, ch: c2, cols: k, cw: cw2, shown: shown, more: n > cap ? n - (cap - 1) : 0 };
    }
    function seg(l, color, w, dash) {
      return '<line x1="' + mx(l[0][0]).toFixed(1) + '" y1="' + my(l[0][1]).toFixed(1) + '" x2="' + mx(l[1][0]).toFixed(1) + '" y2="' + my(l[1][1]).toFixed(1) +
        '" stroke="' + color + '" stroke-width="' + w + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + '/>';
    }
    function badge(x, y, t) {
      return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="12" fill="var(--planned)"/><text x="' + x.toFixed(1) + '" y="' + (y + 4.5).toFixed(1) + '" text-anchor="middle" font-size="14" font-weight="700" fill="var(--surface)">' + t + '</text>';
    }
    function label(l) {
      return '<text class="zn" x="' + mx(l.x).toFixed(1) + '" y="' + (l.svgY !== undefined ? l.svgY : my(l.y)).toFixed(1) + '" text-anchor="' + l.anchor + '">' + esc(l.text) + '</text>';
    }
    function zoneShape(z, view) {
      var fill = z.kind === 'yard' ? 'var(--yard)' : (z.kind === 'room' ? 'var(--room)' : (z.kind === 'terrace' ? 'var(--paved)' : 'transparent'));
      var stroke = z.kind === 'yard' ? 'var(--yard-line)' : (z.kind === 'room' ? 'var(--wall)' : (z.kind === 'terrace' ? 'var(--paved-line)' : 'transparent'));
      var sw = z.kind === 'room' ? 3 : 1.5, shape, b = z.box;
      if (z.kind === 'strip' && !z.poly) shape = '<rect class="shape" x="' + mx(b[0]).toFixed(1) + '" y="' + my(b[1]).toFixed(1) + '" width="' + (mx(b[2]) - mx(b[0])).toFixed(1) + '" height="' + (my(b[3]) - my(b[1])).toFixed(1) + '" rx="6" fill="transparent" stroke="transparent"/>';
      else shape = '<polygon class="shape" points="' + pts(z.poly) + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + sw + '" stroke-linejoin="round"/>';
      if (z.green) shape = '<polygon points="' + pts(z.green) + '" fill="var(--yard)" stroke="var(--yard-line)" stroke-width="' + sw + '" stroke-linejoin="round" pointer-events="none"/>' +
        '<polygon class="shape" points="' + pts(z.poly) + '" fill="transparent" stroke="transparent" stroke-width="' + sw + '" stroke-linejoin="round"/>';
      if (!z.drop) return '<g>' + shape + '</g>';
      var target = view.sel && view.zoneOf(view.sel) !== z.id ? ' target' : '';
      return '<g class="mz' + target + '" data-zone="' + z.id + '"' + (target ? ' role="button" tabindex="0" aria-label="Put ' + esc(H.short(view.sel)) + ' in ' + esc(z.name) + '"' : '') + '>' + shape + '</g>';
    }
    function zoneContent(z, view) {
      var b = z.box, x0 = mx(b[0]), y0 = my(b[1]), x1 = mx(b[2]), y1 = my(b[3]), o = [];
      var dogs = z.drop ? view.dogsIn(z.id) : [];
      o.push('<text class="zl' + (z.drop ? '' : ' dim') + '" x="' + (x0 + 10).toFixed(1) + '" y="' + (y0 + 28).toFixed(1) + '" pointer-events="none">' + esc(z.short || z.name) + '</text>');
      if (z.note) o.push('<text class="zn" x="' + (x0 + 10).toFixed(1) + '" y="' + (y0 + 52).toFixed(1) + '" pointer-events="none">' + esc(z.note) + '</text>');
      if (!z.drop) return o.join('');
      o.push('<text class="zc" x="' + (x1 - 10).toFixed(1) + '" y="' + (y0 + 28).toFixed(1) + '" text-anchor="end" pointer-events="none">' + dogs.length + '</text>');
      if (!dogs.length) { o.push('<text class="zn" x="' + (x0 + 10).toFixed(1) + '" y="' + (y0 + (z.note ? 78 : 54)).toFixed(1) + '" pointer-events="none">drop dogs here</text>'); return o.join(''); }
      var top = y0 + 44, L = layoutChips(dogs.map(function (d) { return { label: H.short(d), name: d }; }), x1 - x0 - 20, y1 - top - 8);
      L.shown.forEach(function (it, i) {
        var c = i % L.cols, r = Math.floor(i / L.cols), cx = x0 + 10 + c * (L.cw + 6), cy = top + r * (L.ch + 6), g = H.sex(it.name), mid = cy + L.ch / 2;
        var mark = g === 'F' ? '<rect class="f" x="' + (cx + 8).toFixed(1) + '" y="' + (mid - 5).toFixed(1) + '" width="10" height="10" transform="rotate(45 ' + (cx + 13).toFixed(1) + ' ' + mid.toFixed(1) + ')"/>'
          : '<circle class="' + (g === 'M' ? 'm' : 'u') + '" cx="' + (cx + 13).toFixed(1) + '" cy="' + mid.toFixed(1) + '" r="5.5"/>';
        o.push('<g class="schip" data-dog="' + esc(it.name) + '" data-in="' + z.id + '" role="button" tabindex="0" aria-pressed="' + (view.sel === it.name) + '" aria-label="' + esc(H.short(it.name) + ', ' + H.sexWord(g)) + '">' +
          '<rect class="bg" x="' + cx.toFixed(1) + '" y="' + cy.toFixed(1) + '" width="' + L.cw.toFixed(1) + '" height="' + L.ch + '" rx="6"/>' + mark +
          '<text x="' + (cx + 26).toFixed(1) + '" y="' + (mid + L.fs * 0.35).toFixed(1) + '" font-size="' + L.fs + '">' + esc(it.label) + '</text></g>');
      });
      if (L.more) { var idx = L.shown.length; o.push('<g class="more" pointer-events="none"><text x="' + (x0 + 18 + (idx % L.cols) * (L.cw + 6)).toFixed(1) + '" y="' + (top + Math.floor(idx / L.cols) * (L.ch + 6) + L.ch / 2 + 4).toFixed(1) + '" font-size="16">+' + L.more + ' more (see the list)</text></g>'); }
      return o.join('');
    }

    return {
      // view = { sel, zoneOf(name), dogsIn(zoneId), showPlanned }
      render: function (svg, view) {
        var out = [];
        out.push('<polygon points="' + pts(map.paving) + '" fill="var(--paved)" stroke="var(--paved-line)" stroke-width="1.5" stroke-linejoin="round"/>');
        ['yard', 'room', 'terrace', 'strip'].forEach(function (k) {
          zones.forEach(function (z) { if (z.kind === k) out.push(zoneShape(z, view)); });
        });
        map.stairs.y.forEach(function (y) { out.push('<line x1="' + mx(map.stairs.x[0]) + '" x2="' + mx(map.stairs.x[1]) + '" y1="' + my(y) + '" y2="' + my(y) + '" stroke="var(--paved-line)" stroke-width="1.5"/>'); });
        map.outlines.forEach(function (r) { out.push('<rect x="' + mx(r[0]) + '" y="' + my(r[1]) + '" width="' + (mx(r[2]) - mx(r[0])) + '" height="' + (my(r[3]) - my(r[1])) + '" fill="none" stroke="var(--paved-line)" stroke-width="1.5"/>'); });
        map.doors.forEach(function (l) { out.push(seg(l, 'var(--wall)', 6)); });
        map.gates.forEach(function (l) { out.push(seg(l, 'var(--gate)', 8)); });
        out.push('<g class="planned-g" id="plannedG"' + (view.showPlanned ? '' : ' hidden') + ' pointer-events="none">' +
          map.planned.lines.map(function (p) { return p.gate ? seg(p.line, 'var(--gate)', 8, '6 5') : seg(p.line, 'var(--planned)', 6, '10 7'); }).join('') +
          map.planned.badges.map(function (b) { return badge(mx(b.x), my(b.y) + (b.dy || 0), b.n); }).join('') + '</g>');
        map.labels.forEach(function (l) { out.push(label(l)); });
        zones.forEach(function (z) { out.push(zoneContent(z, view)); });
        svg.innerHTML = out.join('');
      }
    };
  };
})();
