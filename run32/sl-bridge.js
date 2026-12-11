/* Helvetic Script in BluePixel: runs each sprite's Helvetic Script, JavaScript, Python or HTML code on the BluePixel / Scratch engine.
   Python runs in the browser with Pyodide (downloaded from stick-hubs.github.io/python/ the first time a project uses Python).
   HTML runs in a sandboxed box on top of the stage.
   Works in the BluePixel editor and in the game player.
     Run32Bridge.install(vm, {onLog(entry), onState(running)})
     Run32Bridge.getCode(target) / setCode(target, code, lang)
   Code is kept in a hidden comment on each sprite, so it is saved inside every project file (.sl2, .sl, .sb3). */
(function (root) {
  'use strict';
  var Run32 = root.Run32 || (typeof require !== 'undefined' ? require('./runtime.js') : null);
  var COMMENT_ID = 'stick-lab-run32-code';
  var HEADER = /^#(run32|js|py|html)\n/;

  // ---------------------------------------------------------------- where code lives
  // Saving a project renames comment ids, so the code comment is found by its first line (#run32 or #js).
  function codeComment(target) {
    if (!target || !target.comments) return null;
    if (target.comments[COMMENT_ID]) return target.comments[COMMENT_ID];
    for (var id in target.comments) { var c = target.comments[id]; if (c && !c.blockId && HEADER.test(c.text || '')) return c; }
    return null;
  }
  function getCode(target) {
    var c = codeComment(target);
    if (!c) return { code: '', lang: 'run32' };
    var m = HEADER.exec(c.text || '');
    return { code: m ? c.text.slice(m[0].length) : c.text || '', lang: m ? m[1] : 'run32' };
  }
  function setCode(target, code, lang) {
    if (!target) return;
    lang = lang || 'run32';
    var text = '#' + lang + '\n' + (code || '');
    var c = codeComment(target);
    if (!code && c) { for (var id in target.comments) if (target.comments[id] === c) delete target.comments[id]; return; }
    if (!code) return;
    if (c) c.text = text;
    else {
      // a minimised comment far away from the blocks; BluePixel hides it in the blocks view
      target.createComment(COMMENT_ID, null, text, -100000, -100000, 200, 200, true);
    }
    if (target.runtime) target.runtime.emitProjectChanged && target.runtime.emitProjectChanged();
  }
  function hasCode(target) { var c = getCode(target); return !!c.code.trim(); }

  // ---------------------------------------------------------------- Python (Pyodide)
  var PY_HOME = 'https://stick-hubs.github.io/python/';
  var PY_PRELUDE = `# BluePixel Python: turns a sprite's Python into async code that can wait without freezing the game.
import ast, inspect, sys, time

ASYNC_NAMES = {'wait', 'next_frame', 'nextFrame', 'ask', 'input'}
ASYNC_METHODS = {'glide', 'say', 'think', 'play_until_done', 'playUntilDone'}

def _has_yield(fn):
    for n in ast.walk(fn):
        if isinstance(n, (ast.Yield, ast.YieldFrom)) and n is not fn:
            return True
    return False

class _Find(ast.NodeVisitor):
    def __init__(self):
        self.funcs, self.methods = set(), set()
        self.cls = 0
    def visit_ClassDef(self, node):
        self.cls += 1
        self.generic_visit(node)
        self.cls -= 1
    def visit_FunctionDef(self, node):
        if not _has_yield(node) and not (node.name.startswith('__') and node.name.endswith('__')):
            (self.methods if self.cls else self.funcs).add(node.name)
        saved, self.cls = self.cls, 0
        self.generic_visit(node)
        self.cls = saved

class _Async(ast.NodeTransformer):
    def __init__(self, funcs, methods):
        self.funcs, self.methods = funcs, methods
        self.sync = 0   # inside a lambda, a generator or a __dunder__ method: no await there
    def _await(self, node):
        new = ast.Await(value=node)
        return ast.copy_location(new, node)
    def visit_Lambda(self, node):
        return node
    def visit_FunctionDef(self, node):
        keep = _has_yield(node) or (node.name.startswith('__') and node.name.endswith('__'))
        if keep:
            self.sync += 1
            self.generic_visit(node)
            self.sync -= 1
            return node
        saved, self.sync = self.sync, 0
        self.generic_visit(node)
        self.sync = saved
        fields = {f: getattr(node, f) for f in node._fields if hasattr(node, f)}
        new = ast.AsyncFunctionDef(**fields)
        return ast.copy_location(new, node)
    def _loop(self, node):
        self.generic_visit(node)
        if self.sync:
            return node
        forever = isinstance(node, ast.While) and isinstance(node.test, ast.Constant) and bool(node.test.value)
        call = ast.Call(func=ast.Name(id='_frame' if forever else '_tick', ctx=ast.Load()), args=[], keywords=[])
        stmt = ast.Expr(value=ast.Await(value=call))
        ast.copy_location(stmt, node.body[0] if node.body else node)
        ast.fix_missing_locations(stmt)
        node.body = [stmt] + node.body
        return node
    visit_While = _loop
    visit_For = _loop
    def visit_Call(self, node):
        self.generic_visit(node)
        if self.sync:
            return node
        f = node.func
        if isinstance(f, ast.Name) and (f.id in self.funcs or f.id in ASYNC_NAMES):
            return self._await(node)
        if isinstance(f, ast.Attribute) and (f.attr in ASYNC_METHODS or f.attr in self.methods):
            return self._await(node)
        return node

_cache = {}
def prepare(src):
    code = _cache.get(src)
    if code is None:
        tree = ast.parse(src, '<code>')
        find = _Find(); find.visit(tree)
        tree = _Async(find.funcs, find.methods).visit(tree)
        ast.fix_missing_locations(tree)
        code = compile(tree, '<code>', 'exec', flags=ast.PyCF_ALLOW_TOP_LEVEL_AWAIT)
        if len(_cache) > 40:
            _cache.clear()
        _cache[src] = code
    return code

def check(src):
    # a syntax check for the editor: [] if fine, or [line, column, message]
    try:
        ast.parse(src, '<code>')
        return []
    except SyntaxError as e:
        return [e.lineno or 1, e.offset or 1, e.msg or 'Syntax error']

async def run(src, ns):
    code = prepare(src)
    r = eval(code, ns)
    if inspect.iscoroutine(r):
        await r

def where(e):
    # the line in the sprite's code where a Python error happened
    tb = e.__traceback__
    line = 0
    while tb:
        if tb.tb_frame.f_code.co_filename == '<code>':
            line = tb.tb_lineno
        tb = tb.tb_next
    if not line and isinstance(e, SyntaxError) and e.filename == '<code>':
        line = e.lineno or 0
    return line

def explain(e):
    name = type(e).__name__
    msg = str(e)
    if isinstance(e, SyntaxError):
        return 'SyntaxError: ' + (e.msg or msg)
    return name + (': ' + msg if msg else '')

# the names every sprite's Python gets (filled in from JavaScript)
SPRITE_PRELUDE = '''
def print(*a, sep=" ", end=""):
    _print(sep.join(str(x) for x in a))
async def _tick():
    if _tick_js():
        await _sleep0()
def on(event, *args):
    if args and callable(args[-1]):
        _register(event, list(args[:-1]), args[-1])
        return args[-1]
    def deco(fn):
        _register(event, list(args), fn)
        return fn
    return deco
def every(secs, fn=None):
    if fn is not None:
        _every(secs, fn); return fn
    def deco(f):
        _every(secs, f); return f
    return deco
def after(secs, fn=None):
    if fn is not None:
        _after(secs, fn); return fn
    def deco(f):
        _after(secs, f); return f
    return deco
'''
`;
  var pyReady = null, pyLoaded = false, pyState = null;
  function loadPython() {
    if (pyReady) return pyReady;
    pyReady = new Promise(function (ok, fail) {
      if (root.loadPyodide) return ok();
      var s = document.createElement('script');
      s.src = PY_HOME + 'pyodide.js';
      s.onload = ok;
      s.onerror = function () { fail(new Error('Couldn\'t download Python. Check the internet connection and press Run again.')); };
      document.head.appendChild(s);
    }).then(function () {
      return root.loadPyodide({ indexURL: PY_HOME, stdout: function () {}, stderr: function () {} });
    }).then(function (py) {
      py.FS.writeFile('/home/pyodide/_bp.py', PY_PRELUDE);
      pyLoaded = true;
      pyState = { py: py, bp: py.pyimport('_bp') };
      return pyState;
    });
    pyReady.catch(function () { pyReady = null; });
    return pyReady;
  }
  // syntax check for the editor (only once Python has loaded): null, [] when fine, or [line, column, message]
  function pyCheck(code) {
    if (!pyState) return null;
    try {
      var r = pyState.bp.check(code);
      var a = r && r.toJs ? r.toJs() : r;
      if (r && r.destroy) r.destroy();
      return a;
    } catch (e) { return null; }
  }
  // a Python error as {message, line}
  function pyError(e) {
    var text = String((e && e.message) || e);
    var line = 0, m, re = /File "<code>", line (\d+)/g;
    while ((m = re.exec(text))) line = +m[1];
    var lines = text.split('\n').filter(function (l) { return l.trim(); });
    var msg = lines.length ? lines[lines.length - 1].trim() : text;
    if (/^Error: Stopped$|\bStopped$/.test(msg)) msg = 'Stopped';
    var hint = /^NameError: name '(\w+)'/.exec(msg);
    if (hint) msg += ' (check the spelling, or make it before you use it)';
    if (/^IndentationError|^TabError/.test(msg)) msg += ' (the spaces at the start of the line don\'t line up)';
    var err = new Error(msg);
    err.pyLine = line;
    return err;
  }
  // sprites in Python: my_name works as well as myName, and waiting methods can always be awaited
  var PY_WAITS = { glide: 1, say: 1, think: 1, playUntilDone: 1 };
  function camel(k) { return typeof k === 'string' && k.indexOf('_') > 0 ? k.replace(/_([a-z])/g, function (x, c) { return c.toUpperCase(); }) : k; }
  function pyWrap(w) {
    if (!w || typeof w !== 'object') return w;
    if (w.__py) return w.__py;
    var p = new Proxy(w, {
      get: function (o, k) {
        if (k === '__target' || typeof k === 'symbol') return o[k];
        var kk = k in o ? k : camel(k), v = o[kk];
        if (typeof v !== 'function') return v;
        if (PY_WAITS[kk]) return function () { return Promise.resolve(v.apply(o, arguments)); };
        if (kk === 'clone') return function () { return pyWrap(v.apply(o, arguments)); };
        return function () { return v.apply(o, arguments); };
      },
      set: function (o, k, v) { o[k in o ? k : camel(k)] = v; return true; },
      has: function (o, k) { return k in o || camel(k) in o; }
    });
    Object.defineProperty(w, '__py', { value: p, enumerable: false });
    return p;
  }

  // ---------------------------------------------------------------- HTML: a sandboxed page on top of the stage
  function htmlPage(code) {
    if (/^\s*(<!doctype|<html)/i.test(code)) return code;
    return '<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;height:100%;overflow:hidden}</style></head><body>' + code + '</body></html>';
  }

  // ---------------------------------------------------------------- the API for sprites
  var KEY_NAMES = { left: 'left arrow', right: 'right arrow', up: 'up arrow', down: 'down arrow', space: 'space', enter: 'enter' };
  function scratchKey(k) { k = String(k).toLowerCase(); return KEY_NAMES[k] || k; }
  function run32Key(k) { k = String(k).toLowerCase(); return k.replace(/ arrow$/, ''); }

  // BluePixel's own features (physics, ragdolls, effects, online, touch) are built as block functions; Helvetic Script calls them directly.
  function prim(rt, target, op, args) {
    var f = rt._primitives && rt._primitives[op];
    if (!f) throw new Error('This BluePixel feature isn\'t available here (' + op + ')');
    return f(args || {}, { target: target || rt.getEditingTarget && rt.getEditingTarget(), runtime: rt, stackFrame: {}, thread: null, ioQuery: function (d, f2, a) { return rt.ioDevices[d][f2].apply(rt.ioDevices[d], a || []); } });
  }
  function nameOf(o) { return o && o.__target ? o.__target.getName() : String(o); }

  function wrap(target, bridge) {
    if (!target) return null;
    if (target.__run32) return target.__run32;
    var rt = target.runtime, isStage = target.isStage;
    var P = function (op, args) { return prim(rt, target, op, args); };
    var w = {
      get name() { return target.getName(); },
      get isStage() { return isStage; },
      get isClone() { return !target.isOriginal; },
      get x() { return target.x; }, set x(v) { target.setXY(+v, target.y); },
      get y() { return target.y; }, set y(v) { target.setXY(target.x, +v); },
      get angle() { return target.direction; }, set angle(v) { target.setDirection(+v); },
      get direction() { return target.direction; }, set direction(v) { target.setDirection(+v); },
      get size() { return target.size; }, set size(v) { target.setSize(+v); },
      get visible() { return target.visible; }, set visible(v) { target.setVisible(!!v); },
      get costume() { var c = target.getCostumes()[target.currentCostume]; return c ? c.name : ''; },
      set costume(v) {
        if (typeof v === 'number') target.setCostume(Math.round(v) - 1);
        else { var i = target.getCostumeIndexByName(String(v)); if (i >= 0) target.setCostume(i); else bridge.warn(target, 'There is no costume called "' + v + '"'); }
      },
      get costumeNumber() { return target.currentCostume + 1; },
      get costumes() { return target.getCostumes().map(function (c) { return c.name; }); },
      get backdrop() { return w.costume; }, set backdrop(v) { w.costume = v; },
      get volume() { return target.volume; }, set volume(v) { target.volume = Math.max(0, Math.min(100, +v)); },
      get layer() { return target.getLayerOrder ? target.getLayerOrder() : 0; },
      vx: 0, vy: 0, gravity: 0, onGround: false, floor: -180,
      data: {},
      move: function (steps) { var r = (90 - target.direction) * Math.PI / 180; target.setXY(target.x + Math.cos(r) * steps, target.y + Math.sin(r) * steps); },
      turn: function (deg) { target.setDirection(target.direction + deg); },
      point: function (deg) { target.setDirection(deg); },
      pointTowards: function (o) { var p = bridge.pos(o); if (p) target.setDirection(90 - Math.atan2(p.y - target.y, p.x - target.x) * 180 / Math.PI); },
      goto: function (x, y) { if (typeof x === 'number') target.setXY(x, y); else { var p = bridge.pos(x); if (p) target.setXY(p.x, p.y); } },
      glide: function (x, y, secs) {
        if (typeof x !== 'number') { var p = bridge.pos(x); secs = y; x = p.x; y = p.y; }
        var sx = target.x, sy = target.y, t0 = Date.now(), ms = (secs || 1) * 1000;
        return new Promise(function (ok) {
          var step = function () {
            var k = Math.min(1, (Date.now() - t0) / ms);
            target.setXY(sx + (x - sx) * k, sy + (y - sy) * k);
            if (k >= 1 || !bridge.running) { bridge.frameWaiters.delete(step); ok(); }
          };
          bridge.frameWaiters.add(step);
        });
      },
      say: function (text, secs) {
        var s = text == null ? '' : Run32.show(text);
        rt.emit('SAY', target, 'say', s);
        if (secs) return new Promise(function (ok) { setTimeout(function () { if (bridge.running) rt.emit('SAY', target, 'say', ''); ok(); }, secs * 1000); });
      },
      think: function (text, secs) {
        rt.emit('SAY', target, 'think', text == null ? '' : Run32.show(text));
        if (secs) return new Promise(function (ok) { setTimeout(function () { if (bridge.running) rt.emit('SAY', target, 'think', ''); ok(); }, secs * 1000); });
      },
      show: function () { target.setVisible(true); },
      hide: function () { target.setVisible(false); },
      nextCostume: function () { target.setCostume(target.currentCostume + 1); },
      nextBackdrop: function () { target.setCostume(target.currentCostume + 1); },
      effect: function (name, value) { target.setEffect(String(name).toLowerCase(), +value); },
      clearEffects: function () { target.clearEffects(); },
      front: function () { target.goToFront(); },
      back: function () { target.goToBack(); },
      touching: function (o) {
        if (o === 'edge') return target.isTouchingEdge ? target.isTouchingEdge() : target.isTouchingObject('_edge_');
        if (o === 'mouse') return target.isTouchingObject('_mouse_');
        if (o && o.__target) return target.isTouchingSprite ? target.isTouchingSprite(o.__target.sprite.name) : target.isTouchingObject(o.__target.getName());
        if (typeof o === 'string') return target.isTouchingObject(o);
        return false;
      },
      touchingColor: function (hex) { var c = String(hex).replace('#', ''); return target.isTouchingColor([parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)]); },
      distanceTo: function (o) { var p = bridge.pos(o); return p ? Math.hypot(p.x - target.x, p.y - target.y) : 0; },
      bounce: function () {
        var b = rt.renderer ? rt.renderer.getBounds(target.drawableID) : null;
        if (!b) return false;
        var hw = rt.stageWidth / 2, hh = rt.stageHeight / 2, hit = false;
        if (b.left < -hw || b.right > hw) { target.setDirection(-target.direction); w.vx = -w.vx; target.setXY(target.x + (b.left < -hw ? -hw - b.left : hw - b.right), target.y); hit = true; }
        if (b.bottom < -hh || b.top > hh) { target.setDirection(180 - target.direction); w.vy = -w.vy; target.setXY(target.x, target.y + (b.bottom < -hh ? -hh - b.bottom : hh - b.top)); hit = true; }
        return hit;
      },
      keepOnStage: function () { if (target.keepInFence) { var f = target.keepInFence(target.x, target.y); target.setXY(f[0], f[1]); } },
      jump: function (power) { if (w.onGround || !w.gravity) { w.vy = power || 9; w.onGround = false; } },
      play: function (name) { return bridge.playSound(target, name, false); },
      playUntilDone: function (name) { return bridge.playSound(target, name, true); },
      stopSounds: function () { if (rt.audioEngine) { var sb = target.sprite.soundBank; if (sb) sb.stopAllSounds(target); } },
      clone: function () {
        var c = target.makeClone();
        if (!c) return null;
        rt.addTarget(c);
        c.goBehindOther(target);
        return wrap(c, bridge);
      },
      remove: function () { if (!target.isOriginal) { rt.disposeTarget(target); rt.stopForTarget(target); } else target.setVisible(false); },
      stop: function () { bridge.stopTarget(target); },
      // physics
      physics: function (shape, type) { P('motion_phys_enable', { SHAPE: shape || 'box', TYPE: type || 'moving' }); },
      noPhysics: function () { P('motion_phys_disable'); },
      push: function (x, y) { P('motion_phys_push', { X: x, Y: y }); },
      setVelocity: function (x, y) { P('motion_phys_setvelocity', { X: x, Y: y }); },
      spin: function (speed) { P('motion_phys_spin', { SPEED: speed }); },
      motor: function (speed) { P('motion_phys_motor', { SPEED: speed }); },
      setPhysics: function (property, value) { P('motion_phys_setproperty', { PROPERTY: property, VALUE: value }); },
      physicsValue: function (property) { return P('motion_phys_get', { PROPERTY: property }); },
      onTheGround: function () { return !!P('motion_phys_onground'); },
      hitStrength: function () { return P('motion_phys_hitstrength'); },
      hitWhat: function () { return P('motion_phys_hitwhat'); },
      isPhysical: function () { return !!P('motion_phys_isphysical'); },
      pin: function (other) { P('motion_phys_pin', { TARGET: nameOf(other) }); },
      spring: function (other, stiffness) { P('motion_phys_spring', { TARGET: nameOf(other), STIFFNESS: stiffness == null ? 50 : stiffness }); },
      rod: function (other) { P('motion_phys_rod', { TARGET: nameOf(other) }); },
      unjoin: function () { P('motion_phys_unjoin'); },
      // ragdolls and effects
      ragdoll: function (on, pivot) { P('motion_ragdoll', { STATE: on === false ? 'off' : 'on', PIVOT: pivot === false ? 'no pivot' : 'use pivot' }); },
      throwRagdoll: function (x, y) { P('motion_ragdollthrow', { X: x, Y: y }); },
      burst: function (effect) { P('looks_sleffecthere', { EFFECT: effect || 'sparkles' }); }
    };
    Object.defineProperty(w, '__target', { value: target, enumerable: false });
    target.__run32 = w;
    return w;
  }

  // ---------------------------------------------------------------- the bridge
  function Bridge(vm, opts) {
    this.vm = vm;
    this.rt = vm.runtime;
    this.opts = opts || {};
    this.programs = []; // {target, run}
    this.running = false;
    this.frameWaiters = new Set();
    this.last = 0;
    this.hook();
  }

  Bridge.globals = {
    sprite: { fn: ['str'], ret: 'any' }, stage: 'any', key: { fn: ['str'], ret: 'bool' }, mouse: 'any', timer: { fn: [], ret: 'float' }, resetTimer: { fn: [], ret: 'void' },
    send: { fn: 'rest', ret: 'void' }, beep: { fn: 'rest', ret: 'void' }, vars: 'any', lists: 'any', stopAll: { fn: [], ret: 'void' }, nextFrame: { fn: [], ret: 'any', waits: true },
    loudness: { fn: [], ret: 'float' }, username: { fn: [], ret: 'str' },
    physics: 'any', effects: 'any', online: 'any', touchControls: { fn: 'rest', ret: 'void' }, touchButton: { fn: 'rest', ret: 'void' }
  };

  Bridge.prototype.log = function (entry) { if (this.opts.onLog) this.opts.onLog(entry); };
  Bridge.prototype.warn = function (target, msg) { this.log({ kind: 'warn', target: target.getName(), message: msg }); };

  Bridge.prototype.pos = function (o) {
    if (o === 'mouse') { var m = this.rt.ioDevices.mouse; return { x: m.getScratchX(), y: m.getScratchY() }; }
    if (o === 'random') return { x: Math.round((Math.random() - 0.5) * this.rt.stageWidth), y: Math.round((Math.random() - 0.5) * this.rt.stageHeight) };
    if (typeof o === 'string') { var t = this.rt.getSpriteTargetByName(o); return t ? { x: t.x, y: t.y } : null; }
    if (o && typeof o === 'object' && 'x' in o) return { x: o.x, y: o.y };
    return null;
  };

  Bridge.prototype.playSound = function (target, name, wait) {
    var sounds = target.sprite.sounds, idx = typeof name === 'number' ? name - 1 : sounds.findIndex(function (s) { return s.name === name; });
    if (idx < 0 || !sounds[idx]) { this.warn(target, 'There is no sound called "' + name + '"'); return Promise.resolve(); }
    var sb = target.sprite.soundBank;
    if (!sb) return Promise.resolve();
    var p = sb.playSound(target, sounds[idx].soundId);
    return wait ? p : undefined;
  };

  Bridge.prototype.api = function (target) {
    var self = this, rt = this.rt;
    var vars = new Proxy({}, {
      get: function (o, name) { var v = self.findVar(target, String(name), ''); return v ? v.value : null; },
      set: function (o, name, value) {
        var v = self.findVar(target, String(name), '');
        if (!v) { v = rt.getTargetForStage().lookupOrCreateVariable(null, String(name)); }
        v.value = value; if (v.isCloud) rt.ioDevices.cloud.requestUpdateVariable(v.name, value);
        return true;
      }
    });
    var lists = new Proxy({}, {
      get: function (o, name) { var v = self.findVar(target, String(name), 'list'); if (!v) return null; v._monitorUpToDate = false; return v.value; },
      set: function (o, name, value) { var v = self.findVar(target, String(name), 'list'); if (v) { v.value = Array.isArray(value) ? value : [value]; v._monitorUpToDate = false; } return true; }
    });
    return {
      sprite: function (name) { var t = rt.getSpriteTargetByName(String(name)); if (!t) throw new Error('There is no sprite called "' + name + '"'); return wrap(t, self); },
      get stage() { return wrap(rt.getTargetForStage(), self); },
      key: function (k) { return k === 'any' ? rt.ioDevices.keyboard._keysPressed.length > 0 : rt.ioDevices.keyboard.getKeyIsDown(scratchKey(k)); },
      mouse: { get x() { return rt.ioDevices.mouse.getScratchX(); }, get y() { return rt.ioDevices.mouse.getScratchY(); }, get down() { return rt.ioDevices.mouse.getIsDown(); } },
      timer: function () { return rt.ioDevices.clock.projectTimer(); },
      resetTimer: function () { rt.ioDevices.clock.resetProjectTimer(); },
      send: function (name, data) { return self.broadcast(String(name), data === undefined ? null : data); },
      beep: function (freq, secs) {
        try {
          var ac = (rt.audioEngine && rt.audioEngine.audioContext) || self.ac || (self.ac = new (root.AudioContext || root.webkitAudioContext)());
          var o = ac.createOscillator(), g = ac.createGain();
          o.frequency.value = freq || 440; o.type = 'square'; g.gain.value = 0.05;
          o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + (secs || 0.15));
        } catch (e) { /* no sound */ }
      },
      vars: vars,
      lists: lists,
      stopAll: function () { rt.stopAll(); },
      nextFrame: function () { return new Promise(function (ok) { var f = function () { self.frameWaiters.delete(f); ok(); }; self.frameWaiters.add(f); }); },
      loudness: function () { return rt.audioEngine ? rt.audioEngine.getLoudness() : -1; },
      username: function () { return rt.ioDevices.userData ? rt.ioDevices.userData.getUsername() : ''; },
      physics: {
        gravity: function (x, y) { prim(rt, target, 'motion_phys_setgravity', { X: x, Y: y }); },
        edges: function (on) { prim(rt, target, 'motion_phys_edges', { STATE: on === false ? 'off' : 'on' }); }
      },
      effects: {
        burst: function (effect, x, y) { prim(rt, target, 'looks_sleffectat', { EFFECT: effect, X: x || 0, Y: y || 0 }); },
        weather: function (type) { prim(rt, target, 'looks_slweather', { WEATHER: type }); },
        stopWeather: function () { prim(rt, target, 'looks_slweatherstop'); },
        shake: function (strength, secs) { prim(rt, target, 'looks_slshake', { STRENGTH: strength == null ? 10 : strength, SECS: secs == null ? 0.5 : secs }); }
      },
      online: {
        join: function (room) { prim(rt, target, 'sensing_slojoin', { ROOM: room }); },
        leave: function () { prim(rt, target, 'sensing_sloleave'); },
        send: function (msg) { prim(rt, target, 'sensing_slosend', { MESSAGE: typeof msg === 'string' ? msg : JSON.stringify(msg) }); },
        message: function () { return prim(rt, target, 'sensing_slomessage'); },
        from: function () { return prim(rt, target, 'sensing_slofrom'); },
        myId: function () { return prim(rt, target, 'sensing_slomyid'); },
        players: function () { return prim(rt, target, 'sensing_sloplayers'); },
        connected: function () { return !!prim(rt, target, 'sensing_sloonline'); },
        room: function () { return prim(rt, target, 'sensing_sloroom'); }
      },
      touchControls: function (mode) { prim(rt, target, 'sensing_sltouch', { MODE: mode === true ? 'on' : mode === false ? 'off' : (mode || 'auto') }); },
      touchButton: function (button, key) { prim(rt, target, 'sensing_sltouchkey', { BUTTON: button, KEY: key }); }
    };
  };

  Bridge.prototype.findVar = function (target, name, type) {
    var v = target.lookupVariableByNameAndType(name, type);
    if (!v) { var st = this.rt.getTargetForStage(); v = st && st.lookupVariableByNameAndType(name, type); }
    return v;
  };

  // Compile one sprite's code. Returns {errors, warnings}.
  Bridge.prototype.check = function (target) {
    var c = getCode(target);
    if (c.lang === 'js') { try { new Function('return (async function(){\n' + c.code + '\n})'); return { ok: true, errors: [], warnings: [] }; } catch (e) { return { ok: false, errors: [{ line: 0, col: 0, message: e.message, hint: '' }], warnings: [] }; } }
    if (c.lang === 'py' || c.lang === 'html') return { ok: true, errors: [], warnings: [] };
    return Run32.compile(c.code, { globals: Bridge.globals, selfType: 'any', version: Bridge.hsVersion || 1 });
  };

  Bridge.prototype.startTarget = function (target, isClone) {
    var self = this, c = getCode(target), name = target.getName();
    if (!c.code.trim()) return null;
    var api = this.api(target), me = wrap(target, this);
    var onError = function (e) { self.log({ kind: 'error', target: name, line: e.line, message: e.message }); };
    if (c.lang === 'py') return this.startPython(target, isClone, c.code, me, api, onError);
    if (c.lang === 'html') return isClone ? null : this.startHtml(target, c.code);
    var run;
    if (c.lang === 'js') {
      // plain JavaScript: the same things are there as names (self, key, sprite, on, …)
      var rt32 = Run32.makeRuntime({ self: me, api: api, print: function (s) { self.log({ kind: 'print', target: name, message: s }); }, onError: function (e) { onError({ message: e.message, line: 0 }); } });
      try {
        var names = ['self', 'on', 'every', 'after', 'wait', 'print'].concat(Object.keys(Bridge.globals));
        var fn = new Function(names.join(','), 'return (async function () {\n' + c.code + '\n})();');
        var on = function (ev, a, f) { if (typeof a === 'function') { f = a; a = []; } rt32.on(ev, Array.isArray(a) ? a : [a], f, me); };
        var values = [me, on, function (s, f) { rt32.every(s, f); }, function (s, f) { rt32.after(s, f); }, rt32.wait, rt32.print].concat(Object.keys(Bridge.globals).map(function (k) { return api[k]; }));
        // run now, so on(…) handlers are ready before "start" fires
        var ran = fn.apply(null, values);
        if (ran && ran.catch) ran.catch(function (e) { onError({ message: e.message }); });
      } catch (e) { onError({ message: e.message, line: 0 }); return null; }
      run = { ok: true, rt: rt32 };
    } else {
      var color = null;
      run = Run32.run(c.code, {
        globals: Bridge.globals, selfType: 'any', self: me, api: api, version: Bridge.hsVersion || 1,
        print: function (s) { self.log({ kind: 'print', target: name, message: s, color: color }); },
        cls: function () { self.log({ kind: 'cls', target: name }); },
        color: function (c) { color = c === 'default' ? null : c; },
        ask: function (q) { return self.ask(target, q); },
        onError: onError
      });
      if (!run.ok) {
        run.errors.forEach(function (e) { self.log({ kind: 'error', target: name, line: e.line, message: e.message + (e.hint ? ' 💡 ' + e.hint : ''), compile: true }); });
        return null;
      }
    }
    var prog = { target: target, run: run, me: me, clone: !!isClone };
    this.programs.push(prog);
    if (isClone) run.rt.fire('cloned'); else run.rt.fire('start');
    return prog;
  };

  // Python: every sprite (and clone) gets its own names, and runs in the shared Python
  Bridge.prototype.startPython = function (target, isClone, code, me, api, onError) {
    var self = this, name = target.getName();
    var rt32 = Run32.makeRuntime({
      self: me, api: api,
      print: function (s) { self.log({ kind: 'print', target: name, message: s }); },
      onError: function (e) { if (e && e.message === 'Stopped') return; onError({ message: e.message, line: e.pyLine || 0 }); }
    });
    var prog = { target: target, run: { ok: true, rt: rt32 }, me: me, clone: !!isClone };
    this.programs.push(prog);
    if (!pyLoaded) this.log({ kind: 'print', target: name, message: 'Starting Python... (the first time takes a few seconds)' });
    var started = false;
    var go = function () {
      if (started || rt32.stopped) return;
      started = true;
      rt32.fire(isClone ? 'cloned' : 'start');
    };
    var lastYield = Date.now();
    var keep = function (fn) {
      var f = fn.copy ? fn.copy() : fn;
      return function () {
        var args = Array.prototype.slice.call(arguments);
        return Promise.resolve().then(function () { return f.apply(null, args); }).catch(function (e) { throw pyError(e); });
      };
    };
    var spriteFn = function (n) { return pyWrap(api.sprite(n)); };
    loadPython().then(function (P) {
      if (rt32.stopped || self.programs.indexOf(prog) < 0) return;
      var ns = P.py.globals.get('dict')();
      var put = function (k, v) { ns.set(k, v); var snake = k.replace(/[A-Z]/g, function (c) { return '_' + c.toLowerCase(); }); if (snake !== k) ns.set(snake, v); };
      put('self', pyWrap(me));
      put('me', pyWrap(me));
      Object.keys(Bridge.globals).forEach(function (k) {
        if (k === 'sprite') put(k, spriteFn);
        else if (k === 'stage') put(k, pyWrap(api.stage));
        else if (k === 'nextFrame') put(k, function () { go(); return api.nextFrame(); });
        else put(k, api[k]);
      });
      put('wait', function (s) { go(); return rt32.wait(s); });
      put('ask', function (q) { go(); return self.ask(target, q); });
      put('input', function (q) { go(); return self.ask(target, q == null ? '' : q); });
      put('_print', function (s) { rt32.print(s); });
      put('_register', function (ev, args, fn) { rt32.on(String(ev), args && args.toJs ? args.toJs() : [], keep(fn), me); });
      put('_every', function (secs, fn) { rt32.every(secs, keep(fn)); });
      put('_after', function (secs, fn) { rt32.after(secs, keep(fn)); });
      put('_frame', function () { go(); if (rt32.stopped) return Promise.reject(new Error('Stopped')); return api.nextFrame(); });
      put('_tick_js', function () {
        if (rt32.stopped) throw new Error('Stopped');
        if (Date.now() - lastYield > 40) { lastYield = Date.now(); go(); return true; }
        return false;
      });
      put('_sleep0', function () { return new Promise(function (ok) { setTimeout(ok, 0); }); });
      P.py.runPython(P.bp.SPRITE_PRELUDE, { globals: ns });
      return P.bp.run(code, ns).then(go, function (e) {
        var err = pyError(e);
        if (!rt32.stopped && err.message !== 'Stopped') onError({ message: err.message, line: err.pyLine });
      });
    }).catch(function (e) { onError({ message: e.message, line: 0 }); });
    return prog;
  };

  // HTML: the page fills the stage while the game runs (scripts work, but it can't reach Stick Hubs accounts)
  Bridge.prototype.startHtml = function (target, code) {
    var rt = this.rt, rt32 = Run32.makeRuntime({});
    var canvas = rt.renderer && rt.renderer.canvas;
    var prog = { target: target, run: { ok: true, rt: rt32 }, me: wrap(target, this), clone: false };
    this.programs.push(prog);
    if (!canvas || typeof document === 'undefined' || !canvas.parentElement) return prog;
    var parent = canvas.parentElement;
    if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
    var f = document.createElement('iframe');
    f.className = 'sl-html-game';
    f.title = target.getName() + ' (HTML)';
    f.setAttribute('sandbox', 'allow-scripts allow-pointer-lock allow-modals');
    f.setAttribute('allow', 'autoplay; fullscreen; gamepad');
    f.style.cssText = 'position:absolute;border:0;margin:0;padding:0;z-index:5;background:#fff;';
    f.srcdoc = htmlPage(code);
    var place = function () {
      var r = canvas.getBoundingClientRect(), pr = parent.getBoundingClientRect();
      f.style.left = (r.left - pr.left + parent.scrollLeft) + 'px';
      f.style.top = (r.top - pr.top + parent.scrollTop) + 'px';
      f.style.width = r.width + 'px';
      f.style.height = r.height + 'px';
    };
    parent.appendChild(f);
    place();
    var ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(place) : null;
    if (ro) ro.observe(canvas);
    var tick = setInterval(place, 500);
    setTimeout(function () { try { f.focus(); } catch (e) { /* ignore */ } }, 60);
    var stop = rt32.stop;
    rt32.stop = function () {
      stop();
      if (ro) ro.disconnect();
      clearInterval(tick);
      if (f.parentNode) f.parentNode.removeChild(f);
    };
    return prog;
  };

  Bridge.prototype.ask = function (target, q) {
    var rt = this.rt;
    return new Promise(function (ok) {
      var onAnswer = function (a) { rt.removeListener('ANSWER', onAnswer); ok(a); };
      rt.on('ANSWER', onAnswer);
      rt.emit('SAY', target, 'say', '');
      rt.emit('QUESTION', target.isStage || !target.visible ? Run32.show(q) : Run32.show(q));
    });
  };

  Bridge.prototype.start = function () {
    var self = this;
    this.stop(true);
    this.running = true;
    this.last = Date.now();
    if (this.opts.onState) this.opts.onState(true);
    this.rt.targets.filter(function (t) { return t.isOriginal; }).forEach(function (t) {
      var w = t.__run32; if (w) { w.vx = 0; w.vy = 0; w.gravity = 0; w.onGround = false; w.data = {}; }
      self.startTarget(t, false);
    });
  };

  Bridge.prototype.stop = function (quiet) {
    this.programs.forEach(function (p) { try { p.run.rt.fire('stop'); } catch (e) { /* ignore */ } p.run.rt.stop(); });
    this.programs = [];
    this.frameWaiters.clear();
    this.running = false;
    if (!quiet && this.opts.onState) this.opts.onState(false);
  };

  Bridge.prototype.stopTarget = function (target) {
    this.programs = this.programs.filter(function (p) { if (p.target === target) { p.run.rt.stop(); return false; } return true; });
  };

  Bridge.prototype.fire = function (name, test, args, onlyTarget) {
    this.programs.forEach(function (p) { if (!onlyTarget || p.target === onlyTarget) p.run.rt.fire(name, test, args); });
  };

  Bridge.prototype.broadcast = function (name, data) {
    this.fire('message', function (a) { return a[0] === name; }, [data]);
    // blocks get it too
    this.fromRun32 = true;
    try {
      var msg = this.rt.getTargetForStage().lookupBroadcastByInputValue ? this.rt.getTargetForStage().lookupBroadcastByInputValue(name) : null;
      this.rt.startHats('event_whenbroadcastreceived', { BROADCAST_OPTION: msg ? msg.name : name });
    } finally { this.fromRun32 = false; }
  };

  Bridge.prototype.frame = function () {
    if (!this.running) return;
    var now = Date.now(), dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    // simple physics for sprites that use vx, vy and gravity
    this.programs.forEach(function (p) {
      var w = p.me, t = p.target;
      if (!w || (!w.gravity && !w.vx && !w.vy)) return;
      var k = dt * 60;
      w.vy -= w.gravity * k;
      var nx = t.x + w.vx * k, ny = t.y + w.vy * k;
      w.onGround = false;
      if (w.gravity && ny <= w.floor) { ny = w.floor; w.vy = 0; w.onGround = true; }
      t.setXY(nx, ny);
    });
    Array.from(this.frameWaiters).forEach(function (f) { f(); });
    this.programs.forEach(function (p) {
      (p.run.rt.handlers.frame || []).forEach(function (h) {
        if (h.busy) return;
        h.busy = true;
        p.run.rt.call(h.fn, [dt]).then(function () { h.busy = false; });
      });
    });
  };

  Bridge.prototype.hook = function () {
    var self = this, rt = this.rt;
    rt.on('PROJECT_START', function () { self.start(); });
    rt.on('PROJECT_STOP_ALL', function () { self.stop(); });
    rt.on('BEFORE_EXECUTE', function () { self.frame(); });
    rt.on('KEY_PRESSED', function (key) {
      if (!self.running) return;
      var k = run32Key(key);
      self.fire('key', function (a) { return !a.length || String(a[0]).toLowerCase() === k || a[0] === 'any'; }, [k]);
    });
    // clones made by blocks also run their sprite's Helvetic Script code ("on cloned")
    rt.on('targetWasCreated', function (clone, original) {
      if (!self.running || !original || !hasCode(original)) return;
      if (!self.programs.some(function (p) { return p.target === original; })) return;
      self.startTarget(clone, true);
    });
    rt.on('targetWasRemoved', function (t) { self.stopTarget(t); });
    // clicks and broadcasts from blocks
    var startHats = rt.startHats.bind(rt);
    rt.startHats = function (opcode, fields, target) {
      if (self.running) {
        if (opcode === 'event_whenthisspriteclicked' || opcode === 'event_whenstageclicked') {
          var m = rt.ioDevices.mouse, x = m.getScratchX(), y = m.getScratchY();
          if (target) self.fire('clicked', null, [x, y], target);
          self.fire('click', null, [x, y]);
        } else if (opcode === 'event_whenbroadcastreceived' && !self.fromRun32 && fields) {
          var name = fields.BROADCAST_OPTION;
          self.fire('message', function (a) { return String(a[0]).toLowerCase() === String(name).toLowerCase(); }, [null]);
        }
      }
      return startHats(opcode, fields, target);
    };
    // Start the project whenever the green flag starts the blocks
    this.installed = true;
  };

  var installed = new WeakMap();
  var Run32Bridge = {
    install: function (vm, opts) {
      if (installed.has(vm)) { var b = installed.get(vm); b.opts = opts || b.opts; return b; }
      var bridge = new Bridge(vm, opts);
      installed.set(vm, bridge);
      return bridge;
    },
    getCode: getCode,
    setCode: setCode,
    hasCode: hasCode,
    loadPython: loadPython,
    pyCheck: pyCheck,
    COMMENT_ID: COMMENT_ID,
    globals: Bridge.globals,
    // which Helvetic Script the project uses (1 or 2)
    get hsVersion() { return Bridge.hsVersion || 1; },
    set hsVersion(v) { Bridge.hsVersion = v === 2 ? 2 : 1; }
  };
  root.Run32Bridge = Run32Bridge;
  if (typeof module !== 'undefined' && module.exports) module.exports = Run32Bridge;
})(typeof window !== 'undefined' ? window : this);
