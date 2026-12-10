/* Svizra's script box.
   Svizra puts each web page with JavaScript into a locked, invisible box (a sandboxed frame with no
   access to Stick Hubs or your sign-in) and runs the page's scripts there. This file is put into that
   box first. It sends the page to Svizra whenever the scripts change it (Svizra then draws it itself),
   passes on your clicks and typing, and gives scripts safe stand-ins for storage, cookies and the
   network (everything goes through Svizra, only to websites Swiss trusts). */
(function () {
  'use strict';
  var parentWin = window.parent;
  var post = function (msg) { try { parentWin.postMessage(msg, '*'); } catch (e) { /* the window is gone */ } };

  // ---------------------------------------------------------------- storage and cookies that live only in this box
  function MemoryStorage() { this._d = {}; }
  MemoryStorage.prototype = {
    get length() { return Object.keys(this._d).length; },
    key: function (i) { return Object.keys(this._d)[i] || null; },
    getItem: function (k) { k = String(k); return Object.prototype.hasOwnProperty.call(this._d, k) ? this._d[k] : null; },
    setItem: function (k, v) { this._d[String(k)] = String(v); },
    removeItem: function (k) { delete this._d[String(k)]; },
    clear: function () { this._d = {}; }
  };
  ['localStorage', 'sessionStorage'].forEach(function (name) {
    var ok = false;
    try { ok = !!window[name]; } catch (e) { ok = false; }
    if (!ok) { try { Object.defineProperty(window, name, {value: new MemoryStorage(), configurable: true}); } catch (e) { /* leave it */ } }
  });
  var jar = {};
  try {
    Object.defineProperty(document, 'cookie', {
      configurable: true,
      get: function () { return Object.keys(jar).map(function (k) { return k + '=' + jar[k]; }).join('; '); },
      set: function (v) {
        var first = String(v).split(';')[0];
        var at = first.indexOf('=');
        if (at > 0) jar[first.slice(0, at).trim()] = first.slice(at + 1).trim();
      }
    });
  } catch (e) { /* leave it */ }

  // ---------------------------------------------------------------- pop-ups become notes in Svizra
  window.alert = function (t) { post({svz: 'alert', text: String(t).slice(0, 500)}); };
  window.confirm = function (t) { post({svz: 'alert', text: String(t).slice(0, 500)}); return false; };
  window.prompt = function () { return null; };
  window.open = function (u) { if (u) post({svz: 'go', url: absolute(u)}); return null; };
  window.print = function () {};

  function absolute(u) { try { return new URL(String(u), document.baseURI).href; } catch (e) { return ''; } }

  // ---------------------------------------------------------------- the network, through Svizra
  var waiting = {};
  var nextAsk = 1;
  function ask(url) {
    return new Promise(function (resolve) {
      var id = nextAsk++;
      waiting[id] = resolve;
      post({svz: 'fetch', id: id, url: url});
      setTimeout(function () { if (waiting[id]) { delete waiting[id]; resolve({ok: false, status: 0, text: '', type: ''}); } }, 20000);
    });
  }
  var realFetch = window.fetch;
  window.fetch = function (input, init) {
    var url = absolute(typeof input === 'string' ? input : (input && input.url) || String(input));
    var method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    if (method !== 'GET' && method !== 'HEAD') return Promise.reject(new TypeError('Svizra only reads pages, it doesn\'t send them.'));
    if (url.indexOf('data:') === 0 || url.indexOf('blob:') === 0) return realFetch.apply(window, arguments);
    return ask(url).then(function (r) {
      if (!r.ok) throw new TypeError('Svizra couldn\'t load ' + url);
      return new Response(r.text, {status: r.status || 200, headers: {'content-type': r.type || 'text/plain'}});
    });
  };
  function SvzXHR() {
    this.readyState = 0; this.status = 0; this.statusText = ''; this.responseText = ''; this.response = '';
    this.responseType = ''; this.responseURL = ''; this.timeout = 0; this.withCredentials = false;
    this._h = {}; this._type = '';
    this.onreadystatechange = null; this.onload = null; this.onerror = null; this.onloadend = null; this.ontimeout = null; this.onabort = null;
    this.upload = {addEventListener: function () {}};
  }
  SvzXHR.UNSENT = 0; SvzXHR.OPENED = 1; SvzXHR.HEADERS_RECEIVED = 2; SvzXHR.LOADING = 3; SvzXHR.DONE = 4;
  SvzXHR.prototype = {
    open: function (method, url) { this._m = String(method).toUpperCase(); this._u = absolute(url); this.readyState = 1; this._fire('readystatechange'); },
    setRequestHeader: function () {},
    overrideMimeType: function () {},
    getResponseHeader: function (n) { return String(n).toLowerCase() === 'content-type' ? this._type : null; },
    getAllResponseHeaders: function () { return this._type ? 'content-type: ' + this._type + '\r\n' : ''; },
    abort: function () { this._aborted = true; this._fire('abort'); },
    addEventListener: function (t, f) { (this._h[t] = this._h[t] || []).push(f); },
    removeEventListener: function (t, f) { var l = this._h[t] || []; var i = l.indexOf(f); if (i >= 0) l.splice(i, 1); },
    _fire: function (t) {
      var ev = {type: t, target: this, currentTarget: this};
      try { if (typeof this['on' + t] === 'function') this['on' + t](ev); } catch (e) { setTimeout(function () { throw e; }); }
      (this._h[t] || []).slice().forEach(function (f) { try { f.call(this, ev); } catch (e) { setTimeout(function () { throw e; }); } }, this);
    },
    send: function () {
      var x = this;
      if (x._m !== 'GET' && x._m !== 'HEAD') { setTimeout(function () { x.readyState = 4; x._fire('readystatechange'); x._fire('error'); x._fire('loadend'); }); return; }
      ask(x._u).then(function (r) {
        if (x._aborted) return;
        x.status = r.ok ? (r.status || 200) : 0; x.statusText = r.ok ? 'OK' : ''; x._type = r.type || '';
        x.responseURL = x._u; x.responseText = r.text || '';
        x.response = x.responseText;
        if (x.responseType === 'json') { try { x.response = JSON.parse(x.responseText); } catch (e) { x.response = null; } }
        x.readyState = 4;
        x._fire('readystatechange');
        x._fire(r.ok ? 'load' : 'error');
        x._fire('loadend');
      });
    }
  };
  window.XMLHttpRequest = SvzXHR;
  try { navigator.sendBeacon = function () { return true; }; } catch (e) { /* leave it */ }
  window.WebSocket = function () { throw new Error('Svizra doesn\'t open live connections.'); };
  window.EventSource = function () { throw new Error('Svizra doesn\'t open live connections.'); };

  // ---------------------------------------------------------------- scripts that try to go to another page
  if (window.navigation && window.navigation.addEventListener) {
    window.navigation.addEventListener('navigate', function (e) {
      var u = e.destination && e.destination.url;
      if (!u || u.indexOf('about:') === 0 || u.indexOf('javascript:') === 0) return;
      if (e.hashChange) { post({svz: 'hash', url: u}); return; }
      if (e.cancelable) e.preventDefault();
      post({svz: 'go', url: u});
    });
  }

  // ---------------------------------------------------------------- sending the page to Svizra
  var byId = new Map();
  var next = 1;
  function label(root) {
    if (!root || !root.querySelectorAll) return;
    var all = root.querySelectorAll('*');
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      var id = el.getAttribute('data-svz-id');
      if (!id || byId.get(+id) !== el) {
        id = next++;
        el.setAttribute('data-svz-id', id);
        byId.set(id, el);
      }
      // what's typed and ticked lives in properties, not in the page's markup
      var tag = el.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        var type = (el.type || '').toLowerCase();
        if (type === 'checkbox' || type === 'radio') setQuiet(el, 'data-svz-checked', el.checked ? '1' : '0');
        else if (type !== 'password' && type !== 'file') setQuiet(el, 'data-svz-value', String(el.value).slice(0, 2000));
      }
    }
  }
  function setQuiet(el, name, v) { if (el.getAttribute(name) !== v) el.setAttribute(name, v); }

  var lastSent = '';
  var timer = 0;
  var lastTime = 0;
  var sending = false;
  function send() {
    timer = 0;
    sending = true;
    try {
      label(document.documentElement);
      var html = '<!doctype html>' + document.documentElement.outerHTML;
      // styles that scripts add with insertRule live only in the style sheet, not in the page
      var extra = [];
      var sheets = document.styleSheets;
      for (var i = 0; i < sheets.length; i++) {
        var sh = sheets[i];
        var owner = sh.ownerNode;
        if (!owner || owner.tagName !== 'STYLE') continue;
        var rules;
        try { rules = sh.cssRules; } catch (e) { continue; }
        if (!rules || !rules.length) continue;
        // only sheets filled by insertRule (their text is empty or much shorter than their rules):
        // the rest are already in the page as written
        var text = (owner.textContent || '').trim();
        var parts = [];
        for (var j = 0; j < rules.length && j < 4000; j++) parts.push(rules[j].cssText);
        var joined = parts.join('\n');
        if (text.length === 0 || joined.length > text.length * 3) extra.push(joined);
      }
      var whole = html + '\u0000' + extra.join('\n');
      if (whole !== lastSent) {
        lastSent = whole;
        post({svz: 'dom', html: html, css: extra, title: document.title});
      }
    } catch (e) {
      post({svz: 'log', text: 'Svizra script box: ' + (e && e.message)});
    }
    lastTime = Date.now();
    sending = false;
  }
  function soon() {
    if (timer || sending) return;
    var wait = Math.max(180, 450 - (Date.now() - lastTime));
    timer = setTimeout(send, wait);
  }
  new MutationObserver(function () { if (!sending) soon(); }).observe(document, {subtree: true, childList: true, attributes: true, characterData: true});
  document.addEventListener('DOMContentLoaded', soon);
  window.addEventListener('load', function () { soon(); setTimeout(soon, 1200); });

  // ---------------------------------------------------------------- what you do in Svizra, passed to the page
  // (the page decides first; Svizra follows links and sends forms itself unless the page stopped it)
  var current = null;
  function watch(e) {
    if (e === current) {
      e.__svzPrevented = e.defaultPrevented;
      e.preventDefault();
    }
  }
  window.addEventListener('click', watch, false);
  window.addEventListener('submit', watch, false);
  window.addEventListener('message', function (ev) {
    if (ev.source !== parentWin) return;
    var m = ev.data;
    if (!m || typeof m !== 'object' || typeof m.svz !== 'string') return;
    if (m.svz === 'fetched') {
      var done = waiting[m.id];
      if (done) { delete waiting[m.id]; done(m); }
      return;
    }
    var el = byId.get(+m.id);
    var reply = {svz: 'done', ask: m.ask, prevented: false, changed: false};
    if (el && el.isConnected) {
      var before = lastSent;
      if (m.svz === 'click') {
        var opts = {bubbles: true, cancelable: true, view: window, clientX: +m.x || 0, clientY: +m.y || 0, button: 0};
        try { el.dispatchEvent(new PointerEvent('pointerdown', opts)); } catch (e) { /* old browser */ }
        el.dispatchEvent(new MouseEvent('mousedown', opts));
        try { if (el.focus) el.focus(); } catch (e) { /* not focusable */ }
        try { el.dispatchEvent(new PointerEvent('pointerup', opts)); } catch (e) { /* old browser */ }
        el.dispatchEvent(new MouseEvent('mouseup', opts));
        var click = new MouseEvent('click', opts);
        current = click;
        el.dispatchEvent(click);
        current = null;
        reply.prevented = click.__svzPrevented === true;
      } else if (m.svz === 'input') {
        el.value = String(m.value);
        el.dispatchEvent(new Event('input', {bubbles: true}));
        el.dispatchEvent(new Event('change', {bubbles: true}));
      } else if (m.svz === 'check') {
        el.checked = !!m.value;
        el.dispatchEvent(new Event('input', {bubbles: true}));
        el.dispatchEvent(new Event('change', {bubbles: true}));
      } else if (m.svz === 'key') {
        var k = {key: String(m.key), bubbles: true, cancelable: true};
        el.dispatchEvent(new KeyboardEvent('keydown', k));
        el.dispatchEvent(new KeyboardEvent('keyup', k));
      } else if (m.svz === 'submit') {
        var form = el.tagName === 'FORM' ? el : el.form;
        if (form) {
          var sub = new Event('submit', {bubbles: true, cancelable: true});
          current = sub;
          form.dispatchEvent(sub);
          current = null;
          reply.prevented = sub.__svzPrevented === true;
        }
      }
      // let the page react, then send its changes straight away
      setTimeout(function () {
        if (timer) { clearTimeout(timer); timer = 0; }
        send();
        reply.changed = lastSent !== before;
        post(reply);
      }, 60);
      return;
    }
    post(reply);
  });
  post({svz: 'hello'});
})();
