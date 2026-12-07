/* Helvetic Script 3D: boxes, balls, 3D stickmen, a camera, light, fog and simple physics, drawn with WebGL.
   Works in two places:
     - the Helvetic Script playground (helvetic.html), like stage2d.js: new Run32Stage3D(canvas), stage.api(), stage.start(rt)
     - BluePixel .sl2 games: the same names (Box, Ball, camera, world …) are added to every sprite's Helvetic Script,
       and the 3D view is drawn on top of the BluePixel stage the first time a game uses it.
   Units are metres-ish: x goes right, y goes up, z comes towards you. Angles are in degrees.
   yaw 0 faces into the screen (-z); turn(90) turns right. */
(function (root) {
  'use strict';
  var W = 480, H = 360; // screen coordinates for Text and mouse, like the 2D stage (-240..240, -180..180)
  var D2R = Math.PI / 180;

  // ---------------------------------------------------------------- tiny matrix maths (column-major, like WebGL)
  function ident() { return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
  function mul(a, b) {
    var o = new Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  }
  function persp(fovDeg, aspect, near, far) {
    var f = 1 / Math.tan(fovDeg * D2R / 2), nf = 1 / (near - far);
    return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0];
  }
  function lookAt(ex, ey, ez, tx, ty, tz) {
    var zx = ex - tx, zy = ey - ty, zz = ez - tz, l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
    var xx = zz, xy = 0, xz = -zx; l = Math.hypot(xx, xy, xz);
    if (l < 1e-6) { xx = 1; xz = 0; l = 1; }
    xx /= l; xz /= l;
    var yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return [xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
      -(xx * ex + xy * ey + xz * ez), -(yx * ex + yy * ey + yz * ez), -(zx * ex + zy * ey + zz * ez), 1];
  }
  // translate, then yaw (around y), pitch (around x), roll (around z), then scale
  function trs(x, y, z, yaw, pitch, roll, sx, sy, sz) {
    var cy = Math.cos(-yaw * D2R), syw = Math.sin(-yaw * D2R), cp = Math.cos(pitch * D2R), sp = Math.sin(pitch * D2R), cr = Math.cos(roll * D2R), sr = Math.sin(roll * D2R);
    // R = Ry * Rx * Rz
    var r00 = cy * cr + syw * sp * sr, r01 = -cy * sr + syw * sp * cr, r02 = syw * cp;
    var r10 = cp * sr, r11 = cp * cr, r12 = -sp;
    var r20 = -syw * cr + cy * sp * sr, r21 = syw * sr + cy * sp * cr, r22 = cy * cp;
    return [r00 * sx, r10 * sx, r20 * sx, 0, r01 * sy, r11 * sy, r21 * sy, 0, r02 * sz, r12 * sz, r22 * sz, 0, x, y, z, 1];
  }

  // ---------------------------------------------------------------- shapes (unit size, centred)
  function boxMesh() {
    var p = [], n = [];
    var F = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]];
    F.forEach(function (f) {
      var u = f[1] ? [1, 0, 0] : [0, 1, 0], v = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]];
      var c = function (a, b) { return [f[0] * 0.5 + (u[0] * a + v[0] * b) * 0.5, f[1] * 0.5 + (u[1] * a + v[1] * b) * 0.5, f[2] * 0.5 + (u[2] * a + v[2] * b) * 0.5]; };
      [c(-1, -1), c(1, -1), c(1, 1), c(-1, -1), c(1, 1), c(-1, 1)].forEach(function (q) { p.push(q[0], q[1], q[2]); n.push(f[0], f[1], f[2]); });
    });
    return { p: p, n: n };
  }
  function sphereMesh(seg, rings) {
    var p = [], n = [];
    function pt(i, j) { var th = j / rings * Math.PI, ph = i / seg * Math.PI * 2; return [Math.sin(th) * Math.cos(ph) * 0.5, Math.cos(th) * 0.5, Math.sin(th) * Math.sin(ph) * 0.5]; }
    for (var j = 0; j < rings; j++) for (var i = 0; i < seg; i++) {
      var a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), d = pt(i, j + 1);
      [a, c, b, a, d, c].forEach(function (q) { p.push(q[0], q[1], q[2]); n.push(q[0] * 2, q[1] * 2, q[2] * 2); });
    }
    return { p: p, n: n };
  }
  function cylMesh(seg, topR) { // bottom radius 0.5, top radius topR*0.5, height 1
    var p = [], n = [], r1 = 0.5, r2 = 0.5 * topR;
    var slope = (r1 - r2); // for normals
    for (var i = 0; i < seg; i++) {
      var a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      var c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      var b0 = [c0 * r1, -0.5, s0 * r1], b1 = [c1 * r1, -0.5, s1 * r1], t0 = [c0 * r2, 0.5, s0 * r2], t1 = [c1 * r2, 0.5, s1 * r2];
      var nl = Math.hypot(1, slope);
      var n0 = [c0 / nl, slope / nl, s0 / nl], n1 = [c1 / nl, slope / nl, s1 / nl];
      [[b0, n0], [t1, n1], [b1, n1], [b0, n0], [t0, n0], [t1, n1]].forEach(function (q) { p.push.apply(p, q[0]); n.push.apply(n, q[1]); });
      // caps
      [[0, -0.5, 0], b1, b0].forEach(function (q) { p.push.apply(p, q); n.push(0, -1, 0); });
      if (r2 > 0) [[0, 0.5, 0], t0, t1].forEach(function (q) { p.push.apply(p, q); n.push(0, 1, 0); });
    }
    return { p: p, n: n };
  }
  function planeMesh() {
    var p = [-0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, 0.5, -0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 0, -0.5], n = [];
    for (var i = 0; i < 6; i++) n.push(0, 1, 0);
    return { p: p, n: n };
  }

  // ---------------------------------------------------------------- colours
  var NAMED = { red: '#e53935', blue: '#1e88e5', green: '#43a047', yellow: '#fdd835', orange: '#fb8c00', purple: '#8e24aa', pink: '#ec407a',
    white: '#ffffff', black: '#222222', grey: '#9e9e9e', gray: '#9e9e9e', brown: '#8d6e63', sky: '#9fd3ff', grass: '#5fae4a', sand: '#e9d39a', water: '#2f7fd6', gold: '#ffcf3f', stone: '#8a8f98' };
  function rgb(c) {
    c = NAMED[String(c).toLowerCase()] || String(c || '#888');
    if (c[0] === '#' && c.length === 4) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
    var v = parseInt(c.slice(1, 7), 16);
    if (isNaN(v)) return [0.55, 0.55, 0.55];
    return [(v >> 16 & 255) / 255, (v >> 8 & 255) / 255, (v & 255) / 255];
  }

  // ---------------------------------------------------------------- WebGL renderer
  var VS = 'attribute vec3 p; attribute vec3 n; uniform mat4 m; uniform mat4 vp; varying vec3 vn; varying vec3 wp;' +
    'void main(){ vec4 w = m * vec4(p,1.0); wp = w.xyz; vn = mat3(m) * n; gl_Position = vp * w; }';
  var FS = 'precision mediump float; varying vec3 vn; varying vec3 wp; uniform vec3 col; uniform vec3 light; uniform vec3 sky; uniform vec3 eye;' +
    'uniform float fogNear; uniform float fogFar; uniform float alpha; uniform float shine; uniform float classic; uniform float studs; uniform float skyDome;' +
    'void main(){' +
    ' if (skyDome > 0.5) {' +
    '  vec3 dir = normalize(wp - eye); float h = clamp(dir.y, 0.0, 1.0);' +
    '  vec3 c = mix(vec3(0.80, 0.90, 1.0), vec3(0.33, 0.58, 0.93), pow(h, 0.6));' +
    '  float cl = sin(dir.x * 9.0 + dir.z * 3.0) * sin(dir.z * 7.0 - dir.x * 2.0) * sin(h * 14.0);' +
    '  c = mix(c, vec3(1.0), smoothstep(0.25, 0.6, cl) * smoothstep(0.02, 0.18, h) * 0.85);' +
    '  gl_FragColor = vec4(c, 1.0); return; }' +
    ' vec3 N = normalize(vn); vec3 L = normalize(light); float d = max(dot(N, L), 0.0);' +
    ' vec3 base = col;' +
    ' if (studs > 0.5 && abs(N.y) > 0.9) {' +
    '  vec2 g = fract(wp.xz * 2.0) - 0.5; float r = length(g); float k = 1.0;' +
    '  if (N.y > 0.0) { k = r < 0.24 ? 1.10 : (r < 0.30 ? 0.80 : 1.0); }' +
    '  else { k = r < 0.26 ? 0.78 : 1.0; }' +
    '  float near = 1.0 - smoothstep(10.0, 26.0, distance(wp, eye));' +
    '  base *= mix(1.0, k, near); } ' +
    ' vec3 c;' +
    ' if (classic > 0.5) {' +
    '  c = base * (0.58 + 0.52 * d);' +
    '  vec3 V = normalize(eye - wp); vec3 Hh = normalize(L + V); c += (0.10 + shine) * pow(max(dot(N, Hh), 0.0), 18.0);' +
    ' } else {' +
    '  float hemi = 0.5 + 0.5 * N.y; c = base * (0.35 + 0.25 * hemi + 0.62 * d);' +
    '  vec3 V = normalize(eye - wp); vec3 Hh = normalize(L + V); c += shine * pow(max(dot(N, Hh), 0.0), 32.0);' +
    ' }' +
    ' float f = clamp((distance(wp, eye) - fogNear) / max(fogFar - fogNear, 0.001), 0.0, 1.0);' +
    ' gl_FragColor = vec4(mix(c, sky, f), alpha); }';

  function Renderer(canvas) {
    var gl = canvas.getContext('webgl', { antialias: true, alpha: false, preserveDrawingBuffer: true }) || canvas.getContext('experimental-webgl');
    if (!gl) throw new Error('3D needs WebGL, and this browser has it switched off.');
    this.gl = gl; this.cv = canvas;
    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
    var pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    gl.useProgram(pr);
    this.loc = {};
    var self = this;
    ['m', 'vp', 'col', 'light', 'sky', 'eye', 'fogNear', 'fogFar', 'alpha', 'shine', 'classic', 'studs', 'skyDome'].forEach(function (k) { self.loc[k] = gl.getUniformLocation(pr, k); });
    this.aP = gl.getAttribLocation(pr, 'p'); this.aN = gl.getAttribLocation(pr, 'n');
    this.meshes = {};
    var add = function (name, m) {
      var bp = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bp); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.p), gl.STATIC_DRAW);
      var bn = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bn); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.n), gl.STATIC_DRAW);
      self.meshes[name] = { p: bp, n: bn, count: m.p.length / 3 };
    };
    add('box', boxMesh()); add('ball', sphereMesh(24, 16)); add('cylinder', cylMesh(24, 1)); add('cone', cylMesh(24, 0)); add('plane', planeMesh());
    add('disc', cylMesh(20, 1));
    gl.enable(gl.DEPTH_TEST);
    gl.enableVertexAttribArray(this.aP); gl.enableVertexAttribArray(this.aN);
  }
  Renderer.prototype.begin = function (world, cam, w, h) {
    var gl = this.gl, s = rgb(world.sky);
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
    gl.viewport(0, 0, w, h);
    gl.clearColor(s[0], s[1], s[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    var view = lookAt(cam.x, cam.y, cam.z, cam.tx, cam.ty, cam.tz);
    this.vp = mul(persp(cam.fov, w / h, 0.1, 2000), view);
    this.aspect = w / h;
    gl.uniformMatrix4fv(this.loc.vp, false, this.vp);
    gl.uniform3fv(this.loc.light, [world.light.x, world.light.y, world.light.z]);
    gl.uniform3fv(this.loc.sky, s);
    gl.uniform3fv(this.loc.eye, [cam.x, cam.y, cam.z]);
    var fog = Math.max(5, +world.fog || 0);
    gl.uniform1f(this.loc.fogNear, world.fog ? fog * 0.35 : 1e5); gl.uniform1f(this.loc.fogFar, world.fog ? fog : 2e5);
    var classic = world.style !== 'modern';
    gl.uniform1f(this.loc.classic, classic ? 1 : 0);
    gl.uniform1f(this.loc.studs, 0);
    // the classic sky: a big blue dome with soft clouds, drawn behind everything (only when the sky is left as it is)
    if (classic && world.skyDome) {
      gl.depthMask(false); gl.disable(gl.CULL_FACE);
      gl.uniform1f(this.loc.skyDome, 1);
      this.draw('ball', trs(cam.x, cam.y, cam.z, 0, 0, 0, 900, 900, 900), '#ffffff');
      gl.uniform1f(this.loc.skyDome, 0);
      gl.depthMask(true);
    }
  };
  Renderer.prototype.draw = function (mesh, m, color, alpha, shine, studs) {
    var gl = this.gl, me = this.meshes[mesh];
    gl.bindBuffer(gl.ARRAY_BUFFER, me.p); gl.vertexAttribPointer(this.aP, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, me.n); gl.vertexAttribPointer(this.aN, 3, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(this.loc.m, false, m);
    gl.uniform3fv(this.loc.col, rgb(color));
    gl.uniform1f(this.loc.alpha, alpha == null ? 1 : alpha);
    gl.uniform1f(this.loc.shine, shine || 0);
    gl.uniform1f(this.loc.studs, studs ? 1 : 0);
    if (alpha != null && alpha < 1) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
    gl.drawArrays(gl.TRIANGLES, 0, me.count);
    if (alpha != null && alpha < 1) { gl.disable(gl.BLEND); gl.depthMask(true); }
  };
  // screen position (stage coordinates) of a 3D point, or null when behind the camera
  Renderer.prototype.project = function (x, y, z) {
    var m = this.vp; if (!m) return null;
    var cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13], cw = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (cw <= 0.01) return null;
    // stage coordinates are 480 wide; a square stage is 480 tall too, so the height follows the screen's shape
    return { x: cx / cw * W / 2, y: cy / cw * (W / (this.aspect || W / H)) / 2, depth: cw };
  };

  // ---------------------------------------------------------------- 3D things
  var nextId = 1;
  function Thing(world, shape, o) {
    o = o || {};
    this.__world = world; this.id = nextId++;
    this.shape = shape;
    this.x = +o.x || 0; this.y = o.y == null ? (shape === 'plane' ? 0 : 0.5) : +o.y; this.z = +o.z || 0;
    this.yaw = +o.yaw || 0; this.pitch = +o.pitch || 0; this.roll = +o.roll || 0;
    this.w = o.w != null ? +o.w : o.size != null ? +o.size : 1;
    this.h = o.h != null ? +o.h : o.size != null ? +o.size : 1;
    this.d = o.d != null ? +o.d : o.size != null ? +o.size : 1;
    this.color = o.color || '#4f93e6';
    this.visible = true; this.opacity = o.opacity == null ? 1 : +o.opacity; this.shine = o.shine == null ? 0.18 : +o.shine;
    this.vx = 0; this.vy = 0; this.vz = 0; this.gravity = +o.gravity || 0; this.onGround = false;
    this.solid = o.solid == null ? shape === 'box' || shape === 'cylinder' : !!o.solid;
    this.shadow = o.shadow == null ? shape !== 'plane' : !!o.shadow;
    this.name = o.name || ''; this.data = {};
    this.studs = o.studs == null ? (shape === 'box' || shape === 'plane') : !!o.studs;
    this.walk = 0; this.removed = false;
    world.things.push(this);
  }
  var T = Thing.prototype;
  T.forward = function () { return { x: Math.sin(this.yaw * D2R), z: -Math.cos(this.yaw * D2R) }; };
  T.move = function (steps) { var f = this.forward(); this.x += f.x * steps; this.z += f.z * steps; this.walk += Math.abs(steps); };
  T.strafe = function (steps) { var f = this.forward(); this.x += -f.z * steps; this.z += f.x * steps; this.walk += Math.abs(steps); };
  T.turn = function (deg) { this.yaw = (this.yaw + deg) % 360; };
  T.point = function (deg) { this.yaw = deg; };
  T.lookAt = function (o, y, z) { var t = pos3(o, y, z); this.yaw = Math.atan2(t.x - this.x, -(t.z - this.z)) / D2R; };
  T.goto = function (x, y, z) { var t = pos3(x, y, z); this.x = t.x; this.y = t.y; this.z = t.z; };
  T.glide = function (x, y, z, secs) {
    var self = this, t = pos3(x, y, z), sx = this.x, sy = this.y, sz = this.z, t0 = performance.now(), ms = (secs == null ? 1 : secs) * 1000;
    if (typeof x === 'object' && typeof y === 'number' && z == null) ms = y * 1000;
    return new Promise(function (ok) {
      (function step() {
        var k = Math.min(1, (performance.now() - t0) / ms);
        self.x = sx + (t.x - sx) * k; self.y = sy + (t.y - sy) * k; self.z = sz + (t.z - sz) * k;
        if (k < 1 && !self.removed) requestAnimationFrame(step); else ok();
      })();
    });
  };
  T.jump = function (power) { if (this.onGround || !this.gravity) { this.vy = power == null ? 0.25 : power; this.onGround = false; if (!this.gravity) this.gravity = 0.012; } };
  T.half = function () {
    if (this.shape === 'stickman') return { x: 0.3 * this.w, y: 0.9 * this.h, z: 0.3 * this.d };
    if (this.shape === 'ball') return { x: this.w / 2, y: this.h / 2, z: this.d / 2 };
    return { x: this.w / 2, y: this.h / 2, z: this.d / 2 };
  };
  T.bottom = function () { return this.shape === 'stickman' ? this.y : this.y - this.half().y; };
  T.touching = function (o) {
    if (o === 'ground') return this.onGround;
    if (!o || o === this || !o.half || !o.visible || !this.visible) return false;
    var a = this.box(), b = o.box();
    return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0 && a.z0 < b.z1 && a.z1 > b.z0;
  };
  T.box = function () {
    var h = this.half(), cy = this.shape === 'stickman' ? this.y + h.y : this.y;
    // turned boxes use the larger side so they still collide sensibly
    var hx = h.x, hz = h.z;
    if (this.yaw % 180) { var m = Math.max(hx, hz); var c = Math.abs(Math.cos(this.yaw * D2R)), s = Math.abs(Math.sin(this.yaw * D2R)); hx = h.x * c + h.z * s; hz = h.x * s + h.z * c; if (!isFinite(hx)) hx = hz = m; }
    return { x0: this.x - hx, x1: this.x + hx, y0: cy - h.y, y1: cy + h.y, z0: this.z - hz, z1: this.z + hz };
  };
  T.distanceTo = function (o, y, z) { var t = pos3(o, y, z); return Math.hypot(t.x - this.x, t.y - this.y, t.z - this.z); };
  T.hide = function () { this.visible = false; };
  T.show = function () { this.visible = true; };
  T.remove = function () { this.removed = true; var l = this.__world.things, i = l.indexOf(this); if (i >= 0) l.splice(i, 1); };
  T.clone = function () {
    var c = new Thing(this.__world, this.shape, {});
    for (var k in this) if (Object.prototype.hasOwnProperty.call(this, k) && k !== 'id' && k !== '__world' && k !== 'data') c[k] = this[k];
    c.data = JSON.parse(JSON.stringify(this.data || {}));
    return c;
  };
  T.spin = function (deg) { this.yaw = (this.yaw + (deg == null ? 2 : deg)) % 360; };
  T.push = function (x, y, z) { this.vx += +x || 0; this.vy += +y || 0; this.vz += +z || 0; };
  T.say = function (text, secs) {
    var self = this; this.bubble = text == null ? null : String(text);
    if (secs) return new Promise(function (ok) { setTimeout(function () { if (self.bubble === String(text)) self.bubble = null; ok(); }, secs * 1000); });
  };
  Object.defineProperty(T, 'size', { get: function () { return this.w; }, set: function (v) { var k = (+v || 1) / (this.w || 1); this.w *= k; this.h *= k; this.d *= k; } });
  function pos3(x, y, z) {
    if (x && typeof x === 'object') return { x: +x.x || 0, y: +x.y || 0, z: +x.z || 0 };
    return { x: +x || 0, y: +y || 0, z: +z || 0 };
  }

  // ---------------------------------------------------------------- the world
  function World() {
    this.things = [];
    this.texts = [];
    this.style = 'classic'; this.skyDome = true;
    this.sky = '#9fd3ff';
    this.fog = 0;
    this.light = { x: 0.5, y: 1, z: 0.4 };
    this.floor = 0;
    this.cam = { x: 0, y: 4, z: 10, tx: 0, ty: 0.5, tz: 0, fov: 60, follow: null, dist: 7, height: 3, smooth: 0.15 };
  }
  World.prototype.reset = function () {
    this.things = []; this.texts = []; this.style = 'classic'; this.skyDome = true; this.sky = '#9fd3ff'; this.fog = 0; this.light = { x: 0.5, y: 1, z: 0.4 }; this.floor = 0;
    this.cam = { x: 0, y: 4, z: 10, tx: 0, ty: 0.5, tz: 0, fov: 60, follow: null, dist: 7, height: 3, smooth: 0.15 };
  };
  World.prototype.physics = function (dt) {
    var k = Math.min(3, dt * 60), floor = this.floor, things = this.things;
    // lowest first, so a stack settles from the bottom up
    var order = things.filter(function (t) { return t.gravity || t.vx || t.vy || t.vz; }).sort(function (a, b) { return a.bottom() - b.bottom(); });
    for (var i = 0; i < order.length; i++) {
      var s = order[i];
      s.vy -= s.gravity * k;
      var oldBottom = s.bottom();
      s.x += s.vx * k; s.y += s.vy * k; s.z += s.vz * k;
      s.onGround = false;
      if (s.gravity) {
        // land on solid boxes
        var bot = s.bottom();
        for (var j = 0; j < things.length; j++) {
          var o = things[j];
          if (o === s || !o.solid || !o.visible || o.removed) continue;
          var b = o.box(), a = s.box();
          if (!(a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0)) continue;
          if (s.vy <= 0 && oldBottom >= b.y1 - 0.25 && bot <= b.y1) {
            // land on top
            s.y += b.y1 - bot; s.vy = 0; s.onGround = true; bot = s.bottom();
          } else if (a.y0 < b.y1 - 0.05 && a.y1 > b.y0 + 0.05) {
            // walked into its side: push back out the shortest way
            var px1 = b.x1 - a.x0, px2 = a.x1 - b.x0, pz1 = b.z1 - a.z0, pz2 = a.z1 - b.z0;
            var m = Math.min(px1, px2, pz1, pz2);
            if (m === px1) { s.x += px1; s.vx = Math.max(0, s.vx); } else if (m === px2) { s.x -= px2; s.vx = Math.min(0, s.vx); }
            else if (m === pz1) { s.z += pz1; s.vz = Math.max(0, s.vz); } else { s.z -= pz2; s.vz = Math.min(0, s.vz); }
          }
        }
        if (bot <= floor) { s.y += floor - bot; s.vy = 0; s.onGround = true; }
        if (s.onGround) { s.vx *= Math.pow(0.85, k); s.vz *= Math.pow(0.85, k); if (Math.abs(s.vx) < 1e-3) s.vx = 0; if (Math.abs(s.vz) < 1e-3) s.vz = 0; }
      }
    }
    // camera following
    var c = this.cam, f = c.follow;
    if (f && !f.removed) {
      var fw = f.forward(), want = { x: f.x - fw.x * c.dist, y: f.y + c.height, z: f.z - fw.z * c.dist }, sm = Math.min(1, c.smooth * k);
      c.x += (want.x - c.x) * sm; c.y += (want.y - c.y) * sm; c.z += (want.z - c.z) * sm;
      c.tx = f.x; c.ty = f.y + (f.shape === 'stickman' ? 1.2 * f.h : 0.5); c.tz = f.z;
    }
  };
  World.prototype.render = function (r, w, h) {
    r.begin(this, this.cam, w, h);
    var floor = this.floor, things = this.things, i, s;
    var solidOnes = [], seeThrough = [];
    for (i = 0; i < things.length; i++) { s = things[i]; if (s.visible) (s.opacity < 1 ? seeThrough : solidOnes).push(s); }
    solidOnes.forEach(function (s) { drawThing(r, s); });
    // soft round shadows on the floor (the classic look has none)
    for (i = 0; this.style === 'modern' && i < things.length; i++) {
      s = things[i];
      if (!s.visible || !s.shadow) continue;
      var bot = s.bottom(), up = bot - floor;
      if (up < -0.01 || up > 12) continue;
      var hs = s.half(), rad = Math.max(hs.x, hs.z) * 2.2 * (1 - Math.min(0.6, up / 20));
      r.draw('disc', trs(s.x, floor + 0.01, s.z, 0, 0, 0, rad, 0.001, rad), '#000000', 0.22 * (1 - up / 12), 0);
    }
    seeThrough.forEach(function (s) { drawThing(r, s); });
  };
  function drawThing(r, s) {
    if (s.shape === 'stickman') return drawStickman(r, s);
    var mesh = s.shape === 'ground' ? 'plane' : s.shape;
    r.draw(mesh, trs(s.x, s.y, s.z, s.yaw, s.pitch, s.roll, s.w, mesh === 'plane' ? 1 : s.h, s.d), s.color, s.opacity, s.shine,
      s.studs && s.__world.style !== 'modern' && (mesh === 'box' || mesh === 'plane'));
  }
  // a 3D stickman: ball head, stick body, arms and legs that swing when it walks
  function drawStickman(r, s) {
    var k = s.h, sw = Math.sin(s.walk * 2.2) * 35 * Math.min(1, s.__speed || 0), base = trs(s.x, s.y, s.z, s.yaw, s.pitch, s.roll, 1, 1, 1);
    var c = s.color, t = 0.09 * k, part = function (m) { r.draw('cylinder', mul(base, m), c, s.opacity, 0.1); };
    var limb = function (px, py, pz, angX, angZ, len) { // a stick hanging from a joint
      return mul(trs(px, py, pz, 0, angX, angZ, 1, 1, 1), trs(0, -len / 2, 0, 0, 0, 0, t, len, t));
    };
    r.draw('ball', mul(base, trs(0, 1.62 * k, 0, 0, 0, 0, 0.42 * k, 0.42 * k, 0.42 * k)), c, s.opacity, 0.25);
    part(trs(0, 1.08 * k, 0, 0, 0, 0, t, 0.72 * k, t));                       // body
    part(limb(0, 1.36 * k, 0, sw, 28, 0.55 * k)); part(limb(0, 1.36 * k, 0, -sw, -28, 0.55 * k)); // arms
    part(limb(0.05 * k, 0.74 * k, 0, -sw, 8, 0.74 * k)); part(limb(-0.05 * k, 0.74 * k, 0, sw, -8, 0.74 * k)); // legs
  }

  // ---------------------------------------------------------------- the names Helvetic Script code can use
  function makeApi(world, hooks) {
    hooks = hooks || {};
    var touch = hooks.touch || function () {};
    function maker(shape, defaults) {
      return function (x, y, z, a, b) {
        touch();
        var o;
        if (x && typeof x === 'object') o = Object.assign({}, defaults, x);
        else {
          o = Object.assign({}, defaults, { x: x, y: y, z: z });
          if (typeof a === 'string') o.color = a; else if (typeof a === 'number') { o.size = a; if (typeof b === 'string') o.color = b; }
          if (o.y == null) delete o.y;
        }
        if (o.radius != null) o.size = o.radius * 2;
        var t = new Thing(world, shape, o);
        // when making a thing, y is how high its bottom is above the ground (0 = sitting on the ground)
        if (shape === 'stickman') { t.y = world.floor + (+o.y || 0); t.gravity = o.gravity == null ? 0.012 : +o.gravity; }
        else t.y = world.floor + (+o.y || 0) + t.h / 2;
        return t;
      };
    }
    var api = {
      Box: maker('box', { color: '#4f93e6' }),
      Ball: maker('ball', { color: '#e53935' }),
      Cylinder: maker('cylinder', { color: '#8d6e63' }),
      Cone: maker('cone', { color: '#43a047' }),
      Stickman3D: maker('stickman', { color: '#222222', w: 1, h: 1, d: 1 }),
      Ground: function (size, color) {
        touch();
        if (size && typeof size === 'object') { color = size.color; size = size.size; }
        var g = new Thing(world, 'plane', { size: size || 60, color: color || '#5fae4a', y: world.floor, solid: false, shadow: false, shine: 0 });
        g.w = g.d = +size || 60; g.h = 1;
        world.things.splice(world.things.indexOf(g), 1); world.things.unshift(g); // drawn first
        return g;
      },
      Tree: function (x, z, height) {
        touch();
        var hgt = height || 3;
        var trunk = new Thing(world, 'cylinder', { x: x, z: z, w: 0.35, d: 0.35, h: hgt * 0.45, color: '#7a5233', y: world.floor + hgt * 0.225 });
        var top = new Thing(world, 'cone', { x: x, z: z, w: hgt * 0.6, d: hgt * 0.6, h: hgt * 0.7, color: '#2e8b3a', y: world.floor + hgt * 0.45 + hgt * 0.35, solid: false, shadow: false });
        trunk.data.top = top;
        return trunk;
      },
      camera: {
        get x() { return world.cam.x; }, set x(v) { touch(); world.cam.x = +v; },
        get y() { return world.cam.y; }, set y(v) { touch(); world.cam.y = +v; },
        get z() { return world.cam.z; }, set z(v) { touch(); world.cam.z = +v; },
        get fov() { return world.cam.fov; }, set fov(v) { world.cam.fov = Math.max(10, Math.min(120, +v || 60)); },
        goto: function (x, y, z) { touch(); var t = pos3(x, y, z); world.cam.x = t.x; world.cam.y = t.y; world.cam.z = t.z; world.cam.follow = null; },
        lookAt: function (x, y, z) { touch(); var t = pos3(x, y, z); world.cam.tx = t.x; world.cam.ty = t.y; world.cam.tz = t.z; },
        follow: function (thing, dist, height) { touch(); world.cam.follow = thing || null; if (dist != null) world.cam.dist = +dist; if (height != null) world.cam.height = +height; },
        stopFollowing: function () { world.cam.follow = null; }
      },
      // the thing under a point on the screen (like the mouse), or null
      thingAt: function (x, y) { if (x && typeof x === 'object') { y = x.y; x = x.x; } return hooks.pick ? hooks.pick(+x || 0, +y || 0) : null; },
      // the spot on the ground under a screen point (like the mouse): {x, y, z}, or null
      groundAt: function (x, y) { if (x && typeof x === 'object') { y = x.y; x = x.x; } return hooks.ground ? hooks.ground(+x || 0, +y || 0) : null; },
      // where a 3D point (or a thing) shows on the screen: {x, y}, or null when it's behind the camera
      toScreen: function (x, y, z) { var t = pos3(x, y, z); return hooks.project ? hooks.project(t.x, t.y, t.z) : null; },
      world: {
        get sky() { return world.sky; }, set sky(v) { touch(); world.sky = v; world.skyDome = false; },
        // "classic" (bright 2006-style light, studs, cloudy sky) or "modern" (softer light, shadows)
        get style() { return world.style; }, set style(v) { touch(); world.style = String(v).toLowerCase() === 'modern' ? 'modern' : 'classic'; },
        get fog() { return world.fog; }, set fog(v) { touch(); world.fog = +v || 0; },
        get floor() { return world.floor; }, set floor(v) { world.floor = +v || 0; },
        get things() { return world.things.slice(); },
        light: function (x, y, z) { touch(); world.light = { x: +x || 0, y: y == null ? 1 : +y, z: +z || 0 }; },
        clear: function () { world.things = []; world.texts = []; }
      }
    };
    return api;
  }
  // types so the Helvetic Script checker knows these names
  var GLOBALS3D = {
    Box: { fn: 'rest', ret: 'any' }, Ball: { fn: 'rest', ret: 'any' }, Cylinder: { fn: 'rest', ret: 'any' }, Cone: { fn: 'rest', ret: 'any' },
    Stickman3D: { fn: 'rest', ret: 'any' }, Ground: { fn: 'rest', ret: 'any' }, Tree: { fn: 'rest', ret: 'any' }, thingAt: { fn: 'rest', ret: 'any' },
    groundAt: { fn: 'rest', ret: 'any' }, toScreen: { fn: 'rest', ret: 'any' },
    camera: 'any', world: 'any'
  };

  // ---------------------------------------------------------------- the playground stage (like Stage2D)
  function Stage3D(canvas, hooks) {
    this.cv = canvas;
    this.hooks = hooks || {};
    this.world = new World();
    this.r = new Renderer(canvas);
    this.keys = {};
    this.mouse = { x: 0, y: 0, down: false };
    this.running = false;
    // a see-through 2D layer on top for Text and speech bubbles
    var hud = this.hud = document.createElement('canvas');
    hud.width = canvas.width; hud.height = canvas.height;
    hud.style.cssText = 'position:absolute;pointer-events:none;left:0;top:0;';
    if (canvas.parentNode) {
      if (getComputedStyle(canvas.parentNode).position === 'static') canvas.parentNode.style.position = 'relative';
      canvas.parentNode.insertBefore(hud, canvas.nextSibling);
    }
    this.place();
    var self = this;
    this.onResize = function () { self.place(); };
    window.addEventListener('resize', this.onResize);
    this.bindInput();
  }
  Stage3D.prototype.place = function () {
    var c = this.cv, h = this.hud;
    h.style.left = c.offsetLeft + 'px'; h.style.top = c.offsetTop + 'px';
    h.style.width = c.offsetWidth + 'px'; h.style.height = c.offsetHeight + 'px';
    h.style.display = c.style.display === 'none' ? 'none' : '';
  };
  Stage3D.prototype.bindInput = function () {
    var self = this;
    function keyName(e) { var k = e.key; if (k === ' ') return 'space'; if (k.indexOf('Arrow') === 0) return k.slice(5).toLowerCase(); return k.toLowerCase(); }
    this.onKey = function (e) {
      if (!self.running || (e.target && /input|textarea|select/i.test(e.target.tagName)) || (e.target && e.target.closest && e.target.closest('.cm-editor'))) return;
      var k = keyName(e), down = e.type === 'keydown';
      if (['space', 'up', 'down', 'left', 'right'].indexOf(k) >= 0) e.preventDefault();
      if (down && !self.keys[k] && self.rt) self.rt.fire('key', function (a) { return !a.length || a[0] === k || a[0] === 'any'; }, [k]);
      if (!down && self.rt) self.rt.fire('keyup', function (a) { return !a.length || a[0] === k || a[0] === 'any'; }, [k]);
      self.keys[k] = down;
    };
    function pos(e) { var r = self.cv.getBoundingClientRect(), p = e.touches ? e.touches[0] || e.changedTouches[0] : e; return { x: (p.clientX - r.left) / r.width * W - W / 2, y: H / 2 - (p.clientY - r.top) / r.height * H }; }
    this.onMove = function (e) { var p = pos(e); self.mouse.x = Math.round(p.x); self.mouse.y = Math.round(p.y); };
    this.onDown = function (e) {
      self.onMove(e); self.mouse.down = true;
      if (!self.rt) return;
      self.rt.fire('click', null, [self.mouse.x, self.mouse.y]);
      var hit = self.pick(self.mouse.x, self.mouse.y);
      if (hit) self.rt.fire('clicked', function (a, owner) { return owner === hit || a[0] === hit; }, [hit]);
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
  // the nearest thing under a screen point (checks each thing's middle and size on screen)
  Stage3D.prototype.pick = function (mx, my) { return pickIn(this.world, this.r, mx, my); };
  // where a point on the screen (stage coordinates) lands on the ground, or null (looking at the sky)
  function groundIn(world, r, sx, sy) {
    var c = world.cam, aspect = (r && r.aspect) || W / H;
    var fx = c.tx - c.x, fy = c.ty - c.y, fz = c.tz - c.z, l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l;
    var rx = -fz, rz = fx, rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;           // right = forward x up
    var ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;                           // up = right x forward
    var t = Math.tan(c.fov * D2R / 2), nx = sx / (W / 2), ny = sy / (W / aspect / 2);
    var dx = fx + rx * nx * t * aspect + ux * ny * t, dy = fy + uy * ny * t, dz = fz + rz * nx * t * aspect + uz * ny * t;
    if (dy >= -1e-6) return null;
    var k = (world.floor - c.y) / dy;
    return { x: c.x + dx * k, y: world.floor, z: c.z + dz * k };
  }
  function pickIn(world, r, mx, my) {
    var best = null, bestD = Infinity;
    world.things.forEach(function (t) {
      if (!t.visible || t.shape === 'plane') return;
      var h = t.half(), cy = t.shape === 'stickman' ? t.y + h.y : t.y;
      var p = r.project(t.x, cy, t.z); if (!p) return;
      var e = r.project(t.x + Math.max(h.x, h.y, h.z), cy, t.z); var rad = e ? Math.max(8, Math.hypot(e.x - p.x, e.y - p.y)) : 8;
      if (Math.hypot(mx - p.x, my - p.y) <= rad && p.depth < bestD) { best = t; bestD = p.depth; }
    });
    return best;
  }
  Stage3D.prototype.reset = function () { this.world.reset(); this.keys = {}; };
  Stage3D.prototype.api = function () {
    var stage = this, world = this.world;
    var api = makeApi(world, { pick: function (x, y) { return pickIn(world, stage.r, x, y); },
      ground: function (x, y) { return groundIn(world, stage.r, x, y); }, project: function (x, y, z) { return stage.r ? stage.r.project(x, y, z) : null; } });
    api.Text = function (text, x, y, size) {
      var t = { text: text, x: x || 0, y: y || 0, size: size || 22, color: '#ffffff', visible: true, remove: function () { var i = world.texts.indexOf(t); if (i >= 0) world.texts.splice(i, 1); } };
      world.texts.push(t); return t;
    };
    api.Bar = function (x, y, w, h, color) { return makeBar(world, x, y, w, h, color); };
    api.key = function (name) { return !!stage.keys[String(name).toLowerCase()]; };
    api.mouse = stage.mouse;
    api.beep = function (freq, secs) {
      try {
        var ac = stage.audio || (stage.audio = new (window.AudioContext || window.webkitAudioContext)());
        var o = ac.createOscillator(), g = ac.createGain();
        o.frequency.value = freq || 440; o.type = 'square'; g.gain.value = 0.06;
        o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + (secs || 0.15));
      } catch (e) { /* no sound */ }
    };
    api.sound = function (url) { try { var a = new Audio(url); a.play().catch(function () {}); return a; } catch (e) { return null; } };
    api.send = function (name, data) { if (stage.rt) return stage.rt.fire('message', function (a) { return a[0] === name; }, [data === undefined ? null : data]); };
    api.timer = function () { return (performance.now() - stage.startT) / 1000; };
    return api;
  };
  Stage3D.globals = Object.assign({
    Text: { fn: 'rest', ret: 'any' }, key: { fn: ['str'], ret: 'bool' }, mouse: 'any', beep: { fn: 'rest', ret: 'void' },
    sound: { fn: ['str'], ret: 'any' }, send: { fn: 'rest', ret: 'void' }, timer: { fn: [], ret: 'float' }
  }, GLOBALS3D);
  Stage3D.prototype.start = function (rt) {
    var self = this;
    this.rt = rt; this.running = true; this.startT = performance.now();
    var last = performance.now(), busy = new Set();
    rt.fire('start');
    (function loop(now) {
      if (!self.running) return;
      var dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      trackSpeed(self.world, dt);
      self.world.physics(dt);
      (rt.handlers.frame || []).forEach(function (h) {
        if (busy.has(h)) return;
        busy.add(h);
        rt.call(h.fn, [dt]).then(function () { busy.delete(h); });
      });
      self.draw();
      self.raf = requestAnimationFrame(loop);
    })(last);
  };
  function trackSpeed(world, dt) {
    world.things.forEach(function (t) {
      if (t.shape !== 'stickman') return;
      var moved = t.walk - (t.__lastWalk || 0); t.__lastWalk = t.walk;
      t.__speed = (t.__speed || 0) * 0.8 + (moved > 0.001 ? 1 : 0) * 0.2;
    });
  }
  Stage3D.prototype.stop = function () {
    this.running = false;
    cancelAnimationFrame(this.raf);
    if (this.rt) { this.rt.fire('stop'); this.rt.stop(); }
  };
  Stage3D.prototype.destroy = function () {
    this.stop();
    window.removeEventListener('keydown', this.onKey); window.removeEventListener('keyup', this.onKey);
    window.removeEventListener('mouseup', this.onUp); window.removeEventListener('resize', this.onResize);
    if (this.hud.parentNode) this.hud.parentNode.removeChild(this.hud);
  };
  Stage3D.prototype.draw = function () {
    this.place();
    this.world.render(this.r, this.cv.width, this.cv.height);
    drawHud(this.hud, this.world, this.r);
  };
  // a bar or box drawn on top of the 3D view: Bar(x, y, width, height, color). bar.value (0..1) is how full it is.
  function makeBar(world, x, y, w, h, color) {
    var b = { kind: 'bar', x: +x || 0, y: +y || 0, w: +w || 60, h: +h || 6, color: color || '#3cb22c', back: 'rgba(0,0,0,.55)', border: 'rgba(0,0,0,.8)', value: 1, visible: true,
      text: '', remove: function () { var i = world.texts.indexOf(b); if (i >= 0) world.texts.splice(i, 1); } };
    world.texts.push(b); return b;
  }
  function drawHud(hud, world, r) {
    var c = hud.getContext('2d'), w = hud.width, h = hud.height, sc = w / W;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h);
    c.setTransform(sc, 0, 0, sc, w / 2, h / 2);
    world.texts.forEach(function (t) {
      if (!t.visible) return;
      if (t.kind === 'bar') {
        var bx = t.x - t.w / 2, by = -t.y - t.h / 2, v = Math.max(0, Math.min(1, +t.value || 0));
        if (t.back) { c.fillStyle = t.back; c.fillRect(bx, by, t.w, t.h); }
        if (v > 0) { c.fillStyle = t.color; c.fillRect(bx, by, t.w * v, t.h); }
        if (t.border) { c.lineWidth = 1; c.strokeStyle = t.border; c.strokeRect(bx, by, t.w, t.h); }
        return;
      }
      c.font = (t.bold === false ? '' : 'bold ') + t.size + 'px system-ui, sans-serif'; c.textAlign = t.align || 'center'; c.textBaseline = 'middle';
      c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = 'rgba(0,0,0,.55)'; c.strokeText(show(t.text), t.x, -t.y);
      c.fillStyle = t.color; c.fillText(show(t.text), t.x, -t.y);
    });
    world.things.forEach(function (t) {
      if (!t.visible || t.bubble == null) return;
      var top = t.shape === 'stickman' ? t.y + 2.1 * t.h : t.y + t.half().y + 0.3;
      var p = r.project(t.x, top, t.z); if (!p) return;
      var text = show(t.bubble);
      c.font = 'bold 13px system-ui, sans-serif'; var tw = c.measureText(text).width + 16;
      c.fillStyle = '#fff'; c.strokeStyle = '#333'; c.lineWidth = 1.5;
      c.beginPath(); c.roundRect ? c.roundRect(p.x - tw / 2, -p.y - 30, tw, 24, 8) : c.rect(p.x - tw / 2, -p.y - 30, tw, 24); c.fill(); c.stroke();
      c.fillStyle = '#222'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, p.x, -p.y - 18);
    });
  }
  function show(v) { return root.Run32 && root.Run32.show ? root.Run32.show(v) : String(v); }

  // ---------------------------------------------------------------- BluePixel .sl2 games
  // One 3D layer per BluePixel stage, made the first time a game uses a 3D name.
  function Layer(vm) {
    this.vm = vm; this.world = new World(); this.on = false;
    var self = this;
    this.api = makeApi(this.world, { touch: function () { self.ensure(); }, pick: function (x, y) { return self.r ? pickIn(self.world, self.r, x, y) : null; },
      ground: function (x, y) { return groundIn(self.world, self.r, x, y); }, project: function (x, y, z) { return self.r ? self.r.project(x, y, z) : null; } });
    this.api.Text = function (text, x, y, size) {
      self.ensure();
      var t = { text: text, x: x || 0, y: y || 0, size: size || 22, color: '#ffffff', visible: true, remove: function () { var i = self.world.texts.indexOf(t); if (i >= 0) self.world.texts.splice(i, 1); } };
      self.world.texts.push(t); return t;
    };
    this.api.Bar = function (x, y, w, h, color) { self.ensure(); return makeBar(self.world, x, y, w, h, color); };
    var rt = vm.runtime;
    rt.on('PROJECT_STOP_ALL', function () { self.world.reset(); self.hide(); });
  }
  Layer.prototype.ensure = function () {
    if (this.on) return;
    var stageCanvas = this.vm.renderer && this.vm.renderer.canvas;
    if (!stageCanvas || !stageCanvas.parentNode) return;
    if (!this.cv) {
      this.cv = document.createElement('canvas'); this.cv.width = 960; this.cv.height = 720;
      this.cv.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;z-index:1;';
      this.hud = document.createElement('canvas'); this.hud.width = 960; this.hud.height = 720;
      this.hud.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;z-index:2;';
      try { this.r = new Renderer(this.cv); } catch (e) { console.warn('[Helvetic Script 3D]', e.message); return; }
    }
    var parent = stageCanvas.parentNode;
    if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
    parent.appendChild(this.cv); parent.appendChild(this.hud);
    this.on = true;
    var self = this, last = performance.now();
    (function loop(now) {
      if (!self.on) return;
      var dt = Math.min(0.1, (now - last) / 1000); last = now;
      var sc = stageCanvas, rect = { l: sc.offsetLeft, t: sc.offsetTop, w: sc.offsetWidth, h: sc.offsetHeight };
      [self.cv, self.hud].forEach(function (c) { c.style.left = rect.l + 'px'; c.style.top = rect.t + 'px'; c.style.width = rect.w + 'px'; c.style.height = rect.h + 'px'; });
      var pw = Math.max(2, Math.round(rect.w * (window.devicePixelRatio || 1))), ph = Math.max(2, Math.round(rect.h * (window.devicePixelRatio || 1)));
      if (self.hud.width !== pw || self.hud.height !== ph) { self.hud.width = pw; self.hud.height = ph; }
      trackSpeed(self.world, dt);
      self.world.physics(dt);
      self.world.render(self.r, pw, ph);
      drawHud(self.hud, self.world, self.r);
      self.raf = requestAnimationFrame(loop);
    })(last);
  };
  Layer.prototype.hide = function () {
    this.on = false; cancelAnimationFrame(this.raf);
    if (this.cv && this.cv.parentNode) this.cv.parentNode.removeChild(this.cv);
    if (this.hud && this.hud.parentNode) this.hud.parentNode.removeChild(this.hud);
  };
  var layers = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  function layerFor(vm) {
    var l = layers && layers.get(vm);
    if (!l) { l = new Layer(vm); if (layers) layers.set(vm, l); }
    return l;
  }
  var NAMES3D = Object.keys(GLOBALS3D).concat(['Text', 'Bar']);
  function addGlobals(G) { NAMES3D.forEach(function (k) { if (!G[k]) G[k] = k === 'Text' || k === 'Bar' ? { fn: 'rest', ret: 'any' } : GLOBALS3D[k]; }); }
  // give one BluePixel bridge (one per game engine) the 3D names
  function patchInstance(bridge) {
    if (!bridge || bridge.__has3d || typeof bridge.api !== 'function') return false;
    bridge.__has3d = true;
    var orig = bridge.api;
    bridge.api = function (target) {
      var a = orig.call(this, target), layer = layerFor(this.vm);
      NAMES3D.forEach(function (k) { if (!(k in a) || a[k] == null) a[k] = layer.api[k]; });
      return a;
    };
    return true;
  }
  function patchBridge(B, vm) {
    if (!B || !B.globals || !B.install) return false;
    addGlobals(B.globals);
    vm = vm || root.vm;
    if (!vm || !vm.runtime) return false;
    // install() hands back the game's existing bridge (or makes it, and the page's own install gets the same one)
    return patchInstance(B.install(vm));
  }
  // the BluePixel editor and player may load after this file, so keep checking for a little while;
  // the editor can also swap in a new engine, so keep an eye on window.vm
  // when the BluePixel bridge is already loaded, add the 3D names the moment a game engine installs it,
  // so a tiny game that starts right away still finds Box, camera, world …
  if (root.Run32Bridge && root.Run32Bridge.install && !root.Run32Bridge.__wrapped3d) {
    var B0 = root.Run32Bridge, install0 = B0.install;
    B0.__wrapped3d = true;
    B0.install = function () {
      var br = install0.apply(this, arguments);
      try { addGlobals(B0.globals); patchInstance(br); } catch (e) { /* the timer below tries again */ }
      return br;
    };
  }
  if (typeof window !== 'undefined') {
    var tries = 0, lastVm = null;
    var iv = setInterval(function () {
      tries++;
      if (root.Run32Bridge && root.vm && root.vm !== lastVm) { if (patchBridge(root.Run32Bridge, root.vm)) lastVm = root.vm; }
      if (tries > 240 && lastVm) clearInterval(iv);
      if (tries > 240 && !root.Run32Bridge) clearInterval(iv);
    }, 250);
    if (root.Run32Bridge && root.vm) { patchBridge(root.Run32Bridge, root.vm); lastVm = root.vm; }
  }

  Stage3D.World = World;
  Stage3D.globals3d = GLOBALS3D;
  Stage3D.patchBridge = patchBridge;
  root.Run32Stage3D = Stage3D;
})(typeof window !== 'undefined' ? window : this);
