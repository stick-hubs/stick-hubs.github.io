/* Helvetic Script runtime: the small helpers that compiled Helvetic Script code uses (__rt), plus running a program.
   Run32.run(source, {print, api, self, onError}) compiles and runs code. Games add their own API (see stage2d.js). */
(function (root) {
  'use strict';
  var Run32 = root.Run32 || (typeof require !== 'undefined' ? require('./run32.js') : null);

  function RunError(message, line) { var e = new Error(message); e.run32 = true; if (line) e.line = line; return e; }

  function show(v) {
    if (v === null || v === undefined) return 'null';
    if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(Math.round(v * 1e6) / 1e6);
    if (typeof v === 'string') return v;
    if (typeof v === 'boolean') return String(v);
    if (Array.isArray(v)) return '[' + v.map(function (x) { return typeof x === 'string' ? JSON.stringify(x) : show(x); }).join(', ') + ']';
    if (typeof v === 'function') return '<function>';
    if (v && v.constructor && v.constructor !== Object && v.constructor.name) {
      var f = Object.keys(v).filter(function (k) { return k.indexOf('__') !== 0 && typeof v[k] !== 'function'; }).map(function (k) { return k + ': ' + (typeof v[k] === 'string' ? JSON.stringify(v[k]) : show(v[k])); });
      return v.constructor.name + '(' + f.join(', ') + ')';
    }
    try { return JSON.stringify(v); } catch (e) { return String(v); }
  }

  function eq(a, b) {
    if (a === b) return true;
    // Helvetic Script has only null: a missing JavaScript value (undefined) counts as null too
    if (a == null || b == null) return a == null && b == null;
    if (Array.isArray(a) && Array.isArray(b)) { if (a.length !== b.length) return false; for (var i = 0; i < a.length; i++) if (!eq(a[i], b[i])) return false; return true; }
    if (typeof a === 'object' && typeof b === 'object' && a.constructor === Object && b.constructor === Object) {
      var ka = Object.keys(a), kb = Object.keys(b);
      if (ka.length !== kb.length) return false;
      return ka.every(function (k) { return eq(a[k], b[k]); });
    }
    return false;
  }

  var COLORS = ['default', 'white', 'black', 'red', 'green', 'blue', 'yellow', 'cyan', 'magenta', 'gray', 'grey', 'orange', 'pink', 'purple'];
  // the built-in modules for "use /std/..." in Helvetic Script 2
  var STD = {
    'std/math': { PI: Math.PI, E: Math.E, floor: Math.floor, ceil: Math.ceil, round: Math.round, abs: Math.abs, sqrt: Math.sqrt, pow: Math.pow, sin: Math.sin, cos: Math.cos, tan: Math.tan, atan2: Math.atan2,
      min: Math.min, max: Math.max, clamp: function (v, a, b) { return v < a ? a : v > b ? b : v; }, lerp: function (a, b, t) { return a + (b - a) * t; } },
    'std/random': { float: function (a, b) { if (a === undefined) return Math.random(); if (b === undefined) { b = a; a = 0; } return a + Math.random() * (b - a); },
      int: function (a, b) { return Math.floor(a + Math.random() * (b - a + 1)); }, pick: function (l) { return l.length ? l[Math.floor(Math.random() * l.length)] : null; },
      shuffle: function (l) { var a = l.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; },
      chance: function (p) { return Math.random() < p; } },
    'std/text': { upper: function (s) { return String(s).toUpperCase(); }, lower: function (s) { return String(s).toLowerCase(); }, trim: function (s) { return String(s).trim(); },
      repeat: function (s, n) { return String(s).repeat(n); }, split: function (s, sep) { return String(s).split(sep === undefined ? ' ' : sep); }, join: function (l, sep) { return l.join(sep === undefined ? ' ' : sep); },
      reverse: function (s) { return Array.from(String(s)).reverse().join(''); }, has: function (s, part) { return String(s).indexOf(part) >= 0; } },
    'std/time': { now: function () { return (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000; }, today: function () { return new Date().toLocaleDateString(); },
      clock: function () { return new Date().toLocaleTimeString(); }, year: function () { return new Date().getFullYear(); } }
  };
  Object.keys(STD).forEach(function (k) { Object.freeze(STD[k]); });

  function makeRuntime(opts) {
    opts = opts || {};
    var stopped = false, loops = 0, lastYield = Date.now(), guardCount = 0, guardStart = Date.now();
    var handlers = {}, timers = [];
    var rt = {
      self: opts.self || null,
      api: opts.api || {},
      print: function () { (opts.print || console.log)(Array.prototype.map.call(arguments, show).join(' ')); },
      show: show,
      eq: eq,
      error: function (v) { return v instanceof Error ? v : new RunError(typeof v === 'string' ? v : show(v)); },
      random: function (a, b) { if (a === undefined) return Math.random(); if (b === undefined) { b = a; a = 0; } return a + Math.random() * (b - a); },
      randint: function (a, b) { return Math.floor(a + Math.random() * (b - a + 1)); },
      clamp: function (v, a, b) { return v < a ? a : v > b ? b : v; },
      lerp: function (a, b, t) { return a + (b - a) * t; },
      len: function (x) { if (x == null) return 0; if (typeof x === 'string' || Array.isArray(x)) return x.length; if (typeof x === 'object') return Object.keys(x).length; throw new RunError('len() needs text, a list or an object, not ' + typeof x); },
      str: function (x) { return show(x); },
      int: function (x) {
        if (typeof x === 'number') return Math.trunc(x);
        if (typeof x === 'boolean') return x ? 1 : 0;
        var n = parseInt(String(x).trim(), 10);
        if (isNaN(n)) throw new RunError('Can\'t turn "' + show(x) + '" into a whole number');
        return n;
      },
      float: function (x) {
        if (typeof x === 'number') return x;
        var n = parseFloat(String(x).trim());
        if (isNaN(n)) throw new RunError('Can\'t turn "' + show(x) + '" into a number');
        return n;
      },
      range: function (a, b, step) {
        if (b === undefined) { b = a; a = 0; }
        step = step || (a <= b ? 1 : -1);
        var out = [];
        if (Math.abs((b - a) / step) > 1e7) throw new RunError('That range is too big');
        for (var i = a; step > 0 ? i < b : i > b; i += step) out.push(i);
        return out;
      },
      now: function () { return (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000; },
      typeOf: function (x) { if (x === null || x === undefined) return 'null'; if (Array.isArray(x)) return 'list'; if (typeof x === 'number') return Number.isInteger(x) ? 'int' : 'float'; if (typeof x === 'string') return 'str'; if (typeof x === 'boolean') return 'bool'; if (typeof x === 'function') return 'fn'; return x.constructor && x.constructor !== Object ? x.constructor.name : 'obj'; },
      wait: function (s) { return new Promise(function (ok) { var t = setTimeout(ok, Math.max(0, s * 1000)); timers.push(t); }); },
      ask: function (q) { return Promise.resolve(opts.ask ? opts.ask(q) : (typeof prompt !== 'undefined' ? prompt(q) : '')); },
      mod: function (a, b) { var r = a % b; return r !== 0 && (r < 0) !== (b < 0) ? r + b : r; },
      at: function (list, i) {
        if (!Array.isArray(list)) return list[i];
        if (i < 0) i += list.length;
        if (i < 0 || i >= list.length || i !== Math.floor(i)) throw new RunError('The list has ' + list.length + ' item' + (list.length === 1 ? '' : 's') + ', so there is no item ' + i + (list.length ? ' (positions go from 0 to ' + (list.length - 1) + ')' : ''));
        return list[i];
      },
      is: function (v, t) {
        if (typeof t === 'function') return v instanceof t;
        switch (t) { case 'int': return Number.isInteger(v); case 'float': case 'num': return typeof v === 'number'; case 'str': return typeof v === 'string'; case 'bool': return typeof v === 'boolean'; case 'null': return v == null; case 'any': return true; }
        if (/\[\]$/.test(t)) return Array.isArray(v);
        return false;
      },
      iter: function (x) {
        if (x == null) throw new RunError('Can\'t loop over null');
        if (typeof x === 'string' || Array.isArray(x) || typeof x[Symbol.iterator] === 'function') return x;
        if (typeof x === 'object') return Object.keys(x);
        throw new RunError('Can\'t loop over ' + show(x));
      },
      entries: function (x) { if (Array.isArray(x) || typeof x === 'string') return Array.from(x).map(function (v, i) { return [i, v]; }); return Object.keys(x).map(function (k) { return [k, x[k]]; }); },
      make: function (Cls, args) { return new Cls(...args); },
      use: function (url) { if (/^hs:/.test(url)) return Promise.resolve(STD[url.slice(3)]); return import(url).then(function (m) { return m && m.default !== undefined && Object.keys(m).length === 1 ? m.default : m; }); },
      // Helvetic Script 2 commands: /cls and /color
      cls: function () { if (opts.cls) opts.cls(); },
      color: function (c) { var name = String(c).toLowerCase().trim(); if (COLORS.indexOf(name) < 0) throw new RunError('/color doesn\'t know "' + c + '". Try: ' + COLORS.join(', ')); if (opts.color) opts.color(name === 'grey' ? 'gray' : name); },
      // list and text helpers with nicer names
      remove: function (list, v) { var i = list.findIndex(function (x) { return eq(x, v); }); if (i < 0) return false; list.splice(i, 1); return true; },
      first: function (list) { return list.length ? list[0] : null; },
      last: function (list) { return list.length ? list[list.length - 1] : null; },
      pick: function (list) { return list.length ? list[Math.floor(Math.random() * list.length)] : null; },
      shuffle: function (list) { var a = list.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; },
      sum: function (list) { return list.reduce(function (a, b) { return a + b; }, 0); },
      toInt: function (s) { return rt.int(s); },
      toFloat: function (s) { return rt.float(s); },
      // loops: keep the page responsive, and stop runaway loops
      tick: function () {
        if (stopped) throw new RunError('Stopped');
        if (++loops % 2000 === 0 && Date.now() - lastYield > 40) { lastYield = Date.now(); return new Promise(function (ok) { setTimeout(ok, 0); }); }
        return undefined;
      },
      guard: function () {
        if (stopped) throw new RunError('Stopped');
        if (++guardCount % 100000 === 0) {
          if (Date.now() - guardStart > 4000) throw new RunError('This loop has been running for a long time and never stops', null);
        }
      },
      resetGuard: function () { guardCount = 0; guardStart = Date.now(); },
      // events
      on: function (name, args, fn, owner) { (handlers[name] = handlers[name] || []).push({ args: args, fn: fn, owner: owner }); if (opts.onHandler) opts.onHandler(name, args, fn, owner); },
      every: function (secs, fn) { var busy = false; var t = setInterval(function () { if (stopped || busy) return; busy = true; rt.call(fn, []).then(function () { busy = false; }); }, Math.max(16, secs * 1000)); timers.push(t); },
      after: function (secs, fn) { var t = setTimeout(function () { if (!stopped) rt.call(fn, []); }, Math.max(0, secs * 1000)); timers.push(t); },
      handlers: handlers,
      fire: function (name, test, args) {
        var list = handlers[name] || [];
        return Promise.all(list.filter(function (h) { return !test || test(h.args, h.owner); }).map(function (h) { return rt.call(h.fn, args || []); }));
      },
      call: function (fn, args) {
        rt.resetGuard();
        return Promise.resolve().then(function () { return fn.apply(null, args); }).catch(rt.report);
      },
      report: function (e) { if (stopped && e && e.message === 'Stopped') return; if (opts.onError) opts.onError(e); else console.error(e); },
      stop: function () { stopped = true; timers.forEach(function (t) { clearTimeout(t); clearInterval(t); }); timers = []; },
      get stopped() { return stopped; }
    };
    return rt;
  }

  // Turn a JavaScript error into a Helvetic Script line number using the compiler's line map.
  function errorLine(e, lineMap, offset) {
    if (e && e.line) return e.line;
    var stack = (e && e.stack) || '';
    var m = /run32-program\.js:(\d+):\d+/.exec(stack) || /<anonymous>:(\d+):\d+/.exec(stack);
    if (!m) return 0;
    var n = +m[1] - (offset || 0) - 1;
    for (var i = Math.min(n, lineMap.length - 1); i >= 0; i--) if (lineMap[i]) return lineMap[i];
    return 0;
  }

  function friendly(e) {
    var msg = (e && e.message) || String(e);
    if (e && e.run32) return msg;
    var m;
    if ((m = /Cannot read properties of (null|undefined) \(reading '([^']+)'\)/.exec(msg))) return 'Something is null, so it has no "' + m[2] + '"';
    if ((m = /(\w+) is not a function/.exec(msg))) return '"' + m[1] + '" is not a function';
    if ((m = /(\w+) is not defined/.exec(msg))) return '"' + m[1] + '" doesn\'t exist';
    if (/Maximum call stack/.test(msg)) return 'A function keeps calling itself and never stops';
    return msg;
  }

  function run(source, opts) {
    opts = opts || {};
    var res = Run32.compile(source, { globals: opts.globals, selfType: opts.selfType, version: opts.version });
    if (!res.ok) return { ok: false, errors: res.errors, warnings: res.warnings, done: Promise.resolve(), version: res.version };
    var rt = makeRuntime({
      print: opts.print, api: opts.api, self: opts.self, ask: opts.ask, onHandler: opts.onHandler, cls: opts.cls, color: opts.color,
      onError: function (e) { if (opts.onError) opts.onError({ message: friendly(e), line: errorLine(e, res.lineMap, 2) }); }
    });
    var program;
    try { program = new Function(res.js + '\n//# sourceURL=run32-program.js')(); }
    catch (e) { return { ok: false, errors: [{ line: 0, col: 0, message: 'Internal error: ' + e.message, hint: '' }], warnings: [], done: Promise.resolve() }; }
    var done = program(rt).catch(function (e) { rt.report(e); });
    return { ok: true, errors: [], warnings: res.warnings, rt: rt, done: done, js: res.js, version: res.version };
  }

  Run32.makeRuntime = makeRuntime;
  Run32.run = run;
  Run32.show = show;
  if (typeof module !== 'undefined' && module.exports) module.exports = Run32;
})(typeof window !== 'undefined' ? window : this);
