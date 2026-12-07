/* Helvetic Script 2D: sprites, stickmen, keys, mouse, sound and a stage, for the Run playground.
   Coordinates are like BluePixel and Scratch: (0, 0) is the middle, x goes right (-240..240), y goes up (-180..180). */
(function (root) {
  'use strict';
  var W = 480, H = 360;

  function Stage2D(canvas, hooks) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.hooks = hooks || {};
    this.sprites = [];
    this.texts = [];
    this.keys = {};
    this.mouse = { x: 0, y: 0, down: false };
    this.background = '#ffffff';
    this.images = {};
    this.running = false;
    this.bindInput();
  }

  Stage2D.prototype.bindInput = function () {
    var self = this;
    function keyName(e) { var k = e.key; if (k === ' ') return 'space'; if (k.indexOf('Arrow') === 0) return k.slice(5).toLowerCase(); return k.length === 1 ? k.toLowerCase() : k.toLowerCase(); }
    this.onKey = function (e) {
      if (!self.running || (e.target && /input|textarea/i.test(e.target.tagName)) || (e.target && e.target.closest && e.target.closest('.cm-editor'))) return;
      var k = keyName(e), down = e.type === 'keydown';
      if (['space', 'up', 'down', 'left', 'right'].indexOf(k) >= 0) e.preventDefault();
      if (down && !self.keys[k] && self.rt) { self.rt.fire('key', function (a) { return !a.length || a[0] === k || a[0] === 'any'; }, [k]); }
      if (!down && self.rt) self.rt.fire('keyup', function (a) { return !a.length || a[0] === k || a[0] === 'any'; }, [k]);
      self.keys[k] = down;
    };
    function pos(e) { var r = self.cv.getBoundingClientRect(), p = e.touches ? e.touches[0] || e.changedTouches[0] : e; return { x: (p.clientX - r.left) / r.width * W - W / 2, y: H / 2 - (p.clientY - r.top) / r.height * H }; }
    this.onMove = function (e) { var p = pos(e); self.mouse.x = Math.round(p.x); self.mouse.y = Math.round(p.y); };
    this.onDown = function (e) {
      self.onMove(e); self.mouse.down = true;
      if (!self.rt) return;
      self.rt.fire('click', null, [self.mouse.x, self.mouse.y]);
      // top-most sprite under the mouse
      for (var i = self.sprites.length - 1; i >= 0; i--) {
        var s = self.sprites[i];
        if (s.visible && s.hit(self.mouse.x, self.mouse.y)) { self.rt.fire('clicked', function (a, owner) { return owner === s || a[0] === s; }, [self.mouse.x, self.mouse.y]); break; }
      }
    };
    this.onUp = function () { self.mouse.down = false; };
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKey);
    this.cv.addEventListener('mousemove', this.onMove);
    this.cv.addEventListener('mousedown', this.onDown);
    window.addEventListener('mouseup', this.onUp);
    this.cv.addEventListener('touchstart', function (e) { e.preventDefault(); self.onDown(e); }, { passive: false });
    this.cv.addEventListener('touchmove', function (e) { e.preventDefault(); self.onMove(e); }, { passive: false });
    this.cv.addEventListener('touchend', this.onUp);
  };

  // ---------------------------------------------------------------- sprites
  function Sprite(stage, costume, x, y) {
    this.__stage = stage;
    this.costume = costume == null ? 'box' : String(costume);
    this.x = +x || 0; this.y = +y || 0;
    this.angle = 90; // 90 = facing right, like Scratch
    this.size = 100;
    this.visible = true;
    this.color = '#4f93e6';
    this.vx = 0; this.vy = 0; this.gravity = 0; this.onGround = false; this.floor = -180;
    this.bubble = null; this.bubbleT = 0;
    this.name = '';
    this.data = {};
  }
  Sprite.prototype.radius = function () { return 24 * this.size / 100; };
  Sprite.prototype.move = function (steps) { var a = (90 - this.angle) * Math.PI / 180; this.x += Math.cos(a) * steps; this.y += Math.sin(a) * steps; };
  Sprite.prototype.turn = function (deg) { this.angle = (this.angle + deg) % 360; };
  Sprite.prototype.point = function (deg) { this.angle = deg; };
  Sprite.prototype.pointTowards = function (o) { var t = target(this.__stage, o); this.angle = 90 - Math.atan2(t.y - this.y, t.x - this.x) * 180 / Math.PI; };
  Sprite.prototype.goto = function (x, y) { if (typeof x === 'object' && x) { this.x = x.x; this.y = x.y; } else { this.x = x; this.y = y; } };
  Sprite.prototype.glide = function (x, y, secs) {
    var self = this, sx = this.x, sy = this.y, t0 = performance.now(), ms = (secs || 1) * 1000;
    return new Promise(function (ok) {
      (function step() {
        var k = Math.min(1, (performance.now() - t0) / ms);
        self.x = sx + (x - sx) * k; self.y = sy + (y - sy) * k;
        if (k < 1 && self.__stage.running) requestAnimationFrame(step); else ok();
      })();
    });
  };
  Sprite.prototype.say = function (text, secs) { this.bubble = text == null || text === '' ? null : root.Run32.show(text); this.bubbleT = secs || 0; this.think = false; };
  Sprite.prototype.thinkAbout = function (text, secs) { this.say(text, secs); this.think = true; };
  Sprite.prototype.show = function () { this.visible = true; };
  Sprite.prototype.hide = function () { this.visible = false; };
  Sprite.prototype.hit = function (x, y) { var r = this.radius(); return Math.abs(x - this.x) < r && Math.abs(y - this.y) < r * (this.kind === 'stickman' ? 2.2 : 1); };
  Sprite.prototype.box = function () { var r = this.radius(); return this.kind === 'stickman' ? { x0: this.x - r * 0.6, x1: this.x + r * 0.6, y0: this.y - r * 0.2, y1: this.y + r * 3 } : { x0: this.x - r, x1: this.x + r, y0: this.y - r, y1: this.y + r }; };
  Sprite.prototype.touching = function (o) {
    if (!this.visible) return false;
    var a = this.box();
    if (o === 'edge') return a.x0 < -W / 2 || a.x1 > W / 2 || a.y0 < -H / 2 || a.y1 > H / 2;
    if (o === 'mouse') { var m = this.__stage.mouse; return m.x > a.x0 && m.x < a.x1 && m.y > a.y0 && m.y < a.y1; }
    var list = Array.isArray(o) ? o : [o];
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      if (!s || s === this || !s.visible || s.removed) continue;
      var b = s.box();
      if (a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0) return true;
    }
    return false;
  };
  Sprite.prototype.distanceTo = function (o) { var t = target(this.__stage, o); return Math.hypot(t.x - this.x, t.y - this.y); };
  Sprite.prototype.bounce = function () {
    var r = this.radius(), hit = false;
    if (this.x < -W / 2 + r || this.x > W / 2 - r) { this.angle = -this.angle; this.vx = -this.vx; this.x = Math.max(-W / 2 + r, Math.min(W / 2 - r, this.x)); hit = true; }
    if (this.y < -H / 2 + r || this.y > H / 2 - r) { this.angle = 180 - this.angle; this.vy = -this.vy; this.y = Math.max(-H / 2 + r, Math.min(H / 2 - r, this.y)); hit = true; }
    return hit;
  };
  Sprite.prototype.keepOnStage = function () { var r = this.radius(); this.x = Math.max(-W / 2 + r, Math.min(W / 2 - r, this.x)); this.y = Math.max(-H / 2 + r, Math.min(H / 2 - r, this.y)); };
  Sprite.prototype.jump = function (power) { if (this.onGround || !this.gravity) { this.vy = power || 9; this.onGround = false; } };
  Sprite.prototype.clone = function () {
    var c = Object.create(Object.getPrototypeOf(this));
    for (var k in this) if (Object.prototype.hasOwnProperty.call(this, k)) c[k] = k === 'data' ? Object.assign({}, this.data) : this[k];
    c.bubble = null; c.isClone = true;
    this.__stage.sprites.push(c);
    return c;
  };
  Sprite.prototype.remove = function () { this.removed = true; var l = this.__stage.sprites, i = l.indexOf(this); if (i >= 0) l.splice(i, 1); };
  Sprite.prototype.front = function () { this.remove(); this.removed = false; this.__stage.sprites.push(this); };
  Sprite.prototype.back = function () { this.remove(); this.removed = false; this.__stage.sprites.unshift(this); };

  function target(stage, o) { if (o === 'mouse') return stage.mouse; if (o && typeof o === 'object') return o; return { x: 0, y: 0 }; }

  Stage2D.prototype.reset = function () {
    this.sprites = []; this.texts = []; this.keys = {}; this.background = '#ffffff'; this.pen = [];
  };

  // ---------------------------------------------------------------- the API Helvetic Script code can use
  Stage2D.prototype.api = function () {
    var stage = this;
    function make(costume, x, y) { var s = new Sprite(stage, costume, x, y); stage.sprites.push(s); return s; }
    var api = {
      Sprite: function (costume, x, y) { if (costume && typeof costume === 'object') { var o = costume; var s = make(o.costume, o.x, o.y); Object.assign(s, o); return s; } return make(costume, x, y); },
      Stickman: function (x, y, color) {
        var o = x && typeof x === 'object' ? x : null;
        var s = make('stickman', o ? o.x : x, o ? o.y : y);
        s.kind = 'stickman'; s.color = (o && o.color) || color || '#222'; s.gravity = 0.6; s.floor = -150; s.name = (o && o.name) || '';
        return s;
      },
      Text: function (text, x, y, size) { var t = { text: text, x: x || 0, y: y || 0, size: size || 22, color: '#222', visible: true, remove: function () { var i = stage.texts.indexOf(t); if (i >= 0) stage.texts.splice(i, 1); } }; stage.texts.push(t); return t; },
      key: function (name) { return !!stage.keys[String(name).toLowerCase()]; },
      mouse: stage.mouse,
      stage: {
        get background() { return stage.background; }, set background(v) { stage.background = v; },
        width: W, height: H,
        get sprites() { return stage.sprites.slice(); },
        line: function (x1, y1, x2, y2, color, w) { stage.pen.push(['l', x1, y1, x2, y2, color || '#222', w || 3]); },
        dot: function (x, y, r, color) { stage.pen.push(['d', x, y, r || 4, color || '#222']); },
        clearPen: function () { stage.pen = []; }
      },
      beep: function (freq, secs) {
        try {
          var ac = stage.audio || (stage.audio = new (window.AudioContext || window.webkitAudioContext)());
          var o = ac.createOscillator(), g = ac.createGain();
          o.frequency.value = freq || 440; o.type = 'square'; g.gain.value = 0.06;
          o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + (secs || 0.15));
        } catch (e) { /* no sound */ }
      },
      sound: function (url) { try { var a = new Audio(url); a.play().catch(function () {}); return a; } catch (e) { return null; } },
      send: function (name, data) { if (stage.rt) return stage.rt.fire('message', function (a) { return a[0] === name; }, [data === undefined ? null : data]); },
      timer: function () { return (performance.now() - stage.startT) / 1000; }
    };
    return api;
  };
  // types so the Helvetic Script checker knows these names
  Stage2D.globals = {
    Sprite: { fn: 'rest', ret: 'any' }, Stickman: { fn: 'rest', ret: 'any' }, Text: { fn: 'rest', ret: 'any' }, key: { fn: ['str'], ret: 'bool' },
    mouse: 'any', stage: 'any', beep: { fn: 'rest', ret: 'void' }, sound: { fn: ['str'], ret: 'any' }, send: { fn: 'rest', ret: 'void' }, timer: { fn: [], ret: 'float' }
  };

  // ---------------------------------------------------------------- running
  Stage2D.prototype.start = function (rt) {
    var self = this;
    this.rt = rt; this.running = true; this.startT = performance.now();
    var last = performance.now(), busy = new Set();
    rt.fire('start');
    (function loop(now) {
      if (!self.running) return;
      var dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      self.physics(dt);
      (rt.handlers.frame || []).forEach(function (h) {
        if (busy.has(h)) return;
        busy.add(h);
        rt.call(h.fn, [dt]).then(function () { busy.delete(h); });
      });
      self.draw();
      self.raf = requestAnimationFrame(loop);
    })(last);
  };
  Stage2D.prototype.stop = function () {
    this.running = false;
    cancelAnimationFrame(this.raf);
    if (this.rt) { this.rt.fire('stop'); this.rt.stop(); }
  };
  Stage2D.prototype.destroy = function () {
    this.stop();
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('keyup', this.onKey);
    window.removeEventListener('mouseup', this.onUp);
  };
  Stage2D.prototype.physics = function (dt) {
    var k = dt * 60;
    this.sprites.forEach(function (s) {
      if (s.bubbleT > 0) { s.bubbleT -= dt; if (s.bubbleT <= 0) s.bubble = null; }
      if (!s.gravity && !s.vx && !s.vy) return;
      s.vy -= s.gravity * k;
      s.x += s.vx * k; s.y += s.vy * k;
      s.onGround = false;
      if (s.gravity && s.y <= s.floor) { s.y = s.floor; s.vy = 0; s.onGround = true; }
    });
  };

  // ---------------------------------------------------------------- drawing
  Stage2D.prototype.draw = function () {
    var c = this.ctx, cw = this.cv.width, ch = this.cv.height, sc = cw / W;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = this.background; c.fillRect(0, 0, cw, ch);
    if (/^(https?:|data:)/.test(this.background)) { var bg = this.img(this.background); if (bg) c.drawImage(bg, 0, 0, cw, ch); }
    c.setTransform(sc, 0, 0, -sc, cw / 2, ch / 2); // stage units, y up
    var self = this;
    (this.pen || []).forEach(function (p) {
      c.strokeStyle = c.fillStyle = p[p[0] === 'l' ? 5 : 4]; c.lineCap = 'round';
      if (p[0] === 'l') { c.lineWidth = p[6]; c.beginPath(); c.moveTo(p[1], p[2]); c.lineTo(p[3], p[4]); c.stroke(); }
      else { c.beginPath(); c.arc(p[1], p[2], p[3], 0, 7); c.fill(); }
    });
    this.sprites.forEach(function (s) { if (s.visible) self.drawSprite(c, s); });
    // text and speech bubbles the right way up
    c.setTransform(sc, 0, 0, sc, cw / 2, ch / 2);
    this.texts.forEach(function (t) {
      if (!t.visible) return;
      c.font = 'bold ' + t.size + 'px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = t.color; c.fillText(root.Run32.show(t.text), t.x, -t.y);
    });
    this.sprites.forEach(function (s) { if (s.visible && s.bubble != null) self.drawBubble(c, s); });
  };
  Stage2D.prototype.img = function (url) {
    var im = this.images[url];
    if (!im) { im = this.images[url] = new Image(); im.crossOrigin = 'anonymous'; im.src = url; }
    return im.complete && im.naturalWidth ? im : null;
  };
  Stage2D.prototype.drawSprite = function (c, s) {
    var r = s.radius(), cos = s.costume;
    c.save();
    c.translate(s.x, s.y);
    if (s.kind === 'stickman') {
      var sz = s.size / 100, walk = Math.sin(performance.now() / 90) * (Math.abs(s.vx) > 0.1 ? 1 : 0);
      c.scale(sz, sz); c.strokeStyle = s.color; c.lineWidth = 5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(0, 26); c.lineTo(-10 * (1 + walk * 0.5), 0); c.moveTo(0, 26); c.lineTo(10 * (1 - walk * 0.5), 0);
      c.moveTo(0, 26); c.lineTo(0, 56); c.moveTo(0, 50); c.lineTo(-13, 34 + walk * 4); c.moveTo(0, 50); c.lineTo(13, 34 - walk * 4); c.stroke();
      c.fillStyle = s.color; c.beginPath(); c.arc(0, 66, 10, 0, 7); c.fill();
      c.restore();
      return;
    }
    c.rotate((90 - s.angle) * Math.PI / 180);
    c.fillStyle = s.color; c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 2;
    if (/^(https?:|data:)/.test(cos)) {
      var im = this.img(cos);
      if (im) { var w = 2 * r * Math.min(1, im.naturalWidth / im.naturalHeight), h = 2 * r * Math.min(1, im.naturalHeight / im.naturalWidth); c.scale(1, -1); c.drawImage(im, -w / 2, -h / 2, w, h); }
    } else if (cos === 'box' || cos === 'square') { c.fillRect(-r, -r, 2 * r, 2 * r); c.strokeRect(-r, -r, 2 * r, 2 * r); }
    else if (cos === 'circle' || cos === 'ball') { c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.stroke(); }
    else if (cos === 'triangle') { c.beginPath(); c.moveTo(r, 0); c.lineTo(-r, r * 0.8); c.lineTo(-r, -r * 0.8); c.closePath(); c.fill(); c.stroke(); }
    else if (cos === 'star') { c.beginPath(); for (var i = 0; i < 10; i++) { var a = i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); c.fill(); c.stroke(); }
    else { // emoji or letters
      c.scale(1, -1); c.font = Math.round(r * 1.7) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(cos, 0, r * 0.08);
    }
    c.restore();
  };
  Stage2D.prototype.drawBubble = function (c, s) {
    var text = String(s.bubble), x = s.x + 18, y = -(s.y + (s.kind === 'stickman' ? 82 * s.size / 100 : s.radius() + 10));
    c.font = '14px system-ui, sans-serif';
    var w = Math.min(200, c.measureText(text).width + 16), h = 26;
    x = Math.max(-W / 2 + 4, Math.min(W / 2 - w - 4, x)); y = Math.max(-H / 2 + h + 4, y);
    c.fillStyle = '#fff'; c.strokeStyle = '#999'; c.lineWidth = 1.5;
    c.beginPath(); if (c.roundRect) c.roundRect(x, y - h, w, h, 10); else c.rect(x, y - h, w, h); c.fill(); c.stroke();
    c.fillStyle = '#222'; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillText(text.length > 28 ? text.slice(0, 27) + '…' : text, x + 8, y - h / 2);
  };

  root.Run32Stage2D = Stage2D;
})(typeof window !== 'undefined' ? window : this);
