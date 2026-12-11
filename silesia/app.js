/* Silesia: the Stick Hubs video maker. Everything runs in your browser; nothing is uploaded. */
(function () {
  'use strict';
  var W = 1080, H = 1920, FPS = 30, MAX_SCENES = 12, MAX_DUR = 60;
  var $ = function (id) { return document.getElementById(id); };
  var cl = function (x, a, b) { a = a == null ? 0 : a; b = b == null ? 1 : b; return Math.max(a, Math.min(b, x)); };
  var eo = function (x) { return 1 - Math.pow(1 - cl(x), 3); };
  var back = function (x) { x = cl(x); var c = 1.70158; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

  // ---------------------------------------------------------------- styles, music, pictures, scene types
  var THEMES = {
    aero:   { name: 'Aero Blue', bg: ['#0a3f7f', '#1a6fc4', '#3d9fe4', '#0c55a3'], glow: 'rgba(160,225,255,.85)', glow2: 'rgba(40,150,230,.8)', hl: '#ffd400', hlText: '#111111', hlEdge: '#b38f00', hl2: '#ffffff', hl2Text: '#0b4a96', accent: '#ffd400', shadow: 'rgba(0,30,80,.55)' },
    night:  { name: 'Night Glass', bg: ['#060b1f', '#151a4a', '#2a1f66', '#0b0f2b'], glow: 'rgba(120,90,255,.55)', glow2: 'rgba(0,200,255,.35)', hl: '#38e1ff', hlText: '#061024', hlEdge: '#127c95', hl2: '#ffffff', hl2Text: '#2a1f66', accent: '#38e1ff', shadow: 'rgba(0,0,0,.6)' },
    sunset: { name: 'Sunset', bg: ['#3b0f5c', '#b4236b', '#f2683c', '#5a1250'], glow: 'rgba(255,200,120,.7)', glow2: 'rgba(255,90,140,.55)', hl: '#ffffff', hlText: '#b4236b', hlEdge: '#e6a2be', hl2: '#ffe27a', hl2Text: '#5a1250', accent: '#ffe27a', shadow: 'rgba(60,0,40,.55)' },
    mint:   { name: 'Mint', bg: ['#04463c', '#0f8a6a', '#3cc98f', '#06604f'], glow: 'rgba(200,255,220,.7)', glow2: 'rgba(0,160,120,.6)', hl: '#ffe44d', hlText: '#0b3b2f', hlEdge: '#a3901a', hl2: '#ffffff', hl2Text: '#0f6e55', accent: '#ffe44d', shadow: 'rgba(0,40,30,.55)' },
    mono:   { name: 'Black & White', bg: ['#000000', '#141414', '#262626', '#050505'], glow: 'rgba(255,255,255,.18)', glow2: 'rgba(255,255,255,.08)', hl: '#ffffff', hlText: '#000000', hlEdge: '#8a8a8a', hl2: '#ffffff', hl2Text: '#000000', accent: '#ffffff', shadow: 'rgba(0,0,0,.6)' }
  };
  var MUSIC = { none: 'No music', aero: 'Aero Beat (happy)', chill: 'Chill (calm)', hype: 'Hype (fast)', mine: 'My own music' };
  var PICS = {
    'cicd': ['Ci/Cd cloud', 'silesia/pic-cicd.svg'], 'skycloud': ['Skycloud mail', 'silesia/pic-skycloud.svg'], 'silesia': ['Silesia', 'silesia/logo.png'],
    'stickhubs': ['Stick Hubs', 'favicon.svg'], 'bohemia': ['Bohemia', 'bohemia-logo.svg'], 'helvetic': ['Helvetic Script', 'helvetic-logo.svg'], 'behemoth': ['Behemoth', 'behemoth-icon.svg']
  };
  // field list per scene type: [key, label, kind, placeholder]
  var TYPES = {
    title:   { name: 'Big title', dur: 3.2, fields: [['t1', 'Small line on top', 'line', 'I made my own'], ['t2', 'Big line (*stars* = highlight)', 'line', '*Google Drive*'], ['t3', 'Huge line', 'line', 'at 11']] },
    logo:    { name: 'Logo reveal', dur: 3.2, fields: [['t1', 'Line on top', 'line', "It's called"], ['pic', 'Picture', 'pic'], ['t2', 'Name', 'line', 'Ci/Cd cloud']] },
    number:  { name: 'Big number', dur: 4, fields: [['t1', 'Line on top', 'line', 'Everyone gets'], ['num', 'Number (it counts up)', 'line', '100 MB'], ['t2', 'Badge', 'line', 'FREE'], ['t3', 'Line at the bottom (*stars* = highlight)', 'line', 'Need more? *1 GB = 15 XP*']] },
    picture: { name: 'Picture', dur: 3.6, fields: [['t1', 'Caption (*stars* = highlight)', 'line', 'Upload from *your iPad*'], ['pic', 'Picture', 'pic'], ['t2', 'Window title', 'line', 'My files'], ['t3', 'Line at the bottom', 'line', '']] },
    list:    { name: 'List', dur: 3.8, fields: [['t1', 'Caption (*stars* = highlight)', 'line', 'Make and open *zip files*'], ['t2', 'Window title', 'line', 'D: Ci/Cd cloud'], ['items', 'List (one per line, up to 6)', 'lines', 'homework.pdf\nmy-game.sl2\nnotes.md\nphotos.zip']] },
    check:   { name: 'Checkmark', dur: 3.6, fields: [['t1', 'Caption', 'line', 'A safety robot'], ['t2', 'Second line (*stars* = highlight)', 'line', 'checks *every picture*'], ['t3', 'Line at the bottom', 'line', '+ a human check to stop bots']] },
    ending:  { name: 'Ending', dur: 3.6, fields: [['t1', 'Big question (*stars* = highlight)', 'line', 'Would *you* use it?'], ['t2', 'Small line', 'line', 'Tell me in the comments'], ['pic', 'Picture', 'pic'], ['t3', 'Link or name', 'line', 'stick-hubs.github.io']] }
  };

  // ---------------------------------------------------------------- the project
  var uid = function () { return Math.random().toString(36).slice(2, 9); };
  function scene(type, vals) { var s = { id: uid(), type: type, dur: TYPES[type].dur }; TYPES[type].fields.forEach(function (f) { s[f[0]] = f[2] === 'pic' ? 'preset:silesia' : (f[3] || ''); }); return Object.assign(s, vals || {}); }
  function starter() {
    return { v: 1, title: 'My app Short', theme: 'aero', music: 'aero', volume: 0.8, scenes: [
      scene('title', { t1: 'I made my own', t2: '*Google Drive*', t3: 'at 11' }),
      scene('logo', { t1: "It's called", pic: 'preset:cicd', t2: 'Ci/Cd cloud' }),
      scene('number', { t1: 'Everyone gets', num: '100 MB', t2: 'FREE', t3: 'Need more? *1 GB = 15 XP*' }),
      scene('list', { t1: 'Upload from *your iPad* too', t2: 'D: Ci/Cd cloud', items: 'homework.pdf\nmy-game.sl2\nnotes.md\nphotos.zip\ndrawing.png' }),
      scene('check', { t1: 'A safety robot', t2: 'checks *every picture*', t3: '+ a human check to stop bots' }),
      scene('number', { t1: 'How much does it cost me?', num: '$0', t2: '', t3: 'every month', dur: 3 }),
      scene('ending', { t1: 'Would *you* use it?', t2: 'Tell me in the comments', pic: 'preset:cicd', t3: 'cicd-cloud.bitbucket.io' })
    ] };
  }
  function blank() { return { v: 1, title: 'Untitled', theme: 'aero', music: 'aero', volume: 0.8, scenes: [scene('title', { t1: 'Type your', t2: '*big idea*', t3: 'here' })] }; }
  var P, sel = 0, myMusic = null, myMusicName = '';
  function total() { return P.scenes.reduce(function (a, s) { return a + s.dur; }, 0); }
  function starts() { var t = 0; return P.scenes.map(function (s) { var a = t; t += s.dur; return a; }); }

  // ---------------------------------------------------------------- pictures (presets and your own)
  var imgCache = {};
  function getImg(ref) {
    if (!ref) return null;
    if (imgCache[ref]) return imgCache[ref].ready && !imgCache[ref].failed ? imgCache[ref].img : null;
    var entry = imgCache[ref] = { img: new Image(), ready: false };
    var done = function () { entry.ready = true; draw(); };
    entry.img.onerror = function () { entry.ready = true; entry.failed = true; };
    if (ref.indexOf('preset:') === 0) {
      var p = PICS[ref.slice(7)]; if (!p) return null;
      if (!/\.svg$/.test(p[1])) { entry.img.onload = done; entry.img.src = p[1]; return null; }
      // give SVGs a real size so every browser draws them sharp and the right shape
      fetch(p[1]).then(function (r) { return r.text(); }).then(function (svg) {
        var vb = /viewBox="([\d.\s-]+)"/.exec(svg), w = 512, h = 512;
        if (vb) { var n = vb[1].trim().split(/\s+/).map(Number); h = Math.round(512 * n[3] / n[2]); }
        svg = svg.replace(/<svg([^>]*?)(\swidth="[^"]*")?(\sheight="[^"]*")?/, '<svg$1 width="' + w + '" height="' + h + '"');
        entry.img.onload = done; entry.img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      }).catch(function () { entry.ready = true; entry.failed = true; });
    } else { entry.img.onload = done; entry.img.src = ref; }
    return null;
  }
  // wait until every picture in the video has loaded (or given up), so no frame has an empty box
  function waitPics() {
    var refs = P.scenes.map(function (s) { return s.pic; }).filter(Boolean); refs.forEach(getImg);
    return new Promise(function (ok) { var n = 0; (function chk() { if (refs.every(function (r) { return imgCache[r] && imgCache[r].ready; }) || n++ > 60) return ok(); setTimeout(chk, 100); })(); });
  }
  function readPicture(file) {
    return new Promise(function (ok, no) {
      if (!/^image\//.test(file.type)) return no(new Error('That isn\'t a picture.'));
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var s = Math.min(1, 1080 / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        ok(c.toDataURL('image/jpeg', 0.86));
      };
      im.onerror = function () { no(new Error('Can\'t open that picture.')); }; im.src = url;
    });
  }

  // ---------------------------------------------------------------- drawing
  var FONT = '"Inter Display", "Inter", "Segoe UI", Arial, sans-serif';
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function bg(c, th, t) {
    var g = c.createLinearGradient(0, 0, W * 0.6, H); g.addColorStop(0, th.bg[0]); g.addColorStop(0.42, th.bg[1]); g.addColorStop(0.66, th.bg[2]); g.addColorStop(1, th.bg[3]);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    var gx = 756 + Math.sin(t * 0.25) * 40, gy = 384 + Math.cos(t * 0.2) * 40;
    var r1 = c.createRadialGradient(gx, gy, 0, gx, gy, 700); r1.addColorStop(0, th.glow); r1.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = r1; c.fillRect(0, 0, W, H);
    var r2 = c.createRadialGradient(216, 1630, 0, 216, 1630, 760); r2.addColorStop(0, th.glow2); r2.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = r2; c.fillRect(0, 0, W, H);
    [[300, -18, 160, 0], [1200, -14, -120, 900]].forEach(function (s) {
      c.save(); c.translate(W / 2, s[0]); c.rotate(s[1] * Math.PI / 180);
      var x = s[2] > 0 ? ((t * s[2]) % 2600) - 1300 : 1300 - ((t * -s[2] + s[3]) % 2600);
      var lg = c.createLinearGradient(x - 1200, 0, x + 1200, 0); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(255,255,255,.14)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = lg; c.fillRect(x - 1200, -130, 2400, 260); c.restore();
    });
  }
  // text with *highlights*: a highlighted phrase never breaks, lines are balanced, and it shrinks to fit.
  function tokens(text) {
    var out = [], hl = false;
    String(text || '').trim().split(/(\*)/).forEach(function (part) {
      if (part === '*') { hl = !hl; return; }
      if (hl) { part = part.trim(); if (part) out.push({ w: part, hl: true }); }
      else part.split(/\s+/).forEach(function (w) { if (w) out.push({ w: w, hl: false }); });
    });
    return out;
  }
  function layout(c, text, size, maxW, maxLines) {
    var tk = tokens(text); if (!tk.length) return null;
    for (var sz = size, tries = 0; tries < 14; tries++, sz = Math.round(sz * 0.93)) {
      c.font = '900 ' + sz + 'px ' + FONT;
      var space = c.measureText(' ').width, pad = sz * 0.2;
      var w = tk.map(function (t) { return c.measureText(t.w).width + (t.hl ? pad * 2 : 0); });
      var span = function (a, b) { var x = 0; for (var i = a; i < b; i++) x += w[i] + (i > a ? space : 0); return x; };
      for (var n = 1; n <= Math.min(maxLines, tk.length); n++) {
        // best way to cut the words into n lines so the widest line is as short as possible
        var best = null;
        var walk = function (from, left, cuts, widest) {
          if (best && widest >= best.widest) return;
          if (left === 1) { var lw = span(from, tk.length); var m = Math.max(widest, lw); if (!best || m < best.widest) best = { widest: m, cuts: cuts.concat([tk.length]) }; return; }
          for (var e = from + 1; e <= tk.length - left + 1; e++) walk(e, left - 1, cuts.concat([e]), Math.max(widest, span(from, e)));
        };
        walk(0, n, [], 0);
        if (best && best.widest <= maxW) {
          var lines = [], a = 0; best.cuts.forEach(function (b) { lines.push(tk.slice(a, b)); a = b; });
          return { lines: lines, sz: sz, h: lines.length * sz * 1.12 };
        }
      }
    }
    c.font = '900 ' + sz + 'px ' + FONT; return { lines: [tk], sz: sz, h: sz * 1.12 };
  }
  // measure: how tall the text will be
  function tall(c, text, size, maxW, maxLines) { var L = layout(c, text, size, maxW, maxLines || 2); return L ? L.h : 0; }
  // draw centred on cx with its top at y. Returns the height used.
  function rich(c, th, text, cx, y, size, maxW, o) {
    o = o || {}; var L = layout(c, text, size, maxW, o.maxLines || 2); if (!L) return 0;
    L.lines.forEach(function (l, i) { drawLine(c, th, l, cx, y + i * L.sz * 1.12, L.sz, o.color); });
    return L.h;
  }
  function lineW(c, l, sz) { var space = c.measureText(' ').width, pad = sz * 0.2, w = 0; l.forEach(function (wd, i) { w += (i ? space : 0) + c.measureText(wd.w).width + (wd.hl ? pad * 2 : 0); }); return w; }
  function drawLine(c, th, l, cx, y, sz, color) {
    c.font = '900 ' + sz + 'px ' + FONT; c.textBaseline = 'top';
    var space = c.measureText(' ').width, pad = sz * 0.2, x = cx - lineW(c, l, sz) / 2;
    l.forEach(function (g, gi) {
      var s = g.w, tw = c.measureText(s).width;
      if (gi) x += space;
      if (g.hl) {
        var bw = tw + pad * 2, bh = sz * 1.08;
        c.fillStyle = th.hlEdge; rr(c, x, y - sz * 0.02 + sz * 0.07, bw, bh, sz * 0.17); c.fill();
        c.fillStyle = th.hl; rr(c, x, y - sz * 0.02, bw, bh, sz * 0.17); c.fill();
        c.fillStyle = th.hlText; c.fillText(s, x + pad, y + sz * 0.04); x += bw;
      } else {
        c.fillStyle = th.shadow; c.fillText(s, x, y + sz * 0.06);
        c.save(); c.shadowColor = th.shadow; c.shadowBlur = sz * 0.28; c.fillStyle = color || '#ffffff'; c.fillText(s, x, y); c.restore(); x += tw;
      }
    });
  }
  // an Aero glass window. Returns the inside (white pane) box.
  function aeroWin(c, x, y, w, h, title) {
    c.save(); c.shadowColor = 'rgba(0,10,40,.55)'; c.shadowBlur = 70; c.shadowOffsetY = 26;
    var g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(255,255,255,.72)'); g.addColorStop(0.08, 'rgba(214,234,252,.55)'); g.addColorStop(1, 'rgba(185,215,245,.5)');
    rr(c, x, y, w, h, 18); c.fillStyle = g; c.fill(); c.restore();
    c.lineWidth = 3; c.strokeStyle = 'rgba(0,20,60,.6)'; rr(c, x, y, w, h, 18); c.stroke();
    c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.85)'; rr(c, x + 2.5, y + 2.5, w - 5, h - 5, 16); c.stroke();
    c.font = '600 30px "Segoe UI", ' + FONT; c.textBaseline = 'middle'; c.fillStyle = '#000';
    c.save(); c.shadowColor = '#fff'; c.shadowBlur = 12; c.fillText(String(title || '').slice(0, 40), x + 22, y + 34); c.restore();
    var bx = x + w - 14 - 88 - 104;
    [[52, 0], [52, 0], [88, 1]].forEach(function (b) {
      var gg = c.createLinearGradient(0, y, 0, y + 36);
      if (b[1]) { gg.addColorStop(0, '#e8a493'); gg.addColorStop(0.48, '#d2715a'); gg.addColorStop(0.5, '#c3442a'); gg.addColorStop(1, '#e5967d'); }
      else { gg.addColorStop(0, 'rgba(255,255,255,.6)'); gg.addColorStop(0.5, 'rgba(255,255,255,.3)'); gg.addColorStop(0.5, 'rgba(170,200,235,.4)'); gg.addColorStop(1, 'rgba(210,230,250,.6)'); }
      c.fillStyle = gg; c.fillRect(bx, y + 2, b[0], 36); c.strokeStyle = 'rgba(0,20,60,.55)'; c.lineWidth = 2; c.strokeRect(bx, y + 2, b[0], 36);
      if (b[1]) { c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.moveTo(bx + 36, y + 12); c.lineTo(bx + 52, y + 28); c.moveTo(bx + 52, y + 12); c.lineTo(bx + 36, y + 28); c.stroke(); }
      bx += b[0];
    });
    var px = x + 14, py = y + 66, pw = w - 28, ph = h - 80;
    c.fillStyle = '#ffffff'; rr(c, px, py, pw, ph, 6); c.fill(); c.strokeStyle = '#7d93b0'; c.lineWidth = 2; rr(c, px, py, pw, ph, 6); c.stroke();
    return { x: px, y: py, w: pw, h: ph };
  }
  function fitImg(c, img, x, y, w, h, cover) {
    var s = (cover ? Math.max : Math.min)(w / img.width, h / img.height), iw = img.width * s, ih = img.height * s;
    c.save(); rr(c, x, y, w, h, 8); c.clip(); c.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); c.restore();
  }
  // animation wrappers: run fn with scale / slide applied around a point
  function pop(c, t, at, dur, ax, ay, fn) { var p = (t - at) / (dur || 0.35); if (p <= 0) return; c.save(); c.globalAlpha *= cl(p * 2); var s = 0.6 + 0.4 * back(p); c.translate(ax, ay); c.scale(s, s); c.translate(-ax, -ay); fn(); c.restore(); }
  function slide(c, t, at, dy, fn, dur) { var p = (t - at) / (dur || 0.4); if (p <= 0) return; c.save(); c.globalAlpha *= cl(p * 1.6); c.translate(0, (1 - eo(p)) * (dy == null ? 80 : dy)); fn(); c.restore(); }
  function numParts(s) { var m = /^(\D*?)(\d[\d,.]*)(.*)$/.exec(String(s || '')); if (!m) return null; return { pre: m[1], n: parseFloat(m[2].replace(/,/g, '')), dec: (m[2].split('.')[1] || '').length, post: m[3] }; }
  function sceneDraw(c, th, s, t) {
    var cx = W / 2, pic = function () { return s.pic ? getImg(s.pic) : null; };
    if (s.type === 'title') {
      var h1 = tall(c, s.t1, 108, 940), h2 = tall(c, s.t2, 108, 940), h3 = tall(c, s.t3, 150, 960), gap = 30;
      var all = h1 + h2 + h3 + gap * ((h1 && h2 ? 1 : 0) + (h3 && (h1 || h2) ? 1 : 0)), y = 820 - all / 2, y1 = y, y2 = y1 + h1 + (h1 ? gap : 0), y3 = y2 + h2 + (h2 ? gap : 0);
      pop(c, t, 0.05, 0.35, cx, y1 + h1 / 2, function () { rich(c, th, s.t1, cx, y1, 108, 940); });
      pop(c, t, 0.45, 0.35, cx, y2 + h2 / 2, function () { rich(c, th, s.t2, cx, y2, 108, 940); });
      var wob = t > 1.4 ? Math.sin((t - 1.4) * 7) * 3 * Math.PI / 180 : 0, m3 = y3 + h3 / 2;
      pop(c, t, 0.95, 0.4, cx, m3, function () { c.translate(cx, m3); c.rotate(wob); c.translate(-cx, -m3); rich(c, th, s.t3, cx, y3, 150, 960); });
    } else if (s.type === 'logo') {
      slide(c, t, 0.1, 80, function () { rich(c, th, s.t1, cx, 380, 74, 940); });
      var p = (t - 0.3) / 0.55;
      if (p > 0) { c.save(); c.globalAlpha *= cl(p * 2); c.translate(cx, 780); c.scale(0.3 + 0.7 * back(p), 0.3 + 0.7 * back(p)); c.rotate((1 - eo(p)) * -12 * Math.PI / 180);
        c.shadowColor = 'rgba(0,10,40,.6)'; c.shadowBlur = 90; c.shadowOffsetY = 40; c.fillStyle = '#ffffff'; rr(c, -256, -228, 512, 456, 58); c.fill(); c.shadowColor = 'transparent';
        var im = pic(); if (im) fitImg(c, im, -250, -222, 500, 444, false); c.restore(); }
      pop(c, t, 1.0, 0.35, cx, 1140, function () { rich(c, th, s.t2, cx, 1080, 108, 960); });
    } else if (s.type === 'number') {
      slide(c, t, 0.05, 80, function () { rich(c, th, s.t1, cx, 380, 74, 940); });
      var np = numParts(s.num), shown = s.num;
      if (np) { var f = eo((t - 0.25) / 1.1); shown = np.pre + (np.n * f).toFixed(np.dec) + np.post; if (np.dec === 0) shown = np.pre + Math.round(np.n * f).toLocaleString('en-US') + np.post; }
      if (t > 0.2) { c.save(); c.globalAlpha *= cl((t - 0.2) * 5); var bump = 1 + (t > 1.35 ? 0.06 * Math.max(0, 1 - (t - 1.35) * 3) : 0); c.translate(cx, 640); c.scale(bump, bump); c.translate(-cx, -640);
        rich(c, th, shown, cx, 500, 280, 1000, { maxLines: 1, color: !s.t2 ? th.accent : '#ffffff' }); c.restore(); }
      if (s.t2) pop(c, t, 1.35, 0.35, cx, 860, function () { rich(c, th, '*' + s.t2.replace(/\*/g, '') + '*', cx, 820, 74, 900); });
      var yb = s.t2 ? 980 : 900;
      pop(c, t, 2.0, 0.4, cx, yb + 60, function () { rich(c, th, s.t3, cx, yb, 74, 940); });
    } else if (s.type === 'picture') {
      slide(c, t, 0.05, 80, function () { rich(c, th, s.t1, cx, 330, 100, 940); });
      slide(c, t, 0.3, 140, function () { var b = aeroWin(c, 90, 600, 900, 760, s.t2 || 'Picture'); var im = pic(); if (im) fitImg(c, im, b.x + 10, b.y + 10, b.w - 20, b.h - 20, true); });
      slide(c, t, 1.4, 80, function () { rich(c, th, s.t3, cx, 1420, 70, 940); });
    } else if (s.type === 'list') {
      slide(c, t, 0.05, 80, function () { rich(c, th, s.t1, cx, 330, 100, 940); });
      var items = String(s.items || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 6);
      var rowH = 104, hgt = 80 + Math.max(1, items.length) * rowH + 6;
      slide(c, t, 0.3, 140, function () {
        var b = aeroWin(c, 90, 620, 900, hgt, s.t2 || 'List');
        c.save(); rr(c, b.x, b.y, b.w, b.h, 6); c.clip();
        items.forEach(function (it, i) {
          var at = 0.9 + i * 0.3, p = eo((t - at) / 0.35); if (t < at) return;
          c.save(); c.globalAlpha *= cl((t - at) * 4); c.translate((1 - p) * 300, 0);
          var ry = b.y + i * rowH; if (t - at < 0.6) { var hg = c.createLinearGradient(0, ry, 0, ry + rowH); hg.addColorStop(0, '#f2f8fd'); hg.addColorStop(1, '#dcecfc'); c.fillStyle = hg; c.fillRect(b.x + 2, ry + 2, b.w - 4, rowH - 4); }
          var colors = ['#e0453a', '#2b84d8', '#7a3fc4', '#e0a800', '#2fa84f', '#4a5a70'], ext = (/\.(\w{1,4})$/.exec(it) || [])[1];
          c.fillStyle = colors[i % colors.length]; rr(c, b.x + 26, ry + 20, 52, 64, 8); c.fill();
          c.fillStyle = '#fff'; c.font = '900 ' + (ext ? 20 : 30) + 'px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ext ? ext.toUpperCase() : String(i + 1), b.x + 52, ry + 53); c.textAlign = 'left';
          c.fillStyle = '#1e1e1e'; c.font = '600 40px "Segoe UI", ' + FONT; var txt = it; while (c.measureText(txt).width > b.w - 140 && txt.length > 3) txt = txt.slice(0, -2) + '…';
          c.fillText(txt, b.x + 102, ry + 53);
          if (i < items.length - 1) { c.fillStyle = '#e6edf5'; c.fillRect(b.x + 10, ry + rowH - 1, b.w - 20, 2); }
          c.restore();
        });
        c.restore();
      });
    } else if (s.type === 'check') {
      var ch1 = tall(c, s.t1, 108, 940), cy2 = 330 + ch1 + (ch1 ? 24 : 0), ch2 = tall(c, s.t2, 88, 960), sh = Math.max(0, cy2 + ch2 + 40 - 740);
      slide(c, t, 0.05, 80, function () { rich(c, th, s.t1, cx, 330, 108, 940); });
      pop(c, t, 0.35, 0.35, cx, cy2 + ch2 / 2, function () { rich(c, th, s.t2, cx, cy2, 88, 960); });
      c.save(); c.translate(0, sh);
      pop(c, t, 0.5, 0.45, cx, 960, function () {
        c.save(); c.translate(340, 740); c.scale(4, 4);
        var sg = c.createLinearGradient(0, 0, 0, 110); sg.addColorStop(0, '#7cd0ff'); sg.addColorStop(1, '#1468c6');
        c.beginPath(); c.moveTo(50, 4); c.lineTo(92, 18); c.lineTo(92, 52); c.bezierCurveTo(92, 80, 72, 98, 50, 106); c.bezierCurveTo(28, 98, 8, 80, 8, 52); c.lineTo(8, 18); c.closePath();
        c.fillStyle = sg; c.fill(); c.lineWidth = 4; c.strokeStyle = '#fff'; c.stroke();
        c.beginPath(); c.moveTo(50, 8); c.lineTo(88, 20.5); c.lineTo(88, 40); c.bezierCurveTo(70, 46, 30, 34, 12, 40); c.lineTo(12, 20.5); c.closePath(); c.fillStyle = 'rgba(255,255,255,.35)'; c.fill();
        var k = eo((t - 1.0) / 0.45); if (k > 0) { c.setLineDash([70, 70]); c.lineDashOffset = 70 * (1 - k); c.lineWidth = 10; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(30, 56); c.lineTo(45, 71); c.lineTo(72, 40); c.stroke(); }
        c.restore();
      });
      slide(c, t, 1.8, 80, function () { rich(c, th, s.t3, cx, 1260, 70, 900, { maxLines: 3 }); });
      c.restore();
    } else if (s.type === 'ending') {
      var eh = tall(c, s.t1, 108, 960), ey = 640 - eh / 2;
      pop(c, t, 0.05, 0.35, cx, ey + eh / 2, function () { rich(c, th, s.t1, cx, ey, 108, 960); });
      slide(c, t, 0.5, 80, function () { rich(c, th, s.t2, cx, ey + eh + 30, 70, 940); });
      pop(c, t, 0.8, 0.35, cx, 1085, function () { c.save(); c.shadowColor = 'rgba(0,10,40,.5)'; c.shadowBlur = 50; c.shadowOffsetY = 20; c.fillStyle = '#fff'; rr(c, 420, 980, 240, 210, 28); c.fill(); c.restore(); var im = pic(); if (im) fitImg(c, im, 426, 986, 228, 198, false); });
      slide(c, t, 1.1, 80, function () { rich(c, th, s.t3, cx, 1240, 56, 940, { maxLines: 1 }); });
    }
  }
  // draw the whole video at time t
  function frame(c, t) {
    var th = THEMES[P.theme] || THEMES.aero, st = starts(), end = total();
    c.save(); c.globalAlpha = 1; bg(c, th, t);
    for (var i = 0; i < P.scenes.length; i++) {
      var a = st[i], b = a + P.scenes[i].dur; if (t < a || t >= b) continue;
      var last = i === P.scenes.length - 1, alpha = (i === 0 ? 1 : cl((t - a) / 0.18)) * (last ? 1 : cl((b - t) / 0.18));
      if (last) alpha *= 1 - cl((t - (end - 0.5)) / 0.5); // fade back to the background so the Short loops smoothly
      c.save(); c.globalAlpha = alpha; c.textAlign = 'left'; sceneDraw(c, th, P.scenes[i], t - a); c.restore();
    }
    c.restore();
  }

  // ---------------------------------------------------------------- preview and play
  var cv = $('sl-canvas'), cx2 = cv.getContext('2d'), now = 0, poster = false, playing = false, raf = 0, t0 = 0, audio = new Audio();
  audio.preload = 'auto';
  function musicUrl() { return P.music === 'mine' ? myMusic : P.music === 'none' ? null : 'silesia/' + P.music + '.mp3'; }
  function draw() { frame(cx2, now); $('sl-time').textContent = fmt(now) + ' / ' + fmt(total()); $('sl-seek').max = total(); $('sl-seek').value = now; }
  function fmt(x) { return Math.floor(x / 60) + ':' + ('0' + Math.floor(x % 60)).slice(-2) + '.' + Math.floor((x % 1) * 10); }
  function stop() { playing = false; cancelAnimationFrame(raf); audio.pause(); $('sl-play').innerHTML = ICON.play + ' Play'; }
  function play() {
    if (playing) return stop();
    if (poster || now >= total() - 0.05) now = 0; poster = false;
    playing = true; $('sl-play').innerHTML = ICON.pause + ' Pause'; t0 = performance.now() - now * 1000;
    var u = musicUrl(); if (u) { if (audio.dataset.src !== u) { audio.src = u; audio.dataset.src = u; } audio.volume = P.volume; try { audio.currentTime = now; } catch (e) {} audio.play().catch(function () {}); }
    var tick = function () { now = (performance.now() - t0) / 1000; if (now >= total()) { now = total(); draw(); stop(); return; } var si = sceneAt(now); if (si !== sel) { sel = si; drawList(); drawInspector(); } draw(); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
  }
  function sceneAt(t) { var st = starts(); for (var i = st.length - 1; i >= 0; i--) if (t >= st[i]) return i; return 0; }
  $('sl-play').onclick = play;
  $('sl-seek').oninput = function () { stop(); poster = false; now = +this.value; draw(); };

  // ---------------------------------------------------------------- the editor
  var ICON = {
    play: '<svg width="16" height="16" viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z" fill="currentColor"/></svg>',
    pause: '<svg width="16" height="16" viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z" fill="currentColor"/></svg>'
  };
  function esc(s) { return String(s).replace(/[&<>"']/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]; }); }
  function plain(s) { return String(s || '').replace(/\*/g, ''); }
  function drawList() {
    var ul = $('sl-scenes'), st = starts(); ul.innerHTML = '';
    P.scenes.forEach(function (s, i) {
      var li = document.createElement('li'); li.className = i === sel ? 'on' : ''; li.tabIndex = 0;
      li.innerHTML = '<span class="n">' + (i + 1) + '</span><span class="t"><b>' + esc(TYPES[s.type].name) + '</b><small>' + esc(plain(s.t1 || s.t2 || s.num || '').slice(0, 40) || '(empty)') + '</small></span><span class="d">' + s.dur.toFixed(1) + 's</span>';
      li.onclick = function () { sel = i; stop(); poster = false; now = st[i] + Math.min(s.dur - 0.1, 2.2); drawList(); drawInspector(); draw(); };
      li.onkeydown = function (e) { if (e.key === 'Enter') li.onclick(); };
      ul.appendChild(li);
    });
    $('sl-count').textContent = P.scenes.length + ' / ' + MAX_SCENES + ' scenes, ' + total().toFixed(1) + ' s';
    $('sl-add').disabled = P.scenes.length >= MAX_SCENES;
    $('sl-title-text').textContent = 'Silesia - ' + (P.title || 'Untitled');
  }
  function drawInspector() {
    var s = P.scenes[sel], box = $('sl-fields'); if (!s) return; box.innerHTML = '';
    var typeSel = document.createElement('select'); typeSel.className = 'in';
    Object.keys(TYPES).forEach(function (k) { var o = document.createElement('option'); o.value = k; o.textContent = TYPES[k].name; o.selected = k === s.type; typeSel.appendChild(o); });
    typeSel.onchange = function () { var n = scene(typeSel.value); ['t1', 't2', 't3', 'pic'].forEach(function (k) { if (s[k] && k in n) n[k] = s[k]; }); n.id = s.id; P.scenes[sel] = n; changed(); drawInspector(); };
    box.appendChild(label('Scene type', typeSel));
    TYPES[s.type].fields.forEach(function (f) {
      var key = f[0], el;
      if (f[2] === 'pic') {
        el = document.createElement('div'); el.className = 'pics';
        Object.keys(PICS).forEach(function (k) {
          var b = document.createElement('button'); b.type = 'button'; b.title = PICS[k][0]; b.className = s[key] === 'preset:' + k ? 'on' : '';
          b.innerHTML = '<img src="' + PICS[k][1] + '" alt="">'; b.onclick = function () { s[key] = 'preset:' + k; changed(); drawInspector(); }; el.appendChild(b);
        });
        var up = document.createElement('label'); up.className = 'btn small'; up.innerHTML = 'Your picture<input type="file" accept="image/*" class="vh">';
        up.querySelector('input').onchange = function () { var file = this.files[0]; if (!file) return; readPicture(file).then(function (d) { s[key] = d; changed(); drawInspector(); }, function (e) { say(e.message, true); }); };
        if (s[key] && s[key].indexOf('data:') === 0) { var mine = document.createElement('button'); mine.type = 'button'; mine.className = 'on'; mine.title = 'Your picture'; mine.innerHTML = '<img src="' + s[key] + '" alt="">'; el.appendChild(mine); }
        el.appendChild(up);
      } else if (f[2] === 'lines') {
        el = document.createElement('textarea'); el.className = 'in'; el.rows = 5; el.value = s[key] || ''; el.placeholder = f[3];
        el.oninput = function () { s[key] = el.value.split('\n').slice(0, 6).join('\n'); changed(true); };
      } else {
        el = document.createElement('input'); el.className = 'in'; el.maxLength = 60; el.value = s[key] || ''; el.placeholder = f[3]; el.spellcheck = true;
        el.oninput = function () { s[key] = el.value; changed(true); };
      }
      box.appendChild(label(f[1], el));
    });
    var dur = document.createElement('input'); dur.type = 'range'; dur.min = 1.5; dur.max = 6; dur.step = 0.1; dur.value = s.dur;
    var dl = document.createElement('span'); dl.className = 'dv'; dl.textContent = s.dur.toFixed(1) + ' s';
    dur.oninput = function () { var v = +dur.value, rest = total() - s.dur; s.dur = Math.min(v, MAX_DUR - rest); dur.value = s.dur; dl.textContent = s.dur.toFixed(1) + ' s'; changed(true); drawList(); };
    var wrap = document.createElement('div'); wrap.className = 'dur'; wrap.appendChild(dur); wrap.appendChild(dl); box.appendChild(label('How long', wrap));
  }
  function label(text, el) { var l = document.createElement('label'); l.className = 'field'; var sp = document.createElement('span'); sp.textContent = text; l.appendChild(sp); l.appendChild(el); return l; }
  var saveTimer = 0;
  function changed(soft) { if (!soft) drawList(); else $('sl-count').textContent = P.scenes.length + ' / ' + MAX_SCENES + ' scenes, ' + total().toFixed(1) + ' s'; draw(); clearTimeout(saveTimer); saveTimer = setTimeout(autosave, 600); var li = $('sl-scenes').children[sel]; if (li && soft) { var s = P.scenes[sel]; li.querySelector('small').textContent = plain(s.t1 || s.t2 || s.num || '').slice(0, 40) || '(empty)'; } }
  function autosave() { try { localStorage.setItem('silesia-project', JSON.stringify(P)); $('sl-saved').textContent = 'Saved on this device'; } catch (e) { $('sl-saved').textContent = 'Too big to keep on this device. Use Save to keep it.'; } }
  function load(p) {
    if (!p || !Array.isArray(p.scenes) || !p.scenes.length) throw new Error('That isn\'t a Silesia project.');
    p.scenes = p.scenes.filter(function (s) { return s && TYPES[s.type]; }).slice(0, MAX_SCENES).map(function (s) { var n = scene(s.type); Object.keys(n).forEach(function (k) { if (k !== 'id' && typeof s[k] === typeof n[k]) n[k] = s[k]; }); n.dur = cl(+s.dur || n.dur, 1.5, 6); if (n.pic && !/^(preset:[a-z]+|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+)$/.test(n.pic)) n.pic = 'preset:silesia'; return n; });
    if (!p.scenes.length) throw new Error('That project has no scenes.');
    P = { v: 1, title: String(p.title || 'Untitled').slice(0, 60), theme: THEMES[p.theme] ? p.theme : 'aero', music: MUSIC[p.music] && p.music !== 'mine' ? p.music : 'aero', volume: cl(+p.volume || 0.8, 0, 1), scenes: p.scenes };
    while (total() > MAX_DUR) P.scenes.pop();
    sel = 0; stop(); now = Math.min(P.scenes[0].dur - 0.1, 2.2); poster = true; $('sl-name').value = P.title; $('sl-theme').value = P.theme; $('sl-music').value = P.music; $('sl-vol').value = P.volume;
    drawList(); drawInspector(); draw();
  }
  // scene buttons
  $('sl-add').onclick = function () { $('sl-addmenu').hidden = !$('sl-addmenu').hidden; };
  Object.keys(TYPES).forEach(function (k) {
    var b = document.createElement('button'); b.type = 'button'; b.textContent = TYPES[k].name;
    b.onclick = function () { if (P.scenes.length >= MAX_SCENES) return; if (total() + TYPES[k].dur > MAX_DUR) { say('Videos can be up to ' + MAX_DUR + ' seconds.', true); return; } P.scenes.splice(sel + 1, 0, scene(k)); sel++; $('sl-addmenu').hidden = true; changed(); drawInspector(); now = starts()[sel] + 1.5; draw(); };
    $('sl-addmenu').appendChild(b);
  });
  $('sl-up').onclick = function () { if (sel < 1) return; var s = P.scenes.splice(sel, 1)[0]; P.scenes.splice(--sel, 0, s); changed(); };
  $('sl-down').onclick = function () { if (sel >= P.scenes.length - 1) return; var s = P.scenes.splice(sel, 1)[0]; P.scenes.splice(++sel, 0, s); changed(); };
  $('sl-dup').onclick = function () { if (P.scenes.length >= MAX_SCENES || total() + P.scenes[sel].dur > MAX_DUR) return say('No room for more scenes.', true); var c = JSON.parse(JSON.stringify(P.scenes[sel])); c.id = uid(); P.scenes.splice(++sel, 0, c); changed(); drawInspector(); };
  $('sl-del').onclick = function () { if (P.scenes.length < 2) return say('A video needs at least one scene.', true); P.scenes.splice(sel, 1); sel = Math.min(sel, P.scenes.length - 1); now = Math.min(now, total()); changed(); drawInspector(); };
  // project settings
  Object.keys(THEMES).forEach(function (k) { var o = document.createElement('option'); o.value = k; o.textContent = THEMES[k].name; $('sl-theme').appendChild(o); });
  Object.keys(MUSIC).forEach(function (k) { var o = document.createElement('option'); o.value = k; o.textContent = MUSIC[k]; $('sl-music').appendChild(o); });
  $('sl-name').oninput = function () { P.title = this.value.slice(0, 60); $('sl-title-text').textContent = 'Silesia - ' + (P.title || 'Untitled'); changed(true); };
  $('sl-theme').onchange = function () { P.theme = this.value; changed(true); };
  $('sl-music').onchange = function () {
    stop();
    if (this.value === 'mine') { $('sl-myfile').click(); this.value = myMusic ? 'mine' : P.music; return; }
    P.music = this.value; changed(true);
  };
  $('sl-myfile').onchange = function () {
    var f = this.files[0]; if (!f) return;
    if (!/^audio\//.test(f.type)) return say('That isn\'t a music file.', true);
    if (f.size > 20e6) return say('That music file is too big (max 20 MB).', true);
    if (myMusic) URL.revokeObjectURL(myMusic); myMusic = URL.createObjectURL(f); myMusicName = f.name; P.music = 'mine'; $('sl-music').value = 'mine';
    say('Using "' + f.name + '". Only use music you made or are allowed to use.'); changed(true);
  };
  $('sl-vol').oninput = function () { P.volume = +this.value; audio.volume = P.volume; changed(true); };
  // toolbar
  $('sl-new').onclick = function () { if (confirmLose()) { load(blank()); say('New video started.'); } };
  $('sl-example').onclick = function () { if (confirmLose()) { load(starter()); say('Loaded the example Short. Change the words to make it yours!'); } };
  $('sl-save').onclick = function () { var b = new Blob([JSON.stringify(P)], { type: 'application/json' }); dl(b, safeName(P.title) + '.silesia'); say('Saved ' + safeName(P.title) + '.silesia. Keep it to change your video later.'); };
  $('sl-open').onchange = function () {
    var f = this.files[0]; this.value = ''; if (!f) return;
    if (f.size > 30e6) return say('That file is too big.', true);
    f.text().then(function (txt) { load(JSON.parse(txt)); autosave(); say('Opened ' + f.name + '.'); }).catch(function (e) { say(e instanceof SyntaxError ? 'That isn\'t a Silesia project.' : e.message, true); });
  };
  function confirmLose() { return P.scenes.length < 2 || window.confirm('Start over? Your current video is replaced. (Use Save first to keep it.)'); }
  function safeName(s) { return (String(s || 'video').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'video').slice(0, 40); }
  function dl(blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
  function say(text, err) { var m = $('sl-msg'); m.textContent = text || ''; m.className = 'msg' + (err ? ' err' : ''); clearTimeout(say.t); if (text) say.t = setTimeout(function () { m.textContent = ''; }, 7000); }

  // ---------------------------------------------------------------- make the video (MP4)
  function pickVideoCodec() {
    if (!window.VideoEncoder) return Promise.resolve(null);
    var list = ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.640032'], i = 0;
    var next = function () {
      if (i >= list.length) return null; var codec = list[i++];
      return VideoEncoder.isConfigSupported({ codec: codec, width: W, height: H, bitrate: 8e6, framerate: FPS }).then(function (r) { return r.supported ? codec : next(); }, next);
    };
    return next();
  }
  // the sound format: AAC works everywhere; Opus is the backup for browsers that can't make AAC
  function audioCodec() {
    if (!window.AudioEncoder) return Promise.resolve(null);
    var test = function (codec) { return AudioEncoder.isConfigSupported({ codec: codec, sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 }).then(function (r) { return r.supported ? codec : null; }, function () { return null; }); };
    return test('mp4a.40.2').then(function (c) { return c || test('opus'); });
  }
  function renderMusic(dur) {
    var u = musicUrl(); if (!u) return Promise.resolve(null);
    var sr = 48000, ctx = new OfflineAudioContext(2, Math.ceil(dur * sr), sr);
    return fetch(u).then(function (r) { return r.arrayBuffer(); }).then(function (buf) { return ctx.decodeAudioData(buf); }).then(function (ab) {
      var src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = ab; src.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(P.volume, 0); g.gain.setValueAtTime(P.volume, Math.max(0, dur - 0.6)); g.gain.linearRampToValueAtTime(0, dur);
      src.start(0); return ctx.startRendering();
    });
  }
  var busy = false;
  $('sl-make').onclick = function () {
    if (busy) return; stop(); busy = true;
    var dlg = $('sl-export'); dlg.hidden = false; $('sl-ex-done').hidden = true; $('sl-ex-work').hidden = false; setProg(0, 'Getting ready...');
    var dur = total(), cancelled = false; $('sl-ex-cancel').onclick = function () { cancelled = true; };
    Promise.all([pickVideoCodec(), audioCodec(), waitPics()]).then(function (r) {
      var codec = r[0], acodec = r[1], needAudio = P.music !== 'none';
      if (codec && (acodec || !needAudio)) return fastExport(codec, needAudio ? acodec : null, dur, function () { return cancelled; });
      return liveExport(dur, function () { return cancelled; });
    }).then(function (res) {
      if (!res) { dlg.hidden = true; say('Stopped making the video.'); return; }
      var name = safeName(P.title) + '.' + res.ext; $('sl-ex-work').hidden = true; $('sl-ex-done').hidden = false;
      $('sl-ex-info').textContent = name + ' (' + (res.blob.size / 1048576).toFixed(1) + ' MB, ' + dur.toFixed(1) + ' seconds)';
      var url = URL.createObjectURL(res.blob); $('sl-ex-video').src = url; $('sl-ex-dl').onclick = function () { dl(res.blob, name); };
      $('sl-ex-close').onclick = function () { dlg.hidden = true; $('sl-ex-video').removeAttribute('src'); URL.revokeObjectURL(url); };
    }).catch(function (e) { dlg.hidden = true; say('Couldn\'t make the video: ' + (e && e.message || e) + '. Try Chrome or Edge.', true); })
      .then(function () { busy = false; });
  };
  function setProg(p, text) { $('sl-ex-bar').style.width = Math.round(p * 100) + '%'; $('sl-ex-text').textContent = text; }
  // fast way: draw every frame and encode it with WebCodecs (faster than real time on most computers)
  function fastExport(codec, acodec, dur, isCancelled) {
    var withAudio = !!acodec;
    var c = document.createElement('canvas'); c.width = W; c.height = H; var g = c.getContext('2d');
    var target = new Mp4Muxer.ArrayBufferTarget(), err = null;
    var muxer = new Mp4Muxer.Muxer({ target: target, video: { codec: 'avc', width: W, height: H, frameRate: FPS }, audio: withAudio ? { codec: acodec === 'opus' ? 'opus' : 'aac', numberOfChannels: 2, sampleRate: 48000 } : undefined, fastStart: 'in-memory', firstTimestampBehavior: 'offset' });
    var venc = new VideoEncoder({ output: function (ch, meta) { muxer.addVideoChunk(ch, meta); }, error: function (e) { err = e; } });
    venc.configure({ codec: codec, width: W, height: H, bitrate: 8e6, framerate: FPS, avc: { format: 'avc' } });
    var frames = Math.round(dur * FPS), i = 0;
    var musicP = withAudio ? (setProg(0, 'Getting the music ready...'), renderMusic(dur)) : Promise.resolve(null);
    return musicP.then(function (ab) {
      return new Promise(function (ok, no) {
        var step = function () {
          if (err) return no(err); if (isCancelled()) { try { venc.close(); } catch (e) {} return ok(null); }
          var n = 0;
          while (i < frames && n < 6 && venc.encodeQueueSize < 8) {
            frame(g, i / FPS); var vf = new VideoFrame(c, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
            venc.encode(vf, { keyFrame: i % (FPS * 2) === 0 }); vf.close(); i++; n++;
          }
          setProg(i / frames * 0.95, 'Making frame ' + i + ' of ' + frames + '...');
          if (i < frames) return setTimeout(step, 0);
          venc.flush().then(function () { venc.close(); return ab ? encodeAudio(muxer, ab, acodec) : null; }).then(function () {
            setProg(1, 'Almost done...'); muxer.finalize(); ok({ blob: new Blob([target.buffer], { type: 'video/mp4' }), ext: 'mp4' });
          }, no);
        };
        step();
      });
    });
  }
  function encodeAudio(muxer, ab, acodec) {
    var err = null, aenc = new AudioEncoder({ output: function (ch, meta) { muxer.addAudioChunk(ch, meta); }, error: function (e) { err = e; } });
    aenc.configure({ codec: acodec, sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 });
    var L = ab.getChannelData(0), R = ab.numberOfChannels > 1 ? ab.getChannelData(1) : L, N = 1024;
    for (var p = 0; p < L.length; p += N) {
      var n = Math.min(N, L.length - p), data = new Float32Array(n * 2); data.set(L.subarray(p, p + n), 0); data.set(R.subarray(p, p + n), n);
      var ad = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(p * 1e6 / 48000), data: data });
      aenc.encode(ad); ad.close();
    }
    return aenc.flush().then(function () { aenc.close(); if (err) throw err; });
  }
  // backup way: play the video once and record it (takes as long as the video)
  function liveExport(dur, isCancelled) {
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return Promise.reject(new Error('This browser can\'t make videos'));
    var types = ['video/mp4;codecs="avc1.42E01E, mp4a.40.2"', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1,opus', 'video/mp4;codecs=avc1', 'video/webm;codecs=vp9,opus', 'video/webm', 'video/mp4'], mime = types.filter(function (m) { return MediaRecorder.isTypeSupported(m); })[0];
    if (!mime) return Promise.reject(new Error('This browser can\'t make videos'));
    var c = document.createElement('canvas'); c.width = W; c.height = H; var g = c.getContext('2d'), stream = c.captureStream(FPS);
    var actx = null, src = null;
    var musicP = renderMusic(dur).then(function (ab) {
      if (!ab) return;
      actx = new (window.AudioContext || window.webkitAudioContext)(); var d = actx.createMediaStreamDestination();
      src = actx.createBufferSource(); src.buffer = ab; src.connect(d); d.stream.getAudioTracks().forEach(function (tr) { stream.addTrack(tr); });
    });
    return musicP.then(function () {
      return new Promise(function (ok, no) {
        var chunks = [], rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8e6 });
        rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
        rec.onerror = function (e) { no(e.error || new Error('Recording failed')); };
        var startT = 0, stopped = false;
        rec.onstop = function () { if (actx) actx.close(); if (isCancelled()) return ok(null); ok({ blob: new Blob(chunks, { type: mime.split(';')[0] }), ext: /mp4/.test(mime) ? 'mp4' : 'webm' }); };
        frame(g, 0); rec.start(250); if (src) src.start(); startT = performance.now();
        var tick = function () {
          var t = (performance.now() - startT) / 1000;
          if (isCancelled() || t >= dur) { if (!stopped) { stopped = true; frame(g, Math.min(t, dur - 0.001)); setTimeout(function () { rec.stop(); }, 150); } return; }
          frame(g, t); setProg(t / dur, 'Recording... ' + Math.ceil(dur - t) + ' s left (keep this tab open)'); requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    });
  }

  // ---------------------------------------------------------------- start
  var saved = null; try { saved = JSON.parse(localStorage.getItem('silesia-project') || 'null'); } catch (e) {}
  var startUp = function () { try { if (saved) load(saved); else load(starter()); } catch (e) { load(starter()); } };
  (document.fonts && document.fonts.load ? Promise.all([document.fonts.load('900 100px "Inter"'), document.fonts.load('600 30px "Inter"')]).catch(function () {}) : Promise.resolve()).then(function () {
    startUp(); window.addEventListener('resize', draw);
  });
  window.Silesia = { frame: frame, get project() { return P; }, load: load, total: total };
})();
