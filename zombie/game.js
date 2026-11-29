/* Zombie Survival 2009: the game itself.
   One player (the host, or you when playing alone) runs the zombies. Everyone moves their own
   survivor and shoots their own bullets; hits on zombies are sent to the host. */
(function () {
  'use strict';
  var D = window.ZS, G = D.GROUND, LW = D.W;
  var GRAV = 1700, JUMP = 640, RUN = 260;
  var TYPES = ['walker', 'runner', 'tank', 'spitter', 'exploder', 'boss'];
  var WEAPON_KEYS = ['pistol', 'smg', 'shotgun', 'rifle', 'flamer'];
  var COLORS = ['#e8423c', '#3c8de8', '#3cc45a', '#f0b429', '#a35ee0', '#ef7b2a', '#1fbfbf', '#e85aa8', '#8a8a8a', '#f2f2f2'];

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function Game(canvas, opts) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.opts = opts; // {role:'solo'|'host'|'client', me:{id,name}, level, send(obj), onEnd(result), roster}
    this.role = opts.role;
    this.level = D.LEVELS[opts.level];
    this.levelIndex = opts.level;
    this.plats = D.platforms(this.level.props);
    this.players = {};
    this.zombies = [];
    this.bullets = [];
    this.shots = [];      // my shots since the last network message
    this.hits = [];       // my hits on zombies since the last message (clients)
    this.proj = [];       // spit and rocks
    this.parts = [];      // goo, sparks, smoke
    this.texts = [];      // floating text
    this.events = [];     // host: things to tell everyone this tick
    this.banner = null;
    this.phase = 'intro';
    this.phaseT = 3;
    this.wave = 0;
    this.queue = [];
    this.spawnT = 0;
    this.nextId = 1;
    this.camX = 0;
    this.t = 0;
    this.sendT = 0;
    this.kills = {};
    this.supplyWave = 0;
    this.keys = {};
    this.mouse = { x: 0, y: 0, down: false };
    this.touch = { left: false, right: false, jump: false, fire: false };
    this.ended = false;
    var self = this;
    (opts.roster || [opts.me]).forEach(function (p, i) { self.addPlayer(p.id, p.name, i); });
    this.me = this.players[opts.me.id];
    this.me.weapon = 'pistol';
    this.me.ammo = { pistol: Infinity };
    this.me.clip = D.WEAPONS.pistol.clip;
    this.resize();
    this.bind();
    this.showBanner(this.level.time + ': ' + this.level.name, 'Survive 3 waves, then beat the boss!');
    this.last = performance.now();
    this.raf = requestAnimationFrame(function loop(now) {
      if (self.stopped) return;
      var dt = Math.min(0.05, (now - self.last) / 1000);
      self.last = now;
      self.update(dt);
      self.draw();
      self.raf = requestAnimationFrame(loop);
    });
  }

  Game.prototype.addPlayer = function (id, name, i) {
    if (this.players[id]) return this.players[id];
    var n = Object.keys(this.players).length;
    var p = { id: id, name: name || 'Survivor', col: COLORS[(i === undefined ? n : i) % COLORS.length], x: 1200 + n * 40, y: G, vx: 0, vy: 0, face: 1, aim: 0,
      hp: 100, down: false, revive: 0, weapon: 'pistol', walk: 0, onGround: true, cool: 0, reload: 0, tx: 1200 + n * 40, ty: G, seen: Date.now(), flash: 0 };
    this.players[id] = p;
    return p;
  };
  Game.prototype.removePlayer = function (id) { if (this.players[id] && id !== this.opts.me.id) delete this.players[id]; };
  Game.prototype.alive = function () { var a = []; for (var k in this.players) if (!this.players[k].down) a.push(this.players[k]); return a; };
  Game.prototype.count = function () { return Object.keys(this.players).length; };

  // ---------------------------------------------------------------- input
  Game.prototype.bind = function () {
    var self = this;
    this.onKey = function (e) {
      var down = e.type === 'keydown';
      var k = e.key.toLowerCase();
      if (['a', 'd', 'w', ' ', 'arrowleft', 'arrowright', 'arrowup', 'r', 's'].indexOf(k) >= 0 && !(e.target && /input|textarea/i.test(e.target.tagName))) e.preventDefault();
      self.keys[k] = down;
      if (down && k === 'r') self.startReload();
      if (down && /^[1-5]$/.test(k)) self.switchTo(WEAPON_KEYS[+k - 1]);
      if (down && k === 'q') self.nextWeapon(1);
    };
    this.onMouse = function (e) {
      var r = self.cv.getBoundingClientRect();
      self.mouse.x = (e.clientX - r.left) / r.width * self.vw;
      self.mouse.y = (e.clientY - r.top) / r.height * self.vh;
      self.mouse.real = true;
      if (e.type === 'mousedown' && e.button === 0) self.mouse.down = true;
      if (e.type === 'mouseup') self.mouse.down = false;
    };
    this.onWheel = function (e) { self.nextWeapon(e.deltaY > 0 ? 1 : -1); };
    this.onResize = function () { self.resize(); };
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKey);
    this.cv.addEventListener('mousemove', this.onMouse);
    this.cv.addEventListener('mousedown', this.onMouse);
    window.addEventListener('mouseup', this.onMouse);
    this.cv.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('resize', this.onResize);
  };
  Game.prototype.stop = function () {
    this.stopped = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('keyup', this.onKey);
    window.removeEventListener('mouseup', this.onMouse);
    window.removeEventListener('resize', this.onResize);
  };
  Game.prototype.resize = function () {
    var dpr = Math.min(2, window.devicePixelRatio || 1), w = this.cv.clientWidth || innerWidth, h = this.cv.clientHeight || innerHeight;
    this.vh = 540;
    this.vw = Math.max(720, Math.min(1400, 540 * w / h));
    this.scale = h / 540;
    this.cv.width = Math.round(w * dpr);
    this.cv.height = Math.round(h * dpr);
    this.pxScale = this.cv.width / this.vw;
  };

  Game.prototype.switchTo = function (w) {
    var me = this.me;
    if (!me.ammo[w] || me.weapon === w) return;
    me.weapon = w;
    me.clip = Math.min(D.WEAPONS[w].clip, me.ammo[w]);
    me.reload = 0;
  };
  Game.prototype.nextWeapon = function (dir) {
    var me = this.me, i = WEAPON_KEYS.indexOf(me.weapon);
    for (var n = 1; n <= WEAPON_KEYS.length; n++) {
      var w = WEAPON_KEYS[(i + dir * n + WEAPON_KEYS.length * 2) % WEAPON_KEYS.length];
      if (me.ammo[w]) { this.switchTo(w); return; }
    }
  };
  Game.prototype.startReload = function () {
    var me = this.me, w = D.WEAPONS[me.weapon];
    if (me.reload > 0 || me.clip >= w.clip || me.ammo[me.weapon] <= me.clip) return;
    me.reload = w.reload;
  };

  // ---------------------------------------------------------------- physics
  Game.prototype.move = function (e, dt, canPlat) {
    e.vy += GRAV * dt;
    var oldY = e.y;
    e.x = clamp(e.x + e.vx * dt, -200, LW + 200);
    e.y += e.vy * dt;
    e.onGround = false;
    if (e.y >= G) { e.y = G; e.vy = 0; e.onGround = true; return; }
    if (canPlat && e.vy >= 0 && !e.drop) {
      for (var i = 0; i < this.plats.length; i++) {
        var p = this.plats[i];
        if (e.x > p[0] && e.x < p[0] + p[2] && oldY <= p[1] + 1 && e.y >= p[1]) { e.y = p[1]; e.vy = 0; e.onGround = true; return; }
      }
    }
  };

  // ---------------------------------------------------------------- update
  Game.prototype.update = function (dt) {
    this.t += dt;
    this.updateMe(dt);
    this.updateBullets(dt);
    if (this.role !== 'client') this.hostUpdate(dt);
    else this.clientUpdate(dt);
    this.updateOthers(dt);
    this.updateFx(dt);
    // camera follows you (or a teammate while you're down)
    var f = this.me;
    if (f.down) { var a = this.alive(); if (a.length) f = a[0]; }
    var target = clamp(f.x - this.vw / 2, 0, LW - this.vw);
    this.camX = lerp(this.camX, target, Math.min(1, dt * 6));
    // network
    this.sendT -= dt;
    if (this.sendT <= 0 && this.role !== 'solo') {
      this.sendT = 0.125;
      if (this.role === 'host') this.sendState(); else this.sendMe();
    }
  };

  Game.prototype.updateMe = function (dt) {
    var me = this.me, k = this.keys, w = D.WEAPONS[me.weapon];
    if (me.down || this.phase === 'over' || this.phase === 'clear') { me.vx = 0; this.move(me, dt, true); return; }
    var left = k.a || k.arrowleft || this.touch.left, right = k.d || k.arrowright || this.touch.right;
    me.vx = (right ? RUN : 0) - (left ? RUN : 0);
    me.drop = k.s || k.arrowdown;
    if ((k.w || k[' '] || k.arrowup || this.touch.jump) && me.onGround) { me.vy = -JUMP; me.onGround = false; }
    this.move(me, dt, true);
    if (me.vx) me.walk += dt * 12;
    // aim: mouse on computers, nearest zombie on touch screens
    var ax, ay;
    if (this.mouse.real && !this.touchMode) { ax = this.mouse.x + this.camX; ay = this.mouse.y; }
    else {
      var best = null, bd = 1e9;
      for (var i = 0; i < this.zombies.length; i++) { var z = this.zombies[i], d = Math.abs(z.x - me.x) + Math.abs(z.y - me.y) * 0.5; if (d < bd && z.hp > 0) { bd = d; best = z; } }
      if (best && bd < 700) { ax = best.x; ay = best.y - 40 * this.zsize(best); } else { ax = me.x + me.face * 200; ay = me.y - 45; }
    }
    me.aim = Math.atan2(ay - (me.y - 52), ax - me.x);
    me.face = Math.cos(me.aim) >= 0 ? 1 : -1;
    // shooting
    me.cool -= dt;
    if (me.reload > 0) {
      me.reload -= dt;
      if (me.reload <= 0) { me.reload = 0; me.clip = Math.min(w.clip, me.ammo[me.weapon]); }
    }
    var firing = this.mouse.down || this.touch.fire || k.f;
    if (firing && me.cool <= 0 && me.reload <= 0) {
      if (me.clip <= 0) { this.startReload(); return; }
      me.cool = w.rate;
      me.clip--;
      if (me.ammo[me.weapon] !== Infinity) {
        me.ammo[me.weapon]--;
        if (me.ammo[me.weapon] <= 0) { delete me.ammo[me.weapon]; this.texts.push(this.txt(me.x, me.y - 110, w.name + ' empty!', '#ffb')); this.switchTo('pistol'); me.clip = Math.max(me.clip, 0); return; }
      }
      var gx = me.x + Math.cos(me.aim) * 34, gy = me.y - 52 + Math.sin(me.aim) * 34;
      for (var n = 0; n < w.pellets; n++) {
        var a = me.aim + rnd(-w.spread, w.spread);
        this.bullets.push({ x: gx, y: gy, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, dmg: w.dmg, life: w.range || 0.8, pierce: w.pierce || 1, mine: true, owner: me.id, flame: w.flame, col: w.color, hitSet: {} });
      }
      this.shots.push([Math.round(gx), Math.round(gy), Math.round(me.aim * 100) / 100, WEAPON_KEYS.indexOf(me.weapon)]);
      me.flash = 0.06;
      if (me.clip <= 0) this.startReload();
    }
  };

  Game.prototype.zsize = function (z) { return z.boss ? (this.level.boss.size) : D.ZOMBIES[z.type].size; };
  Game.prototype.zbox = function (z) { var s = this.zsize(z); return { x0: z.x - 17 * s, x1: z.x + 17 * s, y0: z.y - 86 * s, y1: z.y }; };

  Game.prototype.updateBullets = function (dt) {
    for (var i = this.bullets.length - 1; i >= 0; i--) {
      var b = this.bullets[i];
      b.px = b.x; b.py = b.y;
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.flame) { b.vx *= 0.96; b.vy = b.vy * 0.96 - 40 * dt; }
      b.life -= dt;
      var dead = b.life <= 0 || b.y > G + 4 || b.x < -100 || b.x > LW + 100;
      if (!dead && b.mine) {
        for (var j = 0; j < this.zombies.length; j++) {
          var z = this.zombies[j];
          if (z.hp <= 0 || b.hitSet[z.id]) continue;
          var bx = this.zbox(z);
          if (b.x > bx.x0 && b.x < bx.x1 && b.y > bx.y0 && b.y < bx.y1) {
            b.hitSet[z.id] = 1;
            var head = b.y < bx.y0 + (bx.y1 - bx.y0) * 0.22;
            var dmg = Math.round(b.dmg * (head && !b.flame ? 1.6 : 1));
            this.hitZombie(z, dmg, this.me.id, b.vx > 0 ? 1 : -1);
            this.goo(b.x, b.y, b.flame ? 2 : 5, b.flame ? '#ff9a3a' : '#7fd23a');
            if (head && !b.flame) this.texts.push(this.txt(z.x, bx.y0 - 8, 'HEADSHOT', '#ffe14a', 0.6));
            if (--b.pierce <= 0) { dead = true; break; }
          }
        }
      }
      if (!dead && !b.flame) {
        for (var p = 0; p < this.plats.length; p++) {
          var pl = this.plats[p];
          if (pl[3] !== 'ledge' && b.x > pl[0] && b.x < pl[0] + pl[2] && b.y > pl[1] + 6 && b.y < G) { dead = true; this.spark(b.x, b.y); break; }
        }
      }
      if (dead) this.bullets.splice(i, 1);
    }
  };

  // My bullet hit a zombie: the host applies it now, a client tells the host.
  Game.prototype.hitZombie = function (z, dmg, owner, dir) {
    z.flash = 0.08;
    if (this.role === 'client') { this.hits.push([z.id, dmg]); z.hp -= dmg; return; }
    this.damageZombie(z, dmg, owner, dir);
  };

  // ---------------------------------------------------------------- host: zombies, waves, damage
  Game.prototype.hostUpdate = function (dt) {
    var self = this, players = this.alive();
    // waves
    this.phaseT -= dt;
    if (this.phase === 'intro' && this.phaseT <= 0) this.startWave(1);
    else if (this.phase === 'break' && this.phaseT <= 0) this.startWave(this.wave + 1);
    else if ((this.phase === 'wave' || this.phase === 'boss') && !this.queue.length && !this.zombies.some(function (z) { return z.hp > 0; })) {
      if (this.phase === 'boss') this.endLevel(true);
      else {
        this.phase = 'break'; this.phaseT = 6;
        // supplies: heal everyone a bit
        for (var id in this.players) { var p = this.players[id]; if (!p.down) p.hp = Math.min(100, p.hp + 35); }
        this.event(['supply', this.wave]);
        this.event(['banner', 'Wave ' + this.wave + ' cleared!', this.wave < 3 ? 'Supplies dropped. Get ready…' : 'Something big is coming…']);
      }
    }
    // spawning
    this.spawnT -= dt;
    if (this.queue.length && this.spawnT <= 0 && this.zombies.length < 45) {
      var type = this.queue.shift();
      this.spawn(type);
      this.spawnT = this.phase === 'boss' ? 0.2 : Math.max(0.25, 1.3 - this.levelIndex * 0.15 - this.count() * 0.05);
    }
    // zombies
    for (var i = this.zombies.length - 1; i >= 0; i--) {
      var z = this.zombies[i];
      if (z.hp <= 0) { this.zombies.splice(i, 1); continue; }
      this.zombieAI(z, dt, players);
    }
    // spit and rocks
    for (var j = this.proj.length - 1; j >= 0; j--) {
      var pr = this.proj[j];
      pr.vy += (pr.kind === 'rock' ? 900 : 500) * dt;
      pr.x += pr.vx * dt; pr.y += pr.vy * dt;
      var hit = false;
      for (var k = 0; k < players.length; k++) {
        var pl = players[k];
        if (Math.abs(pl.x - pr.x) < 22 && pr.y > pl.y - 90 && pr.y < pl.y) { this.hurt(pl, pr.dmg); hit = true; break; }
      }
      if (hit || pr.y >= G) {
        if (pr.y >= G || hit) this.event(['splat', Math.round(pr.x), Math.round(Math.min(pr.y, G)), pr.kind === 'rock' ? 1 : 0]);
        this.proj.splice(j, 1);
      }
    }
    // revive: stand next to a downed teammate
    for (var id2 in this.players) {
      var d = this.players[id2];
      if (!d.down) continue;
      var helper = players.some(function (p) { return Math.abs(p.x - d.x) < 70 && Math.abs(p.y - d.y) < 60; });
      d.revive = helper ? d.revive + dt : Math.max(0, d.revive - dt * 0.5);
      if (d.revive >= 2.5) { d.down = false; d.hp = 40; d.revive = 0; this.event(['text', Math.round(d.x), Math.round(d.y - 100), d.name + ' is back!']); }
    }
    if (!players.length && this.phase !== 'over' && this.phase !== 'clear') this.endLevel(false);
  };

  Game.prototype.event = function (ev) { this.events.push(ev); this.applyEvent(ev); };

  Game.prototype.startWave = function (n) {
    var L = this.level, mult = 1 + 0.35 * (this.count() - 1), list = [];
    this.wave = n;
    if (n <= 3) {
      L.waves[n - 1].forEach(function (g) { for (var i = 0; i < Math.round(g[1] * mult); i++) list.push(g[0]); });
      for (var i = list.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = list[i]; list[i] = list[j]; list[j] = t; }
      this.phase = 'wave';
      this.event(['banner', 'Wave ' + n, list.length + ' zombies are coming!']);
    } else {
      list = ['boss', 'walker', 'walker', 'runner', 'walker'];
      this.phase = 'boss';
      this.event(['banner', 'BOSS: ' + L.boss.name, 'Everyone shoot the big one!']);
    }
    this.queue = list;
    this.spawnT = 1.5;
  };

  Game.prototype.spawn = function (type) {
    var side = Math.random() < 0.5 ? -1 : 1, isBoss = type === 'boss';
    var info = isBoss ? null : D.ZOMBIES[type];
    var hp = isBoss ? Math.round(this.level.boss.hp * (1 + 0.5 * (this.count() - 1))) : Math.round(info.hp * (1 + this.levelIndex * 0.12));
    // come in just off the edge of the screen, near a random survivor
    var al = this.alive(), near = al.length ? al[Math.floor(Math.random() * al.length)] : this.me, off = this.vw / 2 + 90;
    var sx = clamp(near.x + side * off, -60, LW + 60);
    if (Math.abs(sx - near.x) < 300) sx = clamp(near.x - side * off, -60, LW + 60);
    var z = { id: this.nextId++, type: type, boss: isBoss, x: sx, y: G, vx: 0, vy: 0, hp: hp, max: hp, face: -side, cool: rnd(1, 2.5), walk: rnd(0, 6), speedMul: rnd(0.85, 1.15), flash: 0, state: 0, stateT: 0 };
    this.zombies.push(z);
    return z;
  };

  Game.prototype.zombieAI = function (z, dt, players) {
    var self = this, info = z.boss ? null : D.ZOMBIES[z.type], speed = z.boss ? 55 : info.speed * z.speedMul;
    z.flash = Math.max(0, z.flash - dt);
    // nearest survivor
    var tgt = null, bd = 1e9;
    for (var i = 0; i < players.length; i++) { var d = Math.abs(players[i].x - z.x) + Math.abs(players[i].y - z.y); if (d < bd) { bd = d; tgt = players[i]; } }
    var dx = tgt ? tgt.x - z.x : 0, adx = Math.abs(dx);
    z.cool -= dt;
    var want = tgt ? (dx > 0 ? 1 : -1) : 0;
    if (z.boss) return this.bossAI(z, dt, tgt, dx);
    if (info.spits && tgt && adx < 360 && adx > 90) {
      want = 0;
      if (z.cool <= 0) { z.cool = 2.2; this.throwAt(z, tgt, 'spit', 14); }
    }
    if (info.explodes && tgt && adx < 55 && Math.abs(tgt.y - z.y) < 70) { z.hp = 0; this.explode(z.x, z.y - 40, 110, 40, 90, z); return; }
    z.vx = want * speed;
    if (want) z.face = want;
    // jump up onto platforms after survivors
    if (tgt && z.onGround && tgt.y < z.y - 40 && adx < 140 && Math.random() < dt * 2.5) { z.vy = -JUMP * (info.heavy ? 0.8 : 1); }
    this.move(z, dt, true);
    if (z.vx) z.walk += dt * (6 + speed / 25);
    // touching survivors hurts them
    for (var k = 0; k < players.length; k++) {
      var p = players[k];
      if (Math.abs(p.x - z.x) < 28 * info.size && Math.abs(p.y - z.y) < 60) { this.hurt(p, info.dmg * dt); z.biting = 0.2; }
    }
    z.biting = Math.max(0, (z.biting || 0) - dt);
  };

  Game.prototype.bossAI = function (z, dt, tgt, dx) {
    var B = this.level.boss, move = B.move;
    if (move === 'all') move = ['charge', 'summon', 'throw', 'spit'][Math.floor(this.t / 6) % 4];
    z.stateT -= dt;
    if (z.state === 1) { // winding up a charge
      z.vx = 0;
      if (z.stateT <= 0) { z.state = 2; z.stateT = 0.9; z.vx = z.face * 560; }
    } else if (z.state === 2) { // charging
      z.vx = z.face * 560;
      if (z.stateT <= 0) { z.state = 0; z.cool = 3; }
    } else {
      z.vx = tgt ? (dx > 0 ? 1 : -1) * 55 : 0;
      if (tgt) z.face = dx > 0 ? 1 : -1;
      if (z.cool <= 0 && tgt) {
        if (move === 'charge') { z.state = 1; z.stateT = 0.8; this.event(['text', Math.round(z.x), Math.round(z.y - 220), 'GRAAAH!']); }
        else if (move === 'summon') { z.cool = 5; for (var i = 0; i < 3; i++) { var m = this.spawn(Math.random() < 0.5 ? 'walker' : 'runner'); m.x = z.x + rnd(-80, 80); } this.event(['text', Math.round(z.x), Math.round(z.y - 220), 'Detention!']); }
        else if (move === 'throw') { z.cool = 2.6; this.throwAt(z, tgt, 'rock', 26); }
        else { z.cool = 1.7; for (var s = -1; s <= 1; s++) this.throwAt(z, tgt, 'spit', 12, s * 0.12); }
      }
    }
    this.move(z, dt, false);
    if (z.vx) z.walk += dt * 5;
    var size = B.size, players = this.alive();
    for (var k = 0; k < players.length; k++) {
      var p = players[k];
      if (Math.abs(p.x - z.x) < 30 * size && p.y > z.y - 80 * size) {
        this.hurt(p, (z.state === 2 ? 70 : 30) * dt);
        if (z.state === 2) { p.knock = z.face * 500; }
      }
    }
  };

  Game.prototype.throwAt = function (z, tgt, kind, dmg, spread) {
    var s = this.zsize(z), sx = z.x + z.face * 20 * s, sy = z.y - 70 * s;
    var t = kind === 'rock' ? 1.0 : 0.85, g = kind === 'rock' ? 900 : 500;
    var vx = (tgt.x - sx) / t, vy = ((tgt.y - 50) - sy - 0.5 * g * t * t) / t;
    vx *= 1 + (spread || 0);
    this.proj.push({ x: sx, y: sy, vx: vx, vy: vy, kind: kind, dmg: dmg });
  };

  Game.prototype.explode = function (x, y, r, dmgPlayers, dmgZombies, src) {
    var self = this;
    this.event(['boom', Math.round(x), Math.round(y), r]);
    this.alive().forEach(function (p) { if (Math.hypot(p.x - x, p.y - 45 - y) < r) self.hurt(p, dmgPlayers); });
    this.zombies.forEach(function (z) { if (z !== src && z.hp > 0 && Math.hypot(z.x - x, z.y - 40 - y) < r) self.damageZombie(z, dmgZombies, null, z.x > x ? 1 : -1); });
  };

  Game.prototype.damageZombie = function (z, dmg, owner, dir) {
    if (z.hp <= 0) return;
    z.hp -= dmg;
    z.flash = 0.08;
    if (!z.boss && !D.ZOMBIES[z.type].heavy) z.x += (dir || 0) * 4;
    if (z.hp <= 0) {
      if (owner) this.kills[owner] = (this.kills[owner] || 0) + 1;
      this.event(['die', Math.round(z.x), Math.round(z.y), z.boss ? 1 : 0]);
      if (!z.boss && D.ZOMBIES[z.type].explodes) this.explode(z.x, z.y - 40, 110, 25, 90, z);
    }
  };

  Game.prototype.hurt = function (p, dmg) {
    if (p.down) return;
    p.hp -= dmg;
    p.hurtT = 0.15;
    if (p.hp <= 0) {
      p.hp = 0; p.down = true; p.revive = 0;
      this.event(['text', Math.round(p.x), Math.round(p.y - 100), this.role === 'solo' ? 'You were caught!' : p.name + ' is down! Stand next to them to help.']);
    }
  };

  Game.prototype.endLevel = function (won) {
    if (this.phase === 'over' || this.phase === 'clear') return;
    this.phase = won ? 'clear' : 'over';
    this.queue = [];
    this.event(['end', won ? 1 : 0]);
  };

  // Things that happen: everyone runs these (the host when they happen, clients when the message comes).
  Game.prototype.applyEvent = function (ev) {
    var self = this;
    switch (ev[0]) {
      case 'banner': this.showBanner(ev[1], ev[2]); break;
      case 'text': this.texts.push(this.txt(ev[1], ev[2], ev[3], '#fff', 2)); break;
      case 'boom':
        for (var i = 0; i < 40; i++) this.parts.push({ x: ev[1], y: ev[2], vx: rnd(-1, 1) * ev[3] * 4, vy: rnd(-1, 0.5) * ev[3] * 4, life: rnd(0.4, 0.9), max: 0.9, col: ['#ffdd55', '#ff8a2a', '#ff4a1a', '#555'][i % 4], r: rnd(4, 10), g: 300 });
        this.shake = 0.35;
        break;
      case 'die': this.goo(ev[1], ev[2] - 40, ev[3] ? 60 : 16, '#6fc22a'); if (ev[3]) this.shake = 0.6; break;
      case 'splat': this.goo(ev[1], ev[2], 10, ev[3] ? '#7a6a5a' : '#b8e04a'); break;
      case 'supply':
        if (this.supplyWave >= ev[1]) break;
        this.supplyWave = ev[1];
        var pick = ['smg', 'shotgun', 'rifle', 'flamer'];
        var w = pick[Math.min(pick.length - 1, Math.floor(Math.random() * (2 + this.levelIndex)))], W = D.WEAPONS[w];
        var me = this.me;
        me.ammo[w] = (me.ammo[w] || 0) + W.ammo;
        if (me.weapon === 'pistol') this.switchTo(w);
        this.texts.push(this.txt(me.x, me.y - 120, '+ ' + W.name + ' (' + W.ammo + ')', '#9cf', 2.5));
        break;
      case 'end':
        this.showBanner(ev[1] ? 'LEVEL CLEAR!' : 'GAME OVER', ev[1] ? 'You survived ' + this.level.time.toLowerCase() + '!' : 'The zombies got everyone…', 99);
        setTimeout(function () { if (!self.ended) { self.ended = true; self.opts.onEnd({ won: !!ev[1], kills: self.kills, level: self.levelIndex }); } }, 3200);
        break;
    }
  };

  // ---------------------------------------------------------------- network
  Game.prototype.sendState = function () {
    var z = this.zombies.map(function (z) { return [z.id, TYPES.indexOf(z.type), Math.round(z.x), Math.round(z.y), Math.max(0, Math.round(z.hp)), z.max, z.face, z.state || 0]; });
    var pl = {};
    for (var id in this.players) { var p = this.players[id]; pl[id] = [Math.round(p.hp), p.down ? 1 : 0, Math.round(p.revive * 10) / 10, this.kills[id] || 0, p.knock || 0]; p.knock = 0; }
    var me = this.me;
    this.opts.send({ k: 's', ph: this.phase, wv: this.wave, z: z, pr: this.proj.map(function (p) { return [Math.round(p.x), Math.round(p.y), p.kind === 'rock' ? 1 : 0]; }),
      pl: pl, ev: this.events, me: [Math.round(me.x), Math.round(me.y), Math.round(me.aim * 100) / 100, WEAPON_KEYS.indexOf(me.weapon)], sh: this.shots });
    this.events = [];
    this.shots = [];
  };
  Game.prototype.sendMe = function () {
    var me = this.me;
    this.opts.send({ k: 'p', id: me.id, me: [Math.round(me.x), Math.round(me.y), Math.round(me.aim * 100) / 100, WEAPON_KEYS.indexOf(me.weapon)], sh: this.shots, hit: this.hits });
    this.shots = [];
    this.hits = [];
  };

  // A message from another player.
  Game.prototype.receive = function (m, from) {
    if (m.k === 'p' && this.role === 'host') {
      var p = this.players[m.id];
      if (!p) return;
      this.otherMove(p, m);
      var self = this;
      (m.hit || []).forEach(function (h) {
        var z = self.zombies.find(function (q) { return q.id === h[0]; });
        if (z) self.damageZombie(z, Math.min(200, h[1]), m.id, z.x > p.x ? 1 : -1);
      });
    } else if (m.k === 's' && this.role === 'client') {
      this.applyState(m);
    }
  };

  Game.prototype.otherMove = function (p, m) {
    if (!m.me) return;
    p.tx = m.me[0]; p.ty = m.me[1]; p.aim = m.me[2]; p.weapon = WEAPON_KEYS[m.me[3]] || 'pistol'; p.seen = Date.now();
    p.face = Math.cos(p.aim) >= 0 ? 1 : -1;
    var self = this;
    (m.sh || []).forEach(function (s) {
      var w = D.WEAPONS[WEAPON_KEYS[s[3]]] || D.WEAPONS.pistol;
      for (var n = 0; n < w.pellets; n++) {
        var a = s[2] + rnd(-w.spread, w.spread);
        self.bullets.push({ x: s[0], y: s[1], vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, life: w.range || 0.8, pierce: 1, mine: false, flame: w.flame, col: w.color, hitSet: {} });
      }
      p.flash = 0.06;
    });
  };

  Game.prototype.applyState = function (m) {
    var self = this, byId = {};
    this.zombies.forEach(function (z) { byId[z.id] = z; });
    var list = [];
    m.z.forEach(function (a) {
      var z = byId[a[0]];
      if (!z) z = { id: a[0], x: a[2], y: a[3], walk: Math.random() * 6, flash: 0 };
      z.type = TYPES[a[1]]; z.boss = z.type === 'boss';
      z.fx = z.x; z.fy = z.y; z.tx = a[2]; z.ty = a[3]; z.lt = 0;
      z.hp = a[4]; z.max = a[5]; z.face = a[6]; z.state = a[7];
      list.push(z);
    });
    this.zombies = list;
    this.proj = m.pr.map(function (p) { return { x: p[0], y: p[1], kind: p[2] ? 'rock' : 'spit' }; });
    this.phase = m.ph; this.wave = m.wv;
    for (var gone in this.players) if (!(gone in m.pl) && this.players[gone] !== this.me) delete this.players[gone];
    for (var id in m.pl) {
      var v = m.pl[id], p = this.players[id];
      if (!p) continue;
      if (p === this.me && v[0] < p.hp - 0.5) p.hurtT = 0.15;
      p.hp = v[0]; p.down = !!v[1]; p.revive = v[2]; this.kills[id] = v[3];
      if (p === this.me && v[4]) { p.vx = v[4]; p.knockT = 0.25; }
    }
    var host = this.players[this.opts.hostId];
    if (host && m.me) this.otherMove(host, { me: m.me, sh: m.sh });
    (m.ev || []).forEach(function (ev) { self.applyEvent(ev); });
  };

  Game.prototype.clientUpdate = function (dt) {
    // smooth zombie movement between messages
    this.zombies.forEach(function (z) {
      if (z.tx === undefined) return;
      z.lt = Math.min(1, (z.lt || 0) + dt / 0.125);
      var nx = lerp(z.fx, z.tx, z.lt);
      if (Math.abs(nx - z.x) > 0.5) z.walk += dt * 8;
      z.x = nx; z.y = lerp(z.fy, z.ty, z.lt);
      z.flash = Math.max(0, z.flash - dt);
    });
  };

  Game.prototype.updateOthers = function (dt) {
    for (var id in this.players) {
      var p = this.players[id];
      if (p === this.me) { if (p.knock && this.role !== 'client') { p.x += p.knock * dt; p.knock *= 0.9; } p.hurtT = Math.max(0, (p.hurtT || 0) - dt); p.flash = Math.max(0, p.flash - dt); continue; }
      var ox = p.x;
      p.x = lerp(p.x, p.tx, Math.min(1, dt * 10));
      p.y = lerp(p.y, p.ty, Math.min(1, dt * 10));
      if (Math.abs(p.x - ox) > 0.3) p.walk += dt * 12;
      p.flash = Math.max(0, p.flash - dt);
      p.hurtT = Math.max(0, (p.hurtT || 0) - dt);
    }
  };

  // ---------------------------------------------------------------- effects
  Game.prototype.goo = function (x, y, n, col) {
    for (var i = 0; i < n; i++) this.parts.push({ x: x, y: y, vx: rnd(-220, 220), vy: rnd(-320, 40), life: rnd(0.4, 0.9), max: 0.9, col: col, r: rnd(2, 5), g: 900, stick: true });
  };
  Game.prototype.spark = function (x, y) { for (var i = 0; i < 4; i++) this.parts.push({ x: x, y: y, vx: rnd(-150, 150), vy: rnd(-150, 50), life: 0.2, max: 0.2, col: '#ffe9a0', r: 2, g: 0 }); };
  Game.prototype.txt = function (x, y, s, col, life) { return { x: x, y: y, s: s, col: col || '#fff', life: life || 1.2, max: life || 1.2 }; };
  Game.prototype.showBanner = function (a, b, life) { this.banner = { a: a, b: b || '', life: life || 3, max: life || 3 }; };
  Game.prototype.updateFx = function (dt) {
    for (var i = this.parts.length - 1; i >= 0; i--) {
      var p = this.parts[i];
      p.life -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.y > G && p.stick) { p.y = G; p.vx = 0; p.vy = 0; p.g = 0; }
      if (p.life <= 0) this.parts.splice(i, 1);
    }
    for (var j = this.texts.length - 1; j >= 0; j--) { var t = this.texts[j]; t.life -= dt; t.y -= 30 * dt; if (t.life <= 0) this.texts.splice(j, 1); }
    if (this.banner) { this.banner.life -= dt; if (this.banner.life <= 0) this.banner = null; }
    this.shake = Math.max(0, (this.shake || 0) - dt);
    if (this.role === 'client' && this.me.knockT > 0) { this.me.knockT -= dt; this.me.x += this.me.vx * dt; }
  };

  // ---------------------------------------------------------------- drawing (2009 Flash style)
  Game.prototype.draw = function () {
    var c = this.ctx, L = this.level, s = this.pxScale, cam = this.camX;
    c.setTransform(s, 0, 0, s, 0, 0);
    var shx = this.shake ? rnd(-6, 6) * this.shake : 0, shy = this.shake ? rnd(-6, 6) * this.shake : 0;
    // sky
    var g = c.createLinearGradient(0, 0, 0, 540);
    g.addColorStop(0, L.sky[0]); g.addColorStop(1, L.sky[1]);
    c.fillStyle = g; c.fillRect(0, 0, this.vw, 540);
    // moon
    c.fillStyle = 'rgba(255,248,220,.92)'; c.beginPath(); c.arc(this.vw * 0.78 - cam * 0.03, 90, 38, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,248,220,.12)'; c.beginPath(); c.arc(this.vw * 0.78 - cam * 0.03, 90, 70, 0, 7); c.fill();
    this.drawSkyline(c, cam * 0.2, L.far, 0.2, 180);
    this.drawSkyline(c, cam * 0.5, L.near, 0.5, 120);
    c.save();
    c.translate(-cam + shx, shy);
    // ground
    c.fillStyle = L.ground; c.fillRect(-300, G, LW + 600, 90);
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(-300, G, LW + 600, 6);
    c.strokeStyle = 'rgba(255,255,255,.07)'; c.lineWidth = 3;
    for (var gx = Math.floor(cam / 120) * 120; gx < cam + this.vw + 120; gx += 120) { c.beginPath(); c.moveTo(gx, G + 30); c.lineTo(gx + 50, G + 30); c.stroke(); }
    // platforms
    for (var i = 0; i < this.plats.length; i++) this.drawProp(c, this.plats[i]);
    // goo on the ground and particles
    for (var k = 0; k < this.parts.length; k++) {
      var p = this.parts[k];
      c.globalAlpha = Math.max(0, Math.min(1, p.life / p.max * 1.5));
      c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill();
    }
    c.globalAlpha = 1;
    // zombies
    var self = this;
    this.zombies.forEach(function (z) { if (z.x > cam - 150 && z.x < cam + self.vw + 150) self.drawZombie(c, z); });
    // spit and rocks
    this.proj.forEach(function (pr) {
      c.fillStyle = pr.kind === 'rock' ? '#7a6a5a' : '#b8e04a'; c.strokeStyle = '#111'; c.lineWidth = 3;
      c.beginPath(); c.arc(pr.x, pr.y, pr.kind === 'rock' ? 14 : 7, 0, 7); c.fill(); c.stroke();
    });
    // survivors
    for (var id in this.players) if (this.players[id] !== this.me) this.drawSurvivor(c, this.players[id]);
    this.drawSurvivor(c, this.me);
    // bullets
    c.lineCap = 'round';
    this.bullets.forEach(function (b) {
      if (b.flame) {
        c.fillStyle = 'rgba(255,' + Math.round(120 + 100 * b.life / 0.38) + ',40,' + Math.min(1, b.life * 3) + ')';
        c.beginPath(); c.arc(b.x, b.y, 8 + (0.38 - b.life) * 40, 0, 7); c.fill();
      } else {
        c.strokeStyle = b.col; c.lineWidth = 3;
        c.beginPath(); c.moveTo(b.x - b.vx * 0.018, b.y - b.vy * 0.018); c.lineTo(b.x, b.y); c.stroke();
      }
    });
    // floating text
    c.textAlign = 'center';
    this.texts.forEach(function (t) {
      c.globalAlpha = Math.min(1, t.life / t.max * 2);
      self.outlined(c, t.s, t.x, t.y, 20, t.col);
    });
    c.globalAlpha = 1;
    c.restore();
    // a little fog
    var fog = c.createLinearGradient(0, 380, 0, 540);
    fog.addColorStop(0, 'rgba(160,170,190,0)'); fog.addColorStop(1, 'rgba(160,170,190,.12)');
    c.fillStyle = fog; c.fillRect(0, 380, this.vw, 160);
    // red edge when hurt
    if (this.me.hurtT > 0 || this.me.down) {
      var v = c.createRadialGradient(this.vw / 2, 270, 200, this.vw / 2, 270, this.vw * 0.7);
      v.addColorStop(0, 'rgba(160,0,0,0)'); v.addColorStop(1, 'rgba(160,0,0,' + (this.me.down ? 0.45 : 0.3) + ')');
      c.fillStyle = v; c.fillRect(0, 0, this.vw, 540);
    }
    this.drawHud(c);
  };

  Game.prototype.drawSkyline = function (c, off, col, k, h) {
    c.fillStyle = col;
    var props = this.level.props, w = 90, start = Math.floor(off / w) - 1;
    for (var i = start; i < start + this.vw / w + 3; i++) {
      var x = i * w - off, seed = Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1;
      if (props === 'forest') {
        var th = h * (0.7 + seed * 0.8);
        c.beginPath(); c.moveTo(x, G); c.lineTo(x + w / 2, G - th); c.lineTo(x + w, G); c.fill();
        c.fillRect(x + w / 2 - 5, G - 20, 10, 20);
      } else {
        var bh = h * (0.5 + seed * 1.2);
        c.fillRect(x, G - bh, w - 6, bh);
        if (k > 0.3 && seed > 0.35) { // lit windows
          c.fillStyle = 'rgba(255,220,120,.25)';
          for (var wy = G - bh + 14; wy < G - 20; wy += 26) for (var wx = x + 10; wx < x + w - 20; wx += 22) if ((wx * 7 + wy * 3) % 5 < 1.6) c.fillRect(wx, wy, 9, 12);
          c.fillStyle = col;
        }
      }
    }
  };

  Game.prototype.drawProp = function (c, p) {
    var x = p[0], y = p[1], w = p[2], h = G - y, k = p[3];
    c.lineWidth = 4; c.strokeStyle = '#111'; c.lineJoin = 'round';
    var fill = { car: '#b23a3a', bus: '#e0a82a', dumpster: '#2f6a3a', desk: '#8a5a32', locker: '#5a7a9a', log: '#6a4a2a', rock: '#6a6a72', stump: '#7a5a32',
      counter: '#a8a8b0', fountain: '#7a9ab8', kiosk: '#c24a6a', crate: '#9a7a42', tank: '#4a5a32', sandbag: '#a8946a', ledge: '#555a66' }[k] || '#777';
    c.fillStyle = fill;
    if (k === 'ledge') { c.fillRect(x, y, w, 16); c.strokeRect(x, y, w, 16); c.beginPath(); c.moveTo(x + 10, y + 16); c.lineTo(x + 10, G); c.moveTo(x + w - 10, y + 16); c.lineTo(x + w - 10, G); c.stroke(); return; }
    if (k === 'car' || k === 'bus' || k === 'tank') {
      var body = k === 'car' ? h * 0.55 : h * 0.75;
      c.beginPath(); c.rect(x, G - body - 14, w, body); c.fill(); c.stroke();
      if (k === 'car') { c.beginPath(); c.moveTo(x + w * 0.2, G - body - 14); c.lineTo(x + w * 0.3, y); c.lineTo(x + w * 0.75, y); c.lineTo(x + w * 0.85, G - body - 14); c.closePath(); c.fill(); c.stroke(); }
      else if (k === 'bus') { c.fillRect(x, y, w, h - body - 14); c.strokeRect(x, y, w, h - body - 14); c.fillStyle = '#9fd3ef'; for (var bx = x + 14; bx < x + w - 30; bx += 42) { c.fillRect(bx, G - body - 4, 30, 22); c.strokeRect(bx, G - body - 4, 30, 22); } }
      else { c.fillRect(x + w * 0.25, y, w * 0.5, h - body - 14); c.strokeRect(x + w * 0.25, y, w * 0.5, h - body - 14); c.beginPath(); c.moveTo(x + w * 0.75, y + 14); c.lineTo(x + w + 50, y + 4); c.stroke(); }
      c.fillStyle = '#222';
      [x + w * 0.2, x + w * 0.8].forEach(function (wx) { c.beginPath(); c.arc(wx, G - 14, 15, 0, 7); c.fill(); c.stroke(); });
      return;
    }
    if (k === 'log' || k === 'rock' || k === 'fountain') {
      c.beginPath();
      if (k === 'log') { c.rect(x, y, w, h); } else { c.moveTo(x, G); c.quadraticCurveTo(x + 6, y, x + w / 2, y); c.quadraticCurveTo(x + w - 6, y, x + w, G); }
      c.fill(); c.stroke();
      if (k === 'fountain') { c.strokeStyle = '#bfe6ff'; c.lineWidth = 3; c.beginPath(); c.moveTo(x + w / 2, y); c.quadraticCurveTo(x + w / 2 + 20, y - 40, x + w / 2 + 40, y); c.moveTo(x + w / 2, y); c.quadraticCurveTo(x + w / 2 - 20, y - 40, x + w / 2 - 40, y); c.stroke(); }
      return;
    }
    c.beginPath(); c.rect(x, y, w, h); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2;
    if (k === 'locker') for (var lx = x + w / 3; lx < x + w; lx += w / 3) { c.beginPath(); c.moveTo(lx, y + 6); c.lineTo(lx, G - 4); c.stroke(); }
    if (k === 'crate' || k === 'dumpster') { c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, G); c.moveTo(x + w, y); c.lineTo(x, G); c.stroke(); }
  };

  // A survivor: thick-lined stickman with a coloured bandana and shirt, holding the gun.
  Game.prototype.drawSurvivor = function (c, p) {
    var x = p.x, y = p.y, f = p.face, sw = Math.sin(p.walk || 0) * (p.down ? 0 : 1);
    c.save();
    c.lineCap = 'round'; c.lineJoin = 'round';
    if (p.down) {
      c.translate(x, y); c.rotate(-f * Math.PI / 2.2); c.translate(-x, -y + 10);
    }
    var ink = '#111';
    // legs
    c.strokeStyle = ink; c.lineWidth = 7;
    c.beginPath(); c.moveTo(x, y - 36); c.lineTo(x + sw * 12, y - 16); c.lineTo(x + sw * 14, y); c.moveTo(x, y - 36); c.lineTo(x - sw * 12, y - 16); c.lineTo(x - sw * 14, y); c.stroke();
    // body with shirt
    c.strokeStyle = ink; c.lineWidth = 15; c.beginPath(); c.moveTo(x, y - 38); c.lineTo(x, y - 68); c.stroke();
    c.strokeStyle = p.col; c.lineWidth = 9; c.beginPath(); c.moveTo(x, y - 40); c.lineTo(x, y - 66); c.stroke();
    // arm + gun along the aim
    var a = p.aim, gx = x + Math.cos(a) * 30, gy = y - 58 + Math.sin(a) * 30;
    c.strokeStyle = ink; c.lineWidth = 6; c.beginPath(); c.moveTo(x, y - 62); c.lineTo(gx, gy); c.stroke();
    var gl = { pistol: 12, smg: 18, shotgun: 26, rifle: 30, flamer: 24 }[p.weapon] || 12;
    c.strokeStyle = p.weapon === 'flamer' ? '#c4462a' : '#333'; c.lineWidth = p.weapon === 'shotgun' || p.weapon === 'flamer' ? 7 : 5;
    c.beginPath(); c.moveTo(gx - Math.cos(a) * 4, gy - Math.sin(a) * 4); c.lineTo(gx + Math.cos(a) * gl, gy + Math.sin(a) * gl); c.stroke();
    if (p.flash > 0) { c.fillStyle = '#ffe680'; c.beginPath(); c.arc(gx + Math.cos(a) * (gl + 6), gy + Math.sin(a) * (gl + 6), 8, 0, 7); c.fill(); }
    // head with bandana
    c.fillStyle = '#fff'; c.strokeStyle = ink; c.lineWidth = 4;
    c.beginPath(); c.arc(x, y - 82, 13, 0, 7); c.fill(); c.stroke();
    c.strokeStyle = p.col; c.lineWidth = 5; c.beginPath(); c.arc(x, y - 82, 11, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
    c.beginPath(); c.moveTo(x - f * 11, y - 88); c.lineTo(x - f * 22, y - 84 + Math.sin(this.t * 10) * 2); c.stroke();
    c.fillStyle = ink; c.beginPath(); c.arc(x + f * 5, y - 82, 2.2, 0, 7); c.fill();
    c.restore();
    // name and help ring
    c.textAlign = 'center';
    if (p !== this.me || this.role !== 'solo') this.outlined(c, p.name, x, y - 108, 13, p === this.me ? '#ffe14a' : '#fff');
    if (p.down && this.role !== 'solo') {
      c.strokeStyle = '#6cf'; c.lineWidth = 5; c.beginPath(); c.arc(x, y - 30, 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, p.revive / 2.5)); c.stroke();
      this.outlined(c, 'HELP!', x, y - 64, 14, '#6cf');
    }
  };

  Game.prototype.drawZombie = function (c, z) {
    var info = z.boss ? this.level.boss : D.ZOMBIES[z.type], s = this.zsize(z), x = z.x, y = z.y, f = z.face || 1;
    var sw = Math.sin(z.walk || 0), ink = '#111', lurch = Math.sin((z.walk || 0) * 0.5) * 0.08;
    c.save();
    c.translate(x, y); c.scale(s, s); c.translate(-x, -y);
    c.lineCap = 'round'; c.lineJoin = 'round';
    // legs
    c.strokeStyle = ink; c.lineWidth = 7;
    c.beginPath(); c.moveTo(x, y - 36); c.lineTo(x + sw * 10, y - 16); c.lineTo(x + sw * 12, y); c.moveTo(x, y - 36); c.lineTo(x - sw * 10, y - 18); c.lineTo(x - sw * 8, y); c.stroke();
    // body leaning forward
    var hx = x + f * 10, hy = y - 80;
    c.strokeStyle = ink; c.lineWidth = 17; c.beginPath(); c.moveTo(x, y - 36); c.lineTo(x + f * 6, y - 66); c.stroke();
    c.strokeStyle = info.shirt; c.lineWidth = 11; c.beginPath(); c.moveTo(x, y - 38); c.lineTo(x + f * 6, y - 64); c.stroke();
    if (!z.boss && D.ZOMBIES[z.type].explodes) { c.fillStyle = '#d9c24a'; c.strokeStyle = ink; c.lineWidth = 4; c.beginPath(); c.arc(x + f * 6, y - 50, 18, 0, 7); c.fill(); c.stroke(); }
    // arms reaching out
    var reach = z.state === 1 ? -0.6 : Math.sin(this.t * 3 + z.id) * 0.15 + lurch;
    c.strokeStyle = ink; c.lineWidth = 6;
    c.beginPath(); c.moveTo(x + f * 6, y - 62); c.lineTo(x + f * 34, y - 64 + reach * 30); c.moveTo(x + f * 6, y - 60); c.lineTo(x + f * 30, y - 56 - reach * 20); c.stroke();
    c.strokeStyle = info.skin; c.lineWidth = 3;
    c.beginPath(); c.moveTo(x + f * 28, y - 63 + reach * 26); c.lineTo(x + f * 34, y - 64 + reach * 30); c.stroke();
    // head
    c.fillStyle = z.flash > 0 ? '#fff' : info.skin; c.strokeStyle = ink; c.lineWidth = 4;
    c.beginPath(); c.arc(hx, hy, 14, 0, 7); c.fill(); c.stroke();
    c.fillStyle = '#ff3b2a'; c.beginPath(); c.arc(hx + f * 5, hy - 2, 2.6, 0, 7); c.fill();
    c.strokeStyle = ink; c.lineWidth = 2.5; c.beginPath(); c.moveTo(hx + f * 2, hy + 6); c.lineTo(hx + f * 10, hy + 5); c.stroke();
    if (!z.boss && D.ZOMBIES[z.type].spits) { c.fillStyle = '#b8e04a'; c.beginPath(); c.arc(hx + f * 11, hy + 8, 3, 0, 7); c.fill(); }
    if (z.boss) { c.fillStyle = '#ffd34a'; c.beginPath(); c.moveTo(hx - 10, hy - 12); c.lineTo(hx - 6, hy - 24); c.lineTo(hx, hy - 14); c.lineTo(hx + 6, hy - 24); c.lineTo(hx + 10, hy - 12); c.fill(); c.stroke(); }
    c.restore();
    // health bar for hurt zombies (the boss has its own bar)
    if (!z.boss && z.hp < z.max && z.hp > 0) {
      var bw = 34 * s;
      c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(x - bw / 2, y - 100 * s, bw, 5);
      c.fillStyle = '#7fd23a'; c.fillRect(x - bw / 2, y - 100 * s, bw * z.hp / z.max, 5);
    }
  };

  Game.prototype.outlined = function (c, s, x, y, size, col) {
    c.font = '400 ' + size + 'px "Lilita One", "Arial Black", sans-serif';
    c.lineWidth = Math.max(3, size / 4); c.strokeStyle = '#111'; c.lineJoin = 'round';
    c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y);
  };

  Game.prototype.drawHud = function (c) {
    var me = this.me, w = D.WEAPONS[me.weapon], vw = this.vw;
    c.textAlign = 'left';
    // health
    c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(14, 14, 214, 26);
    c.fillStyle = me.hp > 50 ? '#5ad848' : me.hp > 25 ? '#f0b429' : '#e8423c'; c.fillRect(17, 17, 208 * me.hp / 100, 20);
    this.outlined(c, '♥ ' + Math.ceil(me.hp), 22, 34, 16, '#fff');
    // weapon and ammo
    var ammo = me.ammo[me.weapon] === Infinity ? '∞' : (me.ammo[me.weapon] || 0);
    this.outlined(c, w.name + '  ' + (me.reload > 0 ? 'reloading…' : me.clip + ' / ' + ammo), 16, 64, 18, '#ffe14a');
    var owned = WEAPON_KEYS.filter(function (k) { return me.ammo[k]; }).map(function (k) { return (WEAPON_KEYS.indexOf(k) + 1) + ' ' + D.WEAPONS[k].name; });
    if (owned.length > 1) this.outlined(c, owned.join('  ·  '), 16, 86, 12, '#ddd');
    // wave
    c.textAlign = 'center';
    var left = this.zombies.filter(function (z) { return z.hp > 0; }).length + (this.queue ? this.queue.length : 0);
    var label = this.phase === 'boss' ? 'BOSS' : (this.phase === 'intro' || this.phase === 'clear' || this.phase === 'over') ? this.level.name : 'Wave ' + Math.max(1, this.wave) + ' / 3';
    this.outlined(c, label, vw / 2, 34, 24, '#fff');
    if (this.phase === 'wave' || this.phase === 'boss') this.outlined(c, left + ' zombies left', vw / 2, 56, 14, '#cfe');
    if (this.phase === 'break') this.outlined(c, 'Next wave in ' + Math.ceil(Math.max(0, this.phaseT)) + '…', vw / 2, 56, 14, '#cfe');
    // team list
    c.textAlign = 'right';
    var ids = Object.keys(this.players), yy = 30;
    if (ids.length > 1) {
      var self = this;
      ids.forEach(function (id) {
        var p = self.players[id];
        self.outlined(c, p.name + '  ' + (p.down ? 'DOWN' : Math.ceil(p.hp) + '♥') + '  ' + (self.kills[id] || 0) + '☠', vw - 14, yy, 13, p.down ? '#f88' : p.col);
        yy += 18;
      });
    } else this.outlined(c, (this.kills[me.id] || 0) + ' ☠', vw - 14, 34, 20, '#fff');
    // arrows for zombies coming from off the screen
    var cam = this.camX, offL = 0, offR = 0;
    this.zombies.forEach(function (z) { if (z.hp > 0) { if (z.x < cam - 10) offL++; else if (z.x > cam + vw + 10) offR++; } });
    c.textAlign = 'center';
    if (offL) this.outlined(c, '◀ ' + offL, 40, 300, 22, '#8be04a');
    if (offR) this.outlined(c, offR + ' ▶', vw - 40, 300, 22, '#8be04a');
    // boss bar
    var boss = this.zombies.find(function (z) { return z.boss && z.hp > 0; });
    if (boss) {
      var bw = Math.min(560, vw - 80);
      c.fillStyle = 'rgba(0,0,0,.65)'; c.fillRect(vw / 2 - bw / 2 - 3, 500, bw + 6, 22);
      c.fillStyle = '#c2302a'; c.fillRect(vw / 2 - bw / 2, 503, bw * boss.hp / boss.max, 16);
      c.textAlign = 'center'; this.outlined(c, this.level.boss.name, vw / 2, 494, 18, '#ffd34a');
    }
    // big banner
    if (this.banner) {
      var b = this.banner, al = Math.min(1, b.life * 2, (b.max - b.life) * 4 + 0.2);
      c.globalAlpha = Math.max(0, al); c.textAlign = 'center';
      this.outlined(c, b.a, vw / 2, 210, 54, '#ffe14a');
      if (b.b) this.outlined(c, b.b, vw / 2, 250, 22, '#fff');
      c.globalAlpha = 1;
    }
    if (me.down && this.phase !== 'over' && this.role !== 'solo') { c.textAlign = 'center'; this.outlined(c, 'You are down! A teammate can stand next to you to help you up.', vw / 2, 300, 18, '#f88'); }
  };

  window.ZSGame = Game;
})();
