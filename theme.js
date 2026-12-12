// Looks for Stick Hubs. Everyone sees Modern Orange (clean, Forgejo style) unless they pick another look.
// Signed-out visitors always see Modern Orange.
// Signed-in people can pick a look in Your account → Appearance: Light, Dark and Minimalist (GitHub style) are free; Windows XP style looks
// (Luna Blue, Olive Green, Silver), Royale and Classic are bought with XP in the Catalog. Loads early (in <head>) so pages don't flash.
(function () {
  var KEY = 'stick-hubs-theme';
  var SKINS = ['orange', 'github', 'luna', 'olive', 'silver', 'royale', 'classic'];
  var FREE = ['orange', 'github']; // free for everyone (Modern Orange is the default)
  var LINE = ['orange', 'github']; // looks that use simple line icons
  var LOOKS = ['light', 'dark'].concat(SKINS);
  var root = document.documentElement;
  function signedIn() { try { return !!localStorage.getItem('stick-hubs-session'); } catch (e) { return false; } }
  // Dec 2026: Modern Orange became the default. A look saved as the old default (Aero, "light") moves to it once;
  // anyone who wants Aero back picks it again in Your account → Appearance, and it stays.
  try { if (!localStorage.getItem('stick-hubs-look-v2')) { if (localStorage.getItem(KEY) === 'light') localStorage.removeItem(KEY); localStorage.setItem('stick-hubs-look-v2', '1'); } } catch (e) { /* private mode */ }
  function saved() { try { var v = localStorage.getItem(KEY); return LOOKS.indexOf(v) >= 0 ? v : null; } catch (e) { return null; } }
  // XP looks (everything but Light and Dark) come from the Catalog: only show the ones you own
  function xp() { try { return JSON.parse(localStorage.getItem('stick-hubs-xp') || 'null'); } catch (e) { return null; } }
  function owns(look) { if (FREE.indexOf(look) >= 0) return true; var c = xp(); return !!(c && c.owned && c.owned.indexOf('look-' + look) >= 0); }
  function current() {
    if (!signedIn()) return 'orange';
    var c = xp(), look = saved() || (c && c.equipped && c.equipped.look ? c.equipped.look.replace('look-', '') : 'orange');
    return SKINS.indexOf(look) >= 0 && !owns(look) ? 'orange' : look;
  }
  function apply(look) {
    var t = look === 'dark' ? 'dark' : 'light';
    root.setAttribute('data-theme', t); root.style.colorScheme = t;
    if (SKINS.indexOf(look) >= 0) root.setAttribute('data-skin', look); else root.removeAttribute('data-skin');
  }
  apply(current());
  function paint() { /* no switch button any more: the look is picked in account settings */ }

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

  // Modern looks (Modern Orange, Minimalist): pages have their own glossy buttons and panels. Find the ones still drawn
  // with a gradient and make them flat: light panels turn white, coloured buttons get one solid colour (blue ones
  // turn orange in Modern Orange). Big pictures and game screens are left alone.
  function flatten(rootEl) {
    var skin = root.getAttribute('data-skin');
    if (!/^(orange|github)$/.test(skin || '') || !rootEl || !rootEl.querySelectorAll) return;
    var list = [rootEl].concat(Array.prototype.slice.call(rootEl.querySelectorAll('*')));
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (el.classList && el.classList.contains('mo-flat')) continue;
      if (SKIP.test(el.nodeName) || el.closest('svg, .no-flat, .look, .lv-card .scr, [class*="swatch"], .cat-card .pv, .ek-home')) continue;
      var cs = getComputedStyle(el), img = cs.backgroundImage;
      if (!img || img.indexOf('linear-gradient') < 0 || img.indexOf('url(') >= 0) continue;
      var r = el.getBoundingClientRect();
      if (r.width > 420 && r.height > 160) continue; // big decorative areas stay
      var stops = (img.match(/rgba?\([^)]*\)/g) || []).map(rgb).filter(function (c) { return c && c[3] > 0.15; });
      if (!stops.length) continue;
      var light = stops.every(function (c) { return lum(c) > 0.78; });
      var mid = stops[Math.floor(stops.length / 2)];
      var col;
      if (light) col = '#ffffff';
      else {
        var blue = mid[2] > mid[0] + 40 && mid[2] > mid[1];
        col = skin === 'orange' && blue ? '#c2410c' : skin === 'github' && blue ? '#1f883d' : 'rgb(' + Math.round(mid[0]) + ',' + Math.round(mid[1]) + ',' + Math.round(mid[2]) + ')';
      }
      el.classList.add('mo-flat');
      el.style.setProperty('background-image', 'none', 'important');
      el.style.setProperty('background-color', col, 'important');
      el.style.setProperty('box-shadow', 'none', 'important');
      if (light) {
        el.style.setProperty('border-color', '#d0d7de', 'important');
        var tc = rgb(cs.color);
        if (tc && lum(tc) > 0.6) el.style.setProperty('color', '#1f2328', 'important');
      }
    }
  }
  var fpending = [], ftimer = null;
  function startFlatten() {
    if (!/^(orange|github)$/.test(root.getAttribute('data-skin') || '')) return;
    var page = document.querySelectorAll('.sm-page, main, body > section, body > div');
    if (!page.length) page = [document.body];
    Array.prototype.forEach.call(page, function (el) { flatten(el); });
    if (window.MutationObserver && !startFlatten.mo) {
      startFlatten.mo = new MutationObserver(function (muts) {
        muts.forEach(function (m) {
          if (m.type === 'attributes') {
            // a button changed state (like a tab becoming active): draw it again from its new style
            var el = m.target;
            var strip = function (s) { return String(s || '').replace(/\bmo-flat\b/g, '').replace(/\s+/g, ' ').trim(); };
            if (strip(m.oldValue) === strip(el.getAttribute('class'))) return; // only our own mark changed
            if (el.classList && el.classList.contains('mo-flat')) {
              el.classList.remove('mo-flat');
              ['background-image', 'background-color', 'box-shadow', 'border-color', 'color'].forEach(function (p) { el.style.removeProperty(p); });
              fpending.push(el);
            } else if (el.nodeType === 1) fpending.push(el);
            return;
          }
          Array.prototype.forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1) fpending.push(n); });
        });
        if (ftimer) return;
        ftimer = setTimeout(function () { ftimer = null; var p = fpending; fpending = []; p.forEach(flatten); }, 80);
      });
      startFlatten.mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['class'] });
    }
  }
  window.StickTheme = {
    looks: LOOKS,
    skins: SKINS,
    owns: function (look) { return SKINS.indexOf(look) < 0 || owns(look); },
    get: current,
    signedIn: signedIn,
    set: function (look) {
      if (LOOKS.indexOf(look) < 0) return;
      try { localStorage.setItem(KEY, look); } catch (e) { /* private mode */ }
      root.classList.add('theme-anim');
      var lineBefore = LINE.indexOf(root.getAttribute('data-skin')) >= 0;
      apply(current());
      // icons are drawn once per page: switching between glossy and line icons needs a fresh page
      if (lineBefore !== (LINE.indexOf(root.getAttribute('data-skin')) >= 0)) { setTimeout(function () { location.reload(); }, 150); return; }
      if (look === 'dark') { startScanning(); if (window.SH && SH.claimBadge) SH.claimBadge('dark-side'); }
      setTimeout(function () { root.classList.remove('theme-anim'); }, 400);
    },
    refresh: function () { apply(current()); if (root.getAttribute('data-theme') === 'dark') startScanning(); }
  };
  // signing in or out in another tab changes the look here too
  window.addEventListener('storage', function (e) { if (e.key === KEY || e.key === 'stick-hubs-session') StickTheme.refresh(); });
  function ready() { apply(current()); startScanning(); startFlatten(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready);
  else ready();
  window.addEventListener('load', function () { if (root.getAttribute('data-theme') === 'dark') startScanning(); startFlatten(); });
})();
