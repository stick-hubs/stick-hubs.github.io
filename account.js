// Stick Hubs accounts (sign in with GitHub). Shared by every page: shows the account button in the header
// and gives pages window.SH to talk to the Stick Hubs server.
(function () {
  var SESSION_KEY = 'stick-hubs-session';
  // Windows 7 style icons (no emoji): w7icons.js draws them; until it loads, <i data-w7> stands in
  if (!window.W7 && !document.querySelector('script[src$="w7icons.js"]')) {
    var w7s = document.createElement('script'); w7s.src = 'w7icons.js'; w7s.async = true; document.head.appendChild(w7s);
  }
  function ico(name, size) { return window.W7 ? W7.svg(name, size || 16) : '<i data-w7="' + name + '" data-size="' + (size || 16) + '"></i>'; }
  var CACHE_KEY = 'stick-hubs-account';
  var configPromise = null;

  function readJson(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } }
  function write(key, value) { try { if (value == null) localStorage.removeItem(key); else localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value)); } catch (e) {} }

  // A fresh sign-in comes back as #session=... on the page we started from.
  var m = /[#&]session=([a-z0-9]{20,80})/i.exec(location.hash);
  if (m) {
    write(SESSION_KEY, m[1]);
    history.replaceState(null, '', location.pathname + location.search);
  }

  var SH = window.SH = {
    banners: {
      sky: 'linear-gradient(160deg, #5fb4f0 0%, #b9e2ff 60%, #e9f6ff 100%)',
      sunset: 'linear-gradient(160deg, #3a2a6b 0%, #e0706b 60%, #ffd08a 100%)',
      night: 'linear-gradient(160deg, #0b1030 0%, #27346b 70%, #5a4a9b 100%)',
      forest: 'linear-gradient(160deg, #1f5a2a 0%, #4caf50 60%, #c5e8a5 100%)',
      lava: 'linear-gradient(160deg, #3a0d0d 0%, #b8320f 55%, #ffb02e 100%)',
      ocean: 'linear-gradient(160deg, #06314f 0%, #1e88e5 60%, #8fe0f0 100%)'
    },
    accents: ['#2a6ab8', '#2f9a2a', '#e53935', '#fb8c00', '#8e24aa', '#00897b', '#f6b93b', '#455a64'],
    server: function () {
      if (!configPromise) {
        configPromise = fetch('lab/duo-config.json', {cache: 'no-cache'})
          .then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
          .then(function (c) { return c.serverUrl ? c.serverUrl.replace(/\/$/, '') : null; });
      }
      return configPromise;
    },
    session: function () { try { return localStorage.getItem(SESSION_KEY); } catch (e) { return null; } },
    cached: function () { return SH.session() ? readJson(CACHE_KEY) : null; },
    // fetch to the server, with the session if signed in
    api: function (path, options) {
      options = options || {};
      return SH.server().then(function (server) {
        if (!server) throw new Error('Accounts aren\'t switched on yet.');
        var headers = options.headers || {};
        var token = SH.session();
        if (token) headers.authorization = 'Bearer ' + token;
        return fetch(server + path, {method: options.method || 'GET', headers: headers, body: options.body})
          .then(function (r) {
            return r.json().catch(function () { return {}; }).then(function (body) {
              if (r.status === 401) { write(SESSION_KEY, null); write(CACHE_KEY, null); write('stick-hubs-xp', null); }
              if (!r.ok) throw new Error(body.error || ('Error ' + r.status));
              return body;
            });
          });
      });
    },
    me: function () {
      if (!SH.session()) return Promise.resolve(null);
      return SH.api('/me').then(function (body) { write(CACHE_KEY, body.profile); write(AGE_KEY, body.age || null); renderChip(); showTeen(); return body.profile; });
    },
    remember: function (profile) { write(CACHE_KEY, profile); renderChip(); },
    signIn: function () {
      SH.server().then(function (server) {
        if (!server) { alert('Accounts aren\'t switched on yet.'); return; }
        location.href = server + '/auth/login?return=' + encodeURIComponent(location.origin + location.pathname);
      });
    },
    signOut: function () {
      var done = function () { write(SESSION_KEY, null); write(CACHE_KEY, null); write('stick-hubs-xp', null); write(AGE_KEY, null); renderChip(); showTeen(); };
      return SH.api('/auth/logout', {method: 'POST'}).then(done, done);
    },
    claimBadge: function (id) {
      if (!SH.session()) return;
      var key = 'stick-hubs-badge-' + id;
      try { if (localStorage.getItem(key)) return; } catch (e) { return; }
      SH.api('/badges/claim', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ badge: id }) })
        .then(function () { try { localStorage.setItem(key, '1'); } catch (e) {} }).catch(function () {});
    },
    accountsOn: function () {
      return SH.server().then(function (server) {
        if (!server) return false;
        return fetch(server + '/auth/status').then(function (r) { return r.json(); })
          .then(function (b) { return !!b.accounts; }).catch(function () { return false; });
      });
    }
  };

  function renderChip() {
    var side = document.querySelector('.sm-side');
    if (!side) return;
    var chip = side.querySelector('.sm-account:not(.sm-friends):not(.sm-bell-btn):not(.sm-settings)');
    if (!chip) {
      chip = document.createElement('a');
      chip.className = 'sm-account';
      // keep the language switcher last, to the right of the account button
      side.insertBefore(chip, side.querySelector('.sm-lang'));
    }
    chip.textContent = '';
    var profile = SH.cached();
    chip.href = 'account.html';
    if (profile) {
      var img = document.createElement('img');
      img.alt = '';
      img.src = profile.avatar || 'icon-192.png';
      img.onerror = function () { img.src = 'icon-192.png'; };
      chip.appendChild(img);
      chip.appendChild(document.createTextNode(profile.displayName || profile.login));
      chip.title = 'Your Stick Hubs account';
      chip.style.setProperty('--acc', profile.accent || '#2a6ab8');
    } else {
      chip.appendChild(document.createTextNode('Sign in'));
      chip.title = 'Sign in with your Skyclouds email or GitHub';
    }
    chip.hidden = false;
    // a gear button next to it opens Settings (Appearance) when signed in
    var gear = side.querySelector('.sm-settings');
    if (profile && !gear) {
      gear = document.createElement('a');
      gear.className = 'sm-account sm-settings';
      gear.href = 'account.html#appearance';
      gear.title = 'Settings: change how Stick Hubs looks';
      gear.setAttribute('aria-label', gear.title);
      gear.innerHTML = ico('gear', 18);
      side.insertBefore(gear, chip);
    } else if (!profile && gear) gear.remove();
    renderFriends(!!profile);
    if (SH.renderXp) SH.renderXp();
  }

  // A "Friends" button next to the account button, with a red badge for new messages and requests.
  var friendsOn = true, badgeTimer = null;
  function renderFriends(signedIn) {
    var side = document.querySelector('.sm-side');
    if (!side) return;
    var link = side.querySelector('.sm-friends');
    if (!signedIn || !friendsOn) { if (link) link.remove(); var bl = side.querySelector('.sm-bell'); if (bl) bl.remove(); clearInterval(badgeTimer); badgeTimer = null; return; }
    if (!link) {
      link = document.createElement('a');
      link.className = 'sm-account sm-friends';
      link.href = 'friends.html';
      link.title = 'Friends and chat';
      link.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8.5" r="3.2" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M3 19 c0-4 3-6 6-6 s6 2 6 6" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="17" cy="9.5" r="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 13.5 c3 0 5 2 5 5" fill="none" stroke="currentColor" stroke-width="2"/></svg>Friends<b class="sm-badge" hidden></b>';
      var chip = side.querySelector('.sm-account:not(.sm-friends):not(.sm-bell-btn):not(.sm-settings)');
      side.insertBefore(link, chip);
    }
    if (!badgeTimer) {
      checkBadge();
      badgeTimer = setInterval(function () { if (!document.hidden) checkBadge(); }, 45000);
    }
  }
  function checkBadge() {
    SH.api('/chat/unread').then(function (r) {
      var badge = document.querySelector('.sm-friends .sm-badge');
      if (badge) {
        var n = (r.messages || 0) + (r.requests || 0);
        badge.textContent = n > 99 ? '99+' : n;
        badge.hidden = !n;
      }
      renderBell(r.notes || 0);
    }).catch(function (e) {
      if (/switched on|Not found/.test(e.message)) { friendsOn = false; renderFriends(false); }
    });
  }

  // ---- the notifications bell, next to Friends
  var bellOpen = false;
  function ago(t) {
    var s = Math.max(1, Math.round((Date.now() - t) / 1000));
    if (s < 60) return 'just now';
    if (s < 3600) return Math.round(s / 60) + ' min ago';
    if (s < 86400) return Math.round(s / 3600) + ' h ago';
    return Math.round(s / 86400) + ' d ago';
  }
  function escHtml(x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function renderBell(count) {
    var side = document.querySelector('.sm-side');
    if (!side) return;
    var bell = side.querySelector('.sm-bell');
    if (!bell) {
      bell = document.createElement('div');
      bell.className = 'sm-bell';
      bell.innerHTML = '<button type="button" class="sm-account sm-bell-btn" aria-label="Notifications" title="Notifications">' + ico('bell', 18) + '<b class="sm-badge" hidden></b></button>' +
        '<div class="sm-bell-panel" hidden><div class="sm-bell-head"><b>Notifications</b><span><button type="button" class="sm-bell-all">Mark all read</button> · <button type="button" class="sm-bell-clear">Clear</button></span></div><ul class="sm-bell-list"><li class="sm-bell-empty">Loading…</li></ul></div>';
      var friends = side.querySelector('.sm-friends');
      side.insertBefore(bell, friends || side.querySelector('.sm-account'));
      bell.querySelector('.sm-bell-btn').addEventListener('click', function (e) {
        e.stopPropagation();
        bellOpen = !bellOpen;
        bell.querySelector('.sm-bell-panel').hidden = !bellOpen;
        if (bellOpen) loadNotes();
      });
      bell.querySelector('.sm-bell-all').addEventListener('click', function () {
        SH.api('/notes/read', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).then(function () { loadNotes(); renderBell(0); });
      });
      bell.querySelector('.sm-bell-clear').addEventListener('click', function () {
        SH.api('/notes/clear', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).then(function () { loadNotes(); renderBell(0); });
      });
      bell.querySelector('.sm-bell-list').addEventListener('click', function (e) {
        var li = e.target.closest('[data-id]');
        if (!li) return;
        SH.api('/notes/read', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: +li.getAttribute('data-id') }) }).catch(function () {});
      });
      document.addEventListener('click', function (e) {
        if (bellOpen && !bell.contains(e.target)) { bellOpen = false; bell.querySelector('.sm-bell-panel').hidden = true; }
      });
    }
    var b = bell.querySelector('.sm-badge');
    b.textContent = count > 99 ? '99+' : count;
    b.hidden = !count;
  }
  function loadNotes() {
    var list = document.querySelector('.sm-bell-list');
    SH.api('/notes').then(function (r) {
      if (!r.notes.length) { list.innerHTML = '<li class="sm-bell-empty">No notifications yet. Friend requests, messages, badges and Web Store news show up here.</li>'; return; }
      list.innerHTML = r.notes.map(function (n) {
        var inner = '<span class="t">' + escHtml(n.text) + '</span><span class="w">' + ago(n.created) + '</span>';
        return '<li data-id="' + n.id + '" class="' + (n.unread ? 'unread' : '') + '">' + (n.link ? '<a href="' + escHtml(n.link) + '">' + inner + '</a>' : inner) + '</li>';
      }).join('');
      renderBell(r.unread);
    }).catch(function (e) { list.innerHTML = '<li class="sm-bell-empty">' + escHtml(e.message) + '</li>'; });
  }


  // ---------------------------------------------------------------- XP and the Catalog
  // Win a game = 5 XP (up to 10 wins a day), sign in each day = 1 XP. Spend XP in the Catalog.
  var XP_KEY = 'stick-hubs-xp';
  function keepXp(st) {
    if (st && typeof st.xp === 'number') write(XP_KEY, {xp: st.xp, infinite: !!st.infinite, total: st.total, owned: st.owned || [], equipped: st.equipped || {}, day: st.dailyClaimed ? today() : null});
    renderXp();
    if (window.StickTheme && StickTheme.refresh) StickTheme.refresh();
    try { window.dispatchEvent(new CustomEvent('stickhubs-xp', {detail: st})); } catch (e) {}
    return st;
  }
  function today() { return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10); }
  function post(path, body) { return SH.api(path, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(body || {})}); }
  SH.xpCached = function () { return SH.session() ? readJson(XP_KEY) : null; };
  SH.owns = function (item) { var c = SH.xpCached(); return !!(c && c.owned && c.owned.indexOf(item) >= 0); };
  SH.xp = function () { return SH.api('/xp').then(keepXp); };
  SH.buy = function (item) { return post('/catalog/buy', {item: item}).then(keepXp); };
  SH.equip = function (kind, item) { return post('/catalog/equip', {kind: kind, item: item || null}).then(keepXp); };
  SH.win = function (game) {
    if (!SH.session()) return Promise.resolve(null);
    return post('/xp/win', {game: String(game || 'a game')}).then(function (st) {
      keepXp(st);
      toast(st.got ? 'You won! +' + st.got + ' XP' : (st.message || ''), st.got ? 'trophy' : 'star');
      return st;
    });
  };
  // the name colours and profile frames people bought, for showing on profiles
  SH.xpLooks = function (logins) {
    return SH.server().then(function (server) {
      if (!server || !logins.length) return {};
      return fetch(server + '/xp/public?logins=' + encodeURIComponent(logins.join(','))).then(function (r) { return r.json(); })
        .then(function (b) { return b.people || {}; }).catch(function () { return {}; });
    });
  };
  function toast(text, icon) {
    if (!text) return;
    var t = document.createElement('div');
    t.className = 'sh-toast';
    t.innerHTML = (icon ? ico(icon, 20) + ' ' : '') + '<span></span>';
    t.lastChild.textContent = text;
    t.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:9999;padding:10px 18px;border-radius:10px;' +
      'background:linear-gradient(180deg,#fff7c9,#ffd84a);color:#4a3500;font:600 15px Segoe UI,Arial,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.25);' +
      'border:1px solid #c99a10;transition:opacity .4s;display:flex;align-items:center;gap:8px';
    document.body.appendChild(t);
    setTimeout(function () { t.style.opacity = '0'; }, 2600);
    setTimeout(function () { t.remove(); }, 3100);
  }
  SH.toast = toast;
  SH.renderXp = renderXp;
  function renderXp() {
    var chip = document.querySelector('.sm-side .sm-account:not(.sm-friends):not(.sm-bell-btn):not(.sm-settings)');
    if (!chip) return;
    var c = SH.xpCached();
    var b = chip.querySelector('.sm-xp');
    if (!c) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('span'); b.className = 'sm-xp'; b.style.cssText = 'display:inline-flex;align-items:center;gap:3px;margin-left:6px;padding:1px 7px;border-radius:9px;background:#ffd84a;color:#4a3500;font-size:12px;font-weight:700'; chip.appendChild(b); }
    b.innerHTML = ico('star', 13) + ' ' + (c.infinite ? '&infin;' : c.xp);
    b.title = c.infinite ? 'Endless XP: everything in the Catalog is free for you' : c.xp + ' XP to spend in the Catalog';
  }
  function dailyXp() {
    var c = SH.xpCached();
    if (c && c.day === today()) { renderXp(); return; }
    post('/xp/daily').then(function (st) {
      keepXp(st);
      if (st.got) toast('+' + st.got + ' XP for coming back today!', 'star');
    }).catch(function () {});
  }
  // games played on a Stick Hubs page can tell us they were won
  window.addEventListener('stickhubs-win', function (e) { SH.win(e.detail && e.detail.game); });
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'stickhubs-win') return;
    SH.win(e.data.game);
  });

  // ---------------------------------------------------------------- age (asked once, the first time you sign in)
  // Only the birth month and year are kept. Twitch is 13+, so its link only shows for people 13 and older.
  var AGE_KEY = 'stick-hubs-age';
  SH.age = function () { return SH.session() ? readJson(AGE_KEY) : null; };
  function showTeen() {
    var a = SH.age();
    document.documentElement.classList.toggle('sh-teen', !!(a && a.teen));
  }
  showTeen();
  function askAge() {
    var a = SH.age();
    if (!SH.session() || !a || a.set || document.getElementById('sh-age')) return;
    var months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    var y = new Date().getFullYear(), years = '';
    for (var i = y - 3; i >= y - 90; i--) years += '<option>' + i + '</option>';
    var box = document.createElement('div');
    box.id = 'sh-age';
    box.style.cssText = 'position:fixed;inset:0;z-index:10000;background:rgba(10,20,40,.6);display:flex;align-items:center;justify-content:center;padding:16px';
    box.innerHTML = '<div role="dialog" aria-modal="true" aria-labelledby="sh-age-h" style="width:100%;max-width:400px;background:linear-gradient(180deg,#fff,#eaf3fd);color:#1f2d3d;border:1px solid #7fa6d3;border-radius:12px;box-shadow:0 18px 50px rgba(0,0,0,.45);overflow:hidden;font:15px/1.5 Segoe UI,Tahoma,sans-serif">' +
      '<div style="background:linear-gradient(180deg,#5fa2e6,#2a6ab8 50%,#1d5fa8 51%,#2f78c8);color:#fff;font-weight:700;padding:9px 14px;display:flex;align-items:center;gap:8px">' + ico('user', 20) + '<span id="sh-age-h">One quick question</span></div>' +
      '<div style="padding:18px 20px 20px"><p style="margin:0 0 12px">When were you born? Stick Hubs uses this to keep things right for your age. Only the month and year are saved, and you can only set it once.</p>' +
      '<div style="display:flex;gap:8px"><select id="sh-age-m" style="flex:1.4;padding:8px;border:1px solid #9fb3c9;border-radius:6px;font:inherit"><option value="">Month</option>' +
      months.map(function (m, i) { return '<option value="' + (i + 1) + '">' + m + '</option>'; }).join('') + '</select>' +
      '<select id="sh-age-y" style="flex:1;padding:8px;border:1px solid #9fb3c9;border-radius:6px;font:inherit"><option value="">Year</option>' + years + '</select></div>' +
      '<p id="sh-age-err" style="margin:10px 0 0;color:#c8322c;font-weight:700;min-height:1.2em"></p>' +
      '<button type="button" id="sh-age-ok" style="margin-top:6px;width:100%;padding:10px;border:1px solid #174f8c;border-radius:6px;color:#fff;font:700 15px Segoe UI,sans-serif;cursor:pointer;background:linear-gradient(180deg,#5fa2e6,#2a6ab8 50%,#1d5fa8 51%,#2f78c8)">Save</button></div></div>';
    document.body.appendChild(box);
    document.getElementById('sh-age-ok').onclick = function () {
      var m = document.getElementById('sh-age-m').value, yy = document.getElementById('sh-age-y').value;
      if (!m || !yy) { document.getElementById('sh-age-err').textContent = 'Pick your month and year.'; return; }
      this.disabled = true;
      SH.api('/me/age', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({year: +yy, month: +m})}).then(function (r) {
        write(AGE_KEY, r.age); showTeen(); box.remove();
        try { window.dispatchEvent(new CustomEvent('stickhubs-age', {detail: r.age})); } catch (e) {}
      }).catch(function (err) { document.getElementById('sh-age-err').textContent = err.message; document.getElementById('sh-age-ok').disabled = false; });
    };
  }
  SH.askAge = askAge;
  function ready(f) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', f); else f(); }
  ready(function () {
    SH.server().then(function (server) {
      if (!server) return; // no server: no account button
      if (SH.session()) {
        renderChip();
        SH.me().then(function () {
          dailyXp();
          askAge();
          try { if (localStorage.getItem('stick-hubs-welcome') === '1') return; } catch (e) { return; }
          SH.api('/badges/claim', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ badge: 'welcome' }) })
            .then(function () { try { localStorage.setItem('stick-hubs-welcome', '1'); } catch (e) {} }).catch(function () {});
        }).catch(function () { renderChip(); });
      } else {
        SH.accountsOn().then(function (on) { if (on) renderChip(); });
      }
    });
  });

  // ---------------------------------------------------------------- For You menu: a dropdown with Ci/Cd cloud and Skycloud mail
  function forYouMenu() {
    var link = document.querySelector('.sm-nav a.sm-link[href="foryou.html"]');
    if (!link || link.parentNode.classList.contains('sm-fy')) return;
    var css = document.createElement('style');
    css.textContent =
      '.sm-fy{position:relative;display:inline-flex;align-items:stretch}' +
      '.sm-fy .sm-fy-btn{border:0;background:none;color:inherit;font:inherit;cursor:pointer;padding:0 6px 0 2px;margin-left:-6px;line-height:1}' +
      '.sm-fy .sm-fy-btn::after{content:"";display:inline-block;border:4px solid transparent;border-top-color:currentColor;border-bottom:0;vertical-align:middle}' +
      '.sm-fy-menu{position:fixed;left:0;top:0;min-width:220px;max-width:calc(100vw - 16px);z-index:1002;padding:4px;border:1px solid #6f8db3;border-radius:5px;' +
        'background:linear-gradient(#fdfeff,#edf3fa);box-shadow:0 6px 18px rgba(10,40,90,.3),inset 0 1px 0 #fff;display:none}' +
      '.sm-fy-menu.open{display:block}' +
      '.sm-fy-menu a{display:flex;align-items:center;gap:9px;padding:7px 10px;border:1px solid transparent;border-radius:3px;color:#1f3550!important;' +
        'font:bold 13px/1.2 var(--body,Segoe UI,Tahoma,sans-serif);text-decoration:none!important;text-transform:none;letter-spacing:0;text-shadow:none;white-space:nowrap}' +
      '.sm-fy-menu a:hover,.sm-fy-menu a:focus{background:linear-gradient(#f2f8fd,#dcecfc);border-color:#7da2ce;outline:none}' +
      '.sm-fy-menu img{width:20px;height:20px;flex:none;object-fit:contain}' +
      '.sm-fy-menu small{display:block;font-weight:normal;font-size:11.5px;color:#5a6b80}' +
      '.sm-fy-menu hr{border:0;border-top:1px solid #c9d6e6;margin:4px 2px}';
    document.head.appendChild(css);
    var wrap = document.createElement('span'); wrap.className = 'sm-fy';
    link.parentNode.insertBefore(wrap, link); wrap.appendChild(link);
    var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'sm-fy-btn';
    btn.setAttribute('aria-label', 'More in For You'); btn.setAttribute('aria-haspopup', 'true'); btn.setAttribute('aria-expanded', 'false');
    var menu = document.createElement('div'); menu.className = 'sm-fy-menu'; menu.setAttribute('role', 'menu');
    var item = function (href, img, name, about, ext) {
      return '<a role="menuitem" href="' + href + '"' + (ext ? ' target="_blank" rel="noopener"' : '') + '><img src="' + img + '" alt=""><span>' + name + '<small>' + about + '</small></span></a>';
    };
    menu.innerHTML =
      item('https://cicd-cloud.bitbucket.io/', 'https://cicd-cloud.bitbucket.io/logo.svg', 'Ci/Cd cloud', 'Free cloud storage for your files', true) +
      item('https://skyclouds.bitbucket.io/', 'https://skyclouds.bitbucket.io/favicon.svg', 'Skycloud mail', 'Email for your Stick Hubs account', true) +
      item('silesia.html', 'silesia/logo.svg', 'Silesia', 'Make your own Shorts') +
      '<hr>' + item('foryou.html', 'favicon.svg', 'Everything in For You', 'GitFlare, Bohemia, Swiss and more');
    wrap.appendChild(btn); document.body.appendChild(menu);
    var plain = document.querySelector('.sm-nav a.sm-link:not([aria-current])');
    if (plain) btn.style.color = getComputedStyle(plain).color;
    var timer = null;
    var place = function () {
      var r = wrap.getBoundingClientRect(), w = menu.offsetWidth || 240;
      menu.style.left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8)) + 'px';
      menu.style.top = (r.bottom + 6) + 'px';
    };
    var openedAt = 0;
    var set = function (open) {
      clearTimeout(timer);
      if (open && !wrap.classList.contains('open')) openedAt = Date.now();
      wrap.classList.toggle('open', open); menu.classList.toggle('open', open); btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) place();
    };
    window.addEventListener('resize', function () { set(false); });
    window.addEventListener('scroll', function () { if (wrap.classList.contains('open')) place(); }, true);
    btn.addEventListener('click', function (e) { e.stopPropagation(); set(!wrap.classList.contains('open') || Date.now() - openedAt < 500); if (wrap.classList.contains('open')) menu.querySelector('a').focus(); });
    if (window.matchMedia && matchMedia('(hover: hover)').matches) {
      [wrap, menu].forEach(function (el) {
        el.addEventListener('mouseenter', function () { set(true); });
        el.addEventListener('mouseleave', function () { timer = setTimeout(function () { set(false); }, 250); });
      });
    }
    document.addEventListener('click', function (e) { if (!wrap.contains(e.target) && !menu.contains(e.target)) set(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && wrap.classList.contains('open')) { set(false); btn.focus(); } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', forYouMenu); else forYouMenu();
})();
