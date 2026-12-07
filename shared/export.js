// Saves a plan as a picture (PNG) or a PDF, made on the person's own device. Nothing is uploaded.
(function () {
  var H = window.Haven;
  var SERIF = "'Libre Baskerville', Baskerville, 'Iowan Old Style', Georgia, 'Noto Serif', serif";
  var MAX_PIXELS = 12e6;   // phones refuse very large pictures
  // The page's stylesheet doesn't travel with the map, so its dog chips and boxes are styled again here.
  var STYLE = '.mz .dropbox{fill:none;stroke:#f7e5ba;stroke-width:1.5}.schip text{fill:#082319}.schip circle{stroke:#082319;stroke-width:2.5}' +
    '.schip .m{fill:#285b86}.schip .f{fill:#a33e65}.schip .u{fill:#fff}.planned-g[hidden]{display:none}';

  function dataUrl(src) {
    return fetch(src).then(function (r) { if (!r.ok) throw new Error('picture'); return r.blob(); }).then(function (blob) {
      return new Promise(function (ok, no) { var f = new FileReader(); f.onload = function () { ok(f.result); }; f.onerror = no; f.readAsDataURL(blob); });
    });
  }
  function loadImage(src) {
    return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { no(new Error('draw')); }; i.src = src; });
  }

  // The map as a standalone image, with the leaf pictures packed inside it.
  function mapImage(map, place, showPlanned) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    var size = H.mapView(map).render(svg, { sel: null, zoneOf: function () {}, dogsIn: function (z) { return place[z] || []; }, showPlanned: showPlanned });
    svg.setAttribute('width', size.width); svg.setAttribute('height', size.height);
    var style = document.createElementNS('http://www.w3.org/2000/svg', 'style'); style.textContent = STYLE; svg.insertBefore(style, svg.firstChild);
    return Promise.all(Array.prototype.map.call(svg.querySelectorAll('image'), function (el) {
      return dataUrl(el.getAttribute('href')).then(function (d) { el.setAttribute('href', d); }, function () { el.remove(); });   // leaves are only decoration
    })).then(function () {
      return loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg)));
    }).then(function (img) {
      // Some phone browsers need a moment before pictures inside the map are ready to be copied.
      return new Promise(function (ok) { setTimeout(function () { ok({ img: img, width: size.width, height: size.height }); }, 250); });
    });
  }

  // Heading, map, then anyone not in a room yet and a key.
  function draw(opts, m) {
    var W = m.width, PAD = 60, probe = document.createElement('canvas').getContext('2d');
    probe.font = '38px ' + SERIF;
    var x = PAD, row = 0, chips = (opts.place.chosen || []).map(function (n) {
      var w = probe.measureText(H.short(n)).width + 84;
      if (x > PAD && x + w > W - PAD) { x = PAD; row++; }
      var c = { name: n, x: x, row: row, w: w }; x += w + 14; return c;
    });
    var HEAD = 190, WAIT = chips.length ? 100 + (row + 1) * 74 : 0, FOOT = opts.missing ? 170 : 120, total = HEAD + m.height + WAIT + FOOT;
    var scale = Math.min(0.8, Math.sqrt(MAX_PIXELS / (W * total)));
    var canvas = document.createElement('canvas'); canvas.width = Math.round(W * scale); canvas.height = Math.round(total * scale);
    var c = canvas.getContext('2d'); c.scale(scale, scale);
    c.fillStyle = '#0c1f14'; c.fillRect(0, 0, W, total);
    function text(t, tx, ty, size, extra) { c.font = (extra || '') + size + 'px ' + SERIF; c.fillStyle = '#f7e5ba'; c.fillText(t, tx, ty, W - tx - PAD); }
    function dot(g, dx, dy) { c.beginPath(); c.arc(dx, dy, 11, 0, 2 * Math.PI); c.fillStyle = g === 'M' ? '#285b86' : g === 'F' ? '#a33e65' : '#fff'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#082319'; c.stroke(); }
    function chip(name, cx, cy, w, fill, label, g) { c.fillStyle = fill; c.fillRect(cx, cy, w, 60); dot(g, cx + 28, cy + 30); c.font = '38px ' + SERIF; c.fillStyle = '#082319'; c.fillText(label, cx + 52, cy + 43); }

    text(opts.title, PAD, 100, 72, 'bold ');
    text([H.haven.name + ' plan', opts.author ? 'by ' + opts.author : '', opts.date].filter(Boolean).join('  ·  '), PAD, 160, 38);
    c.drawImage(m.img, 0, HEAD, W, m.height);
    var y = HEAD + m.height;
    if (chips.length) {
      text('Coming to / currently at the ' + H.haven.name + ', not in a room yet (' + chips.length + ')', PAD, y + 62, 42);
      chips.forEach(function (k) { chip(k.name, k.x, y + 92 + k.row * 74, k.w, H.chipColour(k.name), H.short(k.name), H.sex(k.name)); });
      y += WAIT;
    }
    var kx = PAD;
    [['M', 'Male'], ['F', 'Female'], ['', 'Not listed']].forEach(function (k) {
      c.font = '38px ' + SERIF; var w = c.measureText(k[1]).width + 84; chip('', kx, y + 30, w, '#f5ebd8', k[1], k[0]); kx += w + 14;
    });
    if (opts.showPlanned) text('Yellow fences and gates are planned, not built yet.', kx + 30, y + 73, 34);
    if (opts.missing) text(opts.missing + (opts.missing === 1 ? ' dog is' : ' dogs are') + ' no longer in the dog list and left out.', PAD, y + 140, 34);
    return canvas;
  }

  function toBlob(canvas, type, quality) {
    return new Promise(function (ok, no) { canvas.toBlob(function (b) { if (b) ok(b); else no(new Error('too big')); }, type, quality); });
  }

  // A one-page A4 PDF holding the picture. Small enough to write by hand, so no library is needed.
  function toPdf(canvas) {
    return toBlob(canvas, 'image/jpeg', 0.92).then(function (b) { return b.arrayBuffer(); }).then(function (jpeg) {
      var wide = canvas.width >= canvas.height, PW = wide ? 842 : 595, PH = wide ? 595 : 842, M = 18;
      var s = Math.min((PW - 2 * M) / canvas.width, (PH - 2 * M) / canvas.height), w = canvas.width * s, h = canvas.height * s;
      var content = 'q ' + w.toFixed(2) + ' 0 0 ' + h.toFixed(2) + ' ' + ((PW - w) / 2).toFixed(2) + ' ' + ((PH - h) / 2).toFixed(2) + ' cm /Im0 Do Q';
      var enc = new TextEncoder(), parts = [], length = 0, offsets = [];
      function add(x) { var bytes = typeof x === 'string' ? enc.encode(x) : new Uint8Array(x); parts.push(bytes); length += bytes.length; }
      function obj(body, stream) {
        offsets.push(length); add(offsets.length + ' 0 obj\n' + body + '\n');
        if (stream !== undefined) { add('stream\n'); add(stream); add('\nendstream\n'); }
        add('endobj\n');
      }
      add('%PDF-1.4\n');
      obj('<< /Type /Catalog /Pages 2 0 R >>');
      obj('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
      obj('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PW + ' ' + PH + '] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>');
      obj('<< /Length ' + content.length + ' >>', content);
      obj('<< /Type /XObject /Subtype /Image /Width ' + canvas.width + ' /Height ' + canvas.height + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.byteLength + ' >>', jpeg);
      var xref = length;
      add('xref\n0 ' + (offsets.length + 1) + '\n0000000000 65535 f \n' + offsets.map(function (o) { return ('000000000' + o).slice(-10) + ' 00000 n \n'; }).join('') +
        'trailer\n<< /Size ' + (offsets.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF');
      return new Blob(parts, { type: 'application/pdf' });
    });
  }

  function download(blob, name) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
  }

  // opts = { map, place (zone -> dog names), title, author, date, showPlanned, missing, kind: 'png' | 'pdf' }
  H.exportPlan = function (opts) {
    var name = 'haven-' + (opts.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'plan') + '.' + opts.kind;
    return mapImage(opts.map, opts.place, opts.showPlanned).then(function (m) {
      var canvas = draw(opts, m);
      return opts.kind === 'pdf' ? toPdf(canvas) : toBlob(canvas, 'image/png');
    }).then(function (blob) { download(blob, name); return name; });
  };
})();
