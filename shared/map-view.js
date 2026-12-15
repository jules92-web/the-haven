// Draws a site map from a map definition (see new-haven/map.js). Knows nothing about any particular Haven.
// When a space holds more names than fit in its box, the map stretches there (taller, and wider once it would get long and thin), so every name shows.
(function () {
  var H = window.Haven, esc = H.esc;
  var FONT = "'Libre Baskerville', Baskerville, 'Iowan Old Style', Georgia, 'Noto Serif', serif";
  var FS = 32, LINE = 36, CHIP = 52, GAP = 8, PAD = 8, LEFT = 44, RIGHT = 14, EVEN = 150;   // dog name chips, in map units
  var ctx = document.createElement('canvas').getContext('2d');
  function textWidth(t) { ctx.font = FS + 'px ' + FONT; return ctx.measureText(t).width * 1.04; }

  // A chip no wider than maxW, wrapping a long name onto more lines at its spaces.
  function chipFor(name, maxW) {
    var lines = [], line = '';
    H.short(name).split(/\s+/).forEach(function (word) {
      var next = line ? line + ' ' + word : word;
      if (line && textWidth(next) + LEFT + RIGHT > maxW) { lines.push(line); line = word; } else line = next;
    });
    lines.push(line);
    return { name: name, lines: lines, w: Math.max.apply(null, lines.map(textWidth)) + LEFT + RIGHT, h: CHIP + (lines.length - 1) * LINE };
  }
  function narrowest(name) { return Math.max.apply(null, H.short(name).split(/\s+/).map(textWidth)) + LEFT + RIGHT; }

  // Places chips left to right, then on new rows.
  function flow(dogs, width, min) {
    var x = 0, y = 0, rowH = 0;
    var chips = dogs.map(function (name) {
      var c = chipFor(name, width);
      c.w = Math.max(c.w, Math.min(min, width));
      if (x && x + c.w > width + 0.5) { x = 0; y += rowH + GAP; rowH = 0; }
      c.x = x; c.y = y; x += c.w + GAP; rowH = Math.max(rowH, c.h);
      return c;
    });
    return { chips: chips, height: y + rowH };
  }

  // Chips of an even width look tidier; use them unless that would make the space taller.
  function tidy(dogs, width) {
    var even = flow(dogs, width, EVEN), tight = flow(dogs, width, 0);
    return even.height <= tight.height ? even : tight;
  }

  // When a space would otherwise grow into a long, thin strip, give it more width as well, so the names
  // sit in a few rows side by side. Spaces that fit their box, or stay reasonably squarish, are not widened.
  var SQUARISH = 1.2, MAX_WIDE = 3;
  function widthFor(dogs, box) {
    var bw = box[2] - box[0], h0 = box[3] - box[1];
    for (var w = bw; w < bw * MAX_WIDE; w += 20) {
      if (tidy(dogs, w - 2 * PAD).height + 2 * PAD <= Math.max(h0, w * SQUARISH)) return w;
    }
    return bw * MAX_WIDE;
  }

  // Turns map positions into screen positions, adding room only inside the spans that "need" it.
  function stretcher(limit, needs) {
    var at = [0, limit];
    needs.forEach(function (n) { at.push(n.from, n.to); });
    at.sort(function (a, b) { return a - b; });
    at = at.filter(function (v, i) { return !i || v !== at[i - 1]; });
    var to = [at[0]];
    for (var i = 1; i < at.length; i++) {
      to[i] = to[i - 1] + (at[i] - at[i - 1]);
      needs.forEach(function (n) { if (n.to === at[i]) to[i] = Math.max(to[i], to[at.indexOf(n.from)] + n.size); });
    }
    return function (v) {
      var j = 1; while (j < at.length - 1 && v > at[j]) j++;
      if (v < at[0]) return to[0] + (v - at[0]);
      if (v > at[at.length - 1]) return to[to.length - 1] + (v - at[at.length - 1]);
      return to[j - 1] + (v - at[j - 1]) * (to[j] - to[j - 1]) / (at[j] - at[j - 1]);
    };
  }

  H.mapView = function (map) {
    var C = map.colours;
    function r1(v) { return Math.round(v * 10) / 10; }

    return {
      // view = { sel, zoneOf(name), dogsIn(zoneId), showFences }. Returns the drawn size in map units.
      render: function (svg, view) {
        var dogs = {};
        map.zones.forEach(function (z) { dogs[z.id] = view.dogsIn(z.id); });
        var X = stretcher(map.width, map.zones.filter(function (z) { return dogs[z.id].length; }).map(function (z) {
          return { from: z.box[0], to: z.box[2], size: Math.max(Math.max.apply(null, dogs[z.id].map(narrowest)) + 2 * PAD, widthFor(dogs[z.id], z.box)) };
        }));
        var laid = {};
        map.zones.forEach(function (z) { if (dogs[z.id].length) laid[z.id] = tidy(dogs[z.id], X(z.box[2]) - X(z.box[0]) - 2 * PAD); });
        var Y = stretcher(map.height, map.zones.filter(function (z) { return laid[z.id]; }).map(function (z) {
          return { from: z.box[1], to: z.box[3], size: laid[z.id].height + 2 * PAD };
        }));
        var W = X(map.width), Ht = Y(map.height);

        function pts(a) { return a.map(function (p) { return r1(X(p[0])) + ',' + r1(Y(p[1])); }).join(' '); }
        function rect(r, attrs) { return '<rect x="' + r1(X(r[0])) + '" y="' + r1(Y(r[1])) + '" width="' + r1(X(r[2]) - X(r[0])) + '" height="' + r1(Y(r[3]) - Y(r[1])) + '" ' + attrs + '/>'; }
        function shift(x, y) { return 'translate(' + r1(X(x) - x) + ' ' + r1(Y(y) - y) + ')'; }
        function text(l) {
          return '<text x="' + r1(X(l.x)) + '" y="' + r1(Y(l.y)) + '" font-size="' + l.size + '" fill="' + C.ink + '"' + (l.mid ? ' text-anchor="middle"' : '') +
            (l.italic ? ' font-style="italic"' : '') + (l.bold ? ' font-weight="700"' : '') + '>' + esc(l.text) + '</text>';
        }

        var out = ['<rect width="' + r1(W) + '" height="' + r1(Ht) + '" fill="' + C.background + '"/>'];
        map.fills.forEach(function (f) { out.push('<polygon points="' + pts(f.points) + '" fill="' + C[f.kind] + '"/>'); });
        // Pictures keep their size; those touching an edge stay on that edge.
        map.images.forEach(function (im) {
          var b = im.box, ax = b[0] <= 1 ? 0 : b[2] >= map.width - 1 ? map.width : (b[0] + b[2]) / 2, ay = b[1] <= 1 ? 0 : b[3] >= map.height - 1 ? map.height : (b[1] + b[3]) / 2;
          out.push('<image href="' + esc(im.src) + '" x="' + b[0] + '" y="' + b[1] + '" width="' + r1(b[2] - b[0]) + '" height="' + r1(b[3] - b[1]) + '" preserveAspectRatio="none" transform="' + shift(ax, ay) + '"/>');
        });
        map.rules.forEach(function (l) { out.push('<polyline points="' + pts(l) + '" fill="none" stroke="' + C.ink + '" stroke-width="2"/>'); });
        out.push(rect(map.pool, 'fill="' + C.pool + '" stroke="' + C.wall + '" stroke-width="5"'));
        map.walls.forEach(function (w) { out.push(rect(w, 'fill="' + C.background + '" stroke="' + C.wall + '" stroke-width="5"')); });
        map.stairs.forEach(function (s) { out.push(rect(s, 'fill="none" stroke="' + C.ink + '" stroke-width="1"')); });
        map.doors.forEach(function (d) { out.push(rect(d, 'fill="' + C.wall + '"')); });

        map.zones.forEach(function (z) {
          var target = view.sel && view.zoneOf(view.sel) !== z.id ? ' target' : '';
          out.push('<g class="mz' + target + '" data-zone="' + z.id + '"' + (target ? ' role="button" tabindex="0" aria-label="Put ' + esc(H.short(view.sel)) + ' in ' + esc(z.name) + '"' : '') + '>' +
            '<polygon class="shape" points="' + pts(z.area) + '" fill="transparent"/>' + rect(z.box, 'class="dropbox"') + '</g>');
        });

        out.push('<g class="fences-g" id="fencesG"' + (view.showFences ? '' : ' hidden') + ' pointer-events="none">');
        map.fences.forEach(function (f) { out.push('<polyline points="' + pts(f) + '" fill="none" stroke="' + C.fence + '" stroke-width="6" stroke-dasharray="9 8"/>'); });
        map.gates.forEach(function (g) { out.push(rect(g, 'fill="' + C.fence + '"')); });
        out.push('</g><g pointer-events="none">');

        var heading = {};
        map.zones.forEach(function (z) { heading[z.id] = z.heading; });
        map.icons.forEach(function (ic) {
          var h = heading[ic.zone], a = h ? [h.x, h.y] : ic.at;
          out.push('<g transform="' + shift(a[0], a[1]) + (ic.shift ? ' translate(' + ic.shift + ' 0)' : '') + (ic.dy ? ' translate(0 ' + ic.dy + ')' : '') + '">' + ic.paths.map(function (p) {
            return '<path d="' + p.d + '"' + (p.line ? ' fill="none" stroke="' + C.ink + '" stroke-width="' + p.line + '"' : ' fill="' + C.ink + '"' + (p.edge ? ' stroke="' + C.ink + '" stroke-width="' + p.edge + '"' : '')) + (p.eo ? ' fill-rule="evenodd"' : '') + '/>';
          }).join('') + '</g>');
        });
        map.labels.forEach(function (l) { out.push(text(l)); });
        map.zones.forEach(function (z) {
          out.push(text(z.heading));
          if (dogs[z.id].length) out.push('<text x="' + r1(X(z.box[2])) + '" y="' + r1(Y(z.box[1]) - 7) + '" font-size="26" text-anchor="end" fill="' + C.ink + '">' + dogs[z.id].length + '</text>');
        });
        out.push('</g>');

        map.zones.forEach(function (z) {
          if (!laid[z.id]) return;
          var x0 = X(z.box[0]) + PAD, y0 = Y(z.box[1]) + PAD;
          laid[z.id].chips.forEach(function (c) {
            var x = x0 + c.x, y = y0 + c.y, mid = y + c.h / 2, g = H.sex(c.name);
            var mark = '<circle class="' + (g === 'M' ? 'm' : g === 'F' ? 'f' : 'u') + '" cx="' + r1(x + 22) + '" cy="' + r1(mid) + '" r="10"/>';
            out.push('<g class="schip" data-dog="' + esc(c.name) + '" data-in="' + z.id + '" role="button" tabindex="0" aria-pressed="' + (view.sel === c.name) + '" aria-label="' + esc(H.short(c.name) + ', ' + H.sexWord(g)) + '"><title>' + esc(H.short(c.name) + ', ' + H.sexWord(g)) + '</title>' +
              '<rect class="bg" x="' + r1(x) + '" y="' + r1(y) + '" width="' + r1(c.w) + '" height="' + c.h + '" rx="4" fill="' + H.chipColour(c.name) + '"/>' + mark +
              '<text font-size="' + FS + '">' + c.lines.map(function (l, i) { return '<tspan x="' + r1(x + LEFT) + '" y="' + r1(y + 37 + i * LINE) + '">' + esc(l) + '</tspan>'; }).join('') + '</text></g>');
          });
        });
        svg.style.fontFamily = FONT;
        svg.setAttribute('viewBox', '0 0 ' + r1(W) + ' ' + r1(Ht));
        svg.innerHTML = out.join('');
        return { width: W, height: Ht };
      }
    };
  };
})();
