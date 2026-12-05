// Stick Hubs "who's online": tells the server what you're doing about once a minute while the page is open,
// and fills in the online count next to the Online button in the menu. Works on any page, with or without account.js.
(function () {
  if (window.__shPresence) return;
  window.__shPresence = true;
  var SESSION_KEY = 'stick-hubs-session';
  var HIDE_KEY = 'stick-hubs-appear-offline';

  var page = (location.pathname.split('/').pop() || 'index.html').replace(/\.html$/, '') || 'index';
  var MAP = {
    'games': 'hub', 'hub-play': 'hub', 'forum': 'forum', 'community': 'community', 'friends': 'community',
    'youtube': 'youtube', 'store': 'store', 'store-submit': 'store', 'books': 'books', 'swiss': 'swiss', 'swiss-bot': 'swiss',
    'bluepixel': 'bluepixel', 'stick-lab': 'bluepixel', 'animation': 'bluepixel', 'iccup': 'iccup', 'leaderboards': 'leaderboards',
    'profile': 'profile', 'account': 'profile', 'play': 'stick-legions', 'play-v16': 'stick-legions', 'stick-legions': 'stick-legions',
    'league': 'league', 'hollow': 'hollow', 'battle-chess': 'battle-chess', 'sort-it': 'sort-it', 'age-of-war': 'age-of-war',
    'zombie-survival': 'zombie-survival', 'eagle-storm': 'eagle-storm', 'physics': 'physics', 'physics-classic': 'physics',
    'physics-playground': 'physics'
  };
  var activity = window.SH_ACTIVITY || MAP[page] || 'online';

  function session() { try { return localStorage.getItem(SESSION_KEY); } catch (e) { return null; } }
  function hidden() { try { return localStorage.getItem(HIDE_KEY) === '1'; } catch (e) { return false; } }

  var serverP = null;
  function server() {
    if (!serverP) {
      serverP = fetch('lab/duo-config.json', {cache: 'no-cache'})
        .then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
        .then(function (c) { return c.serverUrl ? c.serverUrl.replace(/\/$/, '') : null; });
    }
    return serverP;
  }

  function beat() {
    var token = session();
    if (!token || document.visibilityState === 'hidden') return;
    server().then(function (s) {
      if (!s) return;
      fetch(s + '/presence', {
        method: 'POST', keepalive: true,
        headers: {'content-type': 'application/json', authorization: 'Bearer ' + token},
        body: JSON.stringify({activity: activity, hidden: hidden()})
      }).catch(function () {});
    });
  }

  function showCount() {
    var spots = document.querySelectorAll('[data-online-count]');
    if (!spots.length) return;
    server().then(function (s) {
      if (!s) return;
      return fetch(s + '/online/count').then(function (r) { return r.json(); }).then(function (b) {
        for (var i = 0; i < spots.length; i++) spots[i].textContent = b.count > 0 ? String(b.count) : '';
      });
    }).catch(function () {});
  }

  window.SHPresence = {
    beat: beat,
    isHidden: hidden,
    setHidden: function (on) { try { localStorage.setItem(HIDE_KEY, on ? '1' : '0'); } catch (e) {} beat(); },
    refreshCount: showCount
  };

  try {
    var st = document.createElement('style');
    st.textContent = '.sm-online-n:not(:empty){display:inline-block;margin-left:6px;min-width:18px;padding:0 6px;border-radius:9px;background:#2fa84f;color:#fff;font:800 11px/18px Nunito,system-ui,sans-serif;text-align:center;vertical-align:middle}';
    (document.head || document.documentElement).appendChild(st);
  } catch (e) {}

  function start() { beat(); showCount(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  setInterval(beat, 60000);
  setInterval(showCount, 60000);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') start(); });
})();
