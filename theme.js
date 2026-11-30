// Dark mode for Stick Hubs. Loads early (in <head>) so pages don't flash white.
// Remembers your choice; if you never chose, it follows your computer's light/dark setting.
(function () {
  var KEY = 'stick-hubs-theme';
  var root = document.documentElement;
  function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function system() { return window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; }
  function current() { return saved() || system(); }
  function apply(t) { root.setAttribute('data-theme', t); root.style.colorScheme = t; }
  apply(current());
  if (window.matchMedia) {
    var mq = matchMedia('(prefers-color-scheme: dark)');
    var follow = function () { if (!saved()) { apply(system()); paint(); startScanning(); } };
    if (mq.addEventListener) mq.addEventListener('change', follow); else if (mq.addListener) mq.addListener(follow);
  }

  // Pages have their own styles too. In dark mode, find boxes that are still light and text that is still
  // dark, and mark them so classic.css can darken them.
  function rgb(str) {
    var m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/.exec(str || '');
    return m ? [+m[1], +m[2], +m[3], m[4] == null ? 1 : +m[4]] : null;
  }
  function lum(c) { return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255; }
  function lightBg(cs) {
    var img = cs.backgroundImage;
    if (img && img !== 'none') {
      if (img.indexOf('gradient') < 0) return false;
      var stops = img.match(/rgba?\([^)]*\)/g) || [];
      return stops.length > 0 && stops.every(function (x) { var c = rgb(x); return c && (c[3] < 0.15 || lum(c) > 0.8); }) && stops.some(function (x) { var c = rgb(x); return c[3] >= 0.15; });
    }
    var c = rgb(cs.backgroundColor);
    return !!c && c[3] > 0.5 && lum(c) > 0.8;
  }
  var SKIP = /^(IMG|SVG|CANVAS|VIDEO|IFRAME|PICTURE|svg|path|circle|rect|g|BR|SCRIPT|STYLE|OPTION)$/;
  function scan(rootEl) {
    if (root.getAttribute('data-theme') !== 'dark' || !rootEl || !rootEl.querySelectorAll) return;
    var list = [rootEl].concat(Array.prototype.slice.call(rootEl.querySelectorAll('*')));
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (SKIP.test(el.nodeName) || el.closest('svg, .no-dark, [class*="swatch"]')) continue;
      var cs = getComputedStyle(el);
      if (!el.classList.contains('dk-surface') && lightBg(cs)) el.classList.add('dk-surface');
      var c = rgb(cs.color);
      if (c && !el.classList.contains('dk-text') && !el.classList.contains('dk-blue') && lum(c) < 0.42) {
        el.classList.add(c[2] > c[0] + 40 ? 'dk-blue' : 'dk-text');
      }
    }
  }
  var pending = [], timer = null;
  function later(node) {
    pending.push(node);
    if (timer) return;
    timer = setTimeout(function () { timer = null; var p = pending; pending = []; p.forEach(scan); }, 60);
  }
  function startScanning() {
    var page = document.querySelectorAll('.sm-page, .sm-side, main, body > section');
    if (!page.length) page = [document.body];
    Array.prototype.forEach.call(page, function (el) { scan(el); });
    if (window.MutationObserver && !startScanning.mo) {
      startScanning.mo = new MutationObserver(function (muts) {
        if (root.getAttribute('data-theme') !== 'dark') return;
        muts.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1) later(n); }); });
      });
      startScanning.mo.observe(document.body, { childList: true, subtree: true });
    }
  }
  var btn;
  function paint() {
    if (!btn) return;
    var dark = root.getAttribute('data-theme') === 'dark';
    btn.innerHTML = dark ? '☀️' : '🌙';
    btn.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
    btn.setAttribute('aria-label', btn.title);
  }
  function place() {
    var side = document.querySelector('.sm-side');
    if (!side || side.querySelector('.sm-theme')) return;
    btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sm-theme';
    btn.addEventListener('click', function () {
      var t = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(KEY, t); } catch (e) { /* private mode */ }
      root.classList.add('theme-anim');
      apply(t); paint();
      if (t === 'dark') { startScanning(); if (window.SH && SH.claimBadge) SH.claimBadge('dark-side'); }
      setTimeout(function () { root.classList.remove('theme-anim'); }, 400);
    });
    var lang = side.querySelector('.sm-lang');
    if (lang) side.insertBefore(btn, lang); else side.appendChild(btn);
    paint();
  }
  window.StickTheme = { set: function (t) { try { localStorage.setItem(KEY, t); } catch (e) {} apply(t); paint(); }, get: current };
  function ready() { place(); setTimeout(place, 300); startScanning(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready);
  else ready();
  window.addEventListener('load', function () { if (root.getAttribute('data-theme') === 'dark') startScanning(); });
  // the language box may be added after us: keep the moon button just before it
  setTimeout(function () {
    var side = document.querySelector('.sm-side'), lang = side && side.querySelector('.sm-lang');
    if (btn && lang && btn.nextSibling !== lang) side.insertBefore(btn, lang);
  }, 800);
})();
