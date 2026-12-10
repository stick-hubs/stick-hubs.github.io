/* Zombie Survival 2009: menus, level select, and online co-op for up to 10 players.
   Online play uses the free TurboWarp cloud server, like SmartLearning: a room is one "project",
   and the server list is another. The host runs the zombies. */
(function () {
  'use strict';
  var D = window.ZS, Net = window.SLNet;
  var LOBBY_PROJECT = 'stick-hubs-zombie2009-servers';
  var ROOM_PREFIX = 'stick-hubs-zombie2009-room-';
  var SAVE = 'zs2009';
  var $ = function (id) { return document.getElementById(id); };
  var menu = $('menu'), canvas = $('game');
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  var save = (function () { try { return JSON.parse(localStorage.getItem(SAVE)) || {}; } catch (e) { return {}; } })();
  save.unlocked = save.unlocked || 1;
  save.best = save.best || {};
  function store() { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch (e) { /* full */ } }
  function myName() {
    if (save.name) return save.name;
    var acc = window.SH && SH.cached && SH.cached();
    return (acc && (acc.displayName || acc.login)) || 'Survivor' + Math.floor(100 + Math.random() * 900);
  }
  var me = { id: 'p' + Math.random().toString(36).slice(2, 9), name: '' };
  var game = null, room = null, lobbyCh = null, announceT = null, watchT = null, session = null;
  var touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

  function show(html) { menu.innerHTML = html; menu.hidden = false; $('touch').hidden = true; }
  function hideMenu() { menu.hidden = true; $('touch').hidden = !touch; }

  // ---------------------------------------------------------------- title
  function title() {
    leave();
    me.name = myName();
    show('<div class="panel title"><h1>ZOMBIE<br>SURVIVAL <span>2009</span></h1><p class="tag">Survive the night. Together.</p>' +
      '<label class="namebox">Your name <input id="name" maxlength="16" value="' + esc(me.name) + '"></label>' +
      '<div class="btns"><button id="solo" class="big">▶ Play alone</button><button id="online" class="big">👥 Play online <small>up to 10 players</small></button></div>' +
      '<div class="howto"><b>How to play</b><br>' + (touch ? '◀ ▶ move · ⤒ jump · FIRE shoots the nearest zombie · 🔁 changes gun' :
        'A / D move · W or Space jump · S drop down · mouse aims · click shoots · R reload · 1–5 or Q or mouse wheel change gun') +
      '<br>Survive 3 waves, then beat the boss to clear the level. Online, stand next to a teammate who is down to help them up.</div>' +
      '<p class="small"><a href="../webstore/#/games">← Back to the games</a></p></div>');
    $('name').addEventListener('change', function () { save.name = this.value.trim().slice(0, 16) || ''; me.name = myName(); store(); });
    $('solo').onclick = function () { pickName(); levels('solo'); };
    $('online').onclick = function () { pickName(); online(); };
  }
  function pickName() { var v = $('name').value.trim().slice(0, 16); if (v) { save.name = v; store(); } me.name = myName(); }

  // ---------------------------------------------------------------- level select
  function levels(mode, onPick) {
    show('<div class="panel"><h2>Choose a level</h2><div class="levels">' + D.LEVELS.map(function (L, i) {
      var locked = i + 1 > save.unlocked;
      return '<button class="level' + (locked ? ' locked' : '') + '" data-lv="' + i + '"' + (locked ? ' disabled' : '') + ' style="--a:' + L.sky[0] + ';--b:' + L.sky[1] + '">' +
        '<b>' + (locked ? '🔒 ' : '') + esc(L.name) + '</b><span>' + esc(L.time) + ' · Boss: ' + esc(L.boss.name) + '</span>' + (save.best[i] ? '<i>✔ Cleared · best ' + save.best[i] + ' kills</i>' : '') + '</button>';
    }).join('') + '</div><p class="small">Clear a level to open the next one.</p><div class="btns"><button id="back">← Back</button></div></div>');
    $('back').onclick = mode === 'host' ? function () { lobbyView(); } : title;
    menu.querySelectorAll('.level:not(.locked)').forEach(function (b) {
      b.onclick = function () { var lv = +b.getAttribute('data-lv'); if (onPick) onPick(lv); else startSolo(lv); };
    });
  }

  function startSolo(lv) {
    hideMenu();
    game = new ZSGame(canvas, { role: 'solo', me: me, level: lv, send: function () {}, onEnd: function (r) { finished(r, 'solo'); } });
    game.touchMode = touch;
  }

  // leaderboard: save the score to your Stick Hubs account (if you're signed in)
  function sendScore(points, kills, wonAll) {
    var line = $('lbline');
    if (!line || !points) return;
    if (!window.SH || !SH.session()) { line.innerHTML = '<a href="account.html" target="_top">Sign in</a> to put your score on the <a href="leaderboards.html?game=zombie-survival" target="_top">leaderboard</a>.'; return; }
    SH.api('/scores', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ game: 'zombie-survival', score: points, kills: kills, won: !!wonAll }) })
      .then(function (r) {
        line.innerHTML = (r.newBest ? '⭐ New best score! You\'re <b>#' + r.rank + '</b>' : 'Your best: <b>' + r.best + '</b>') + ' · <a href="leaderboards.html?game=zombie-survival" target="_top">Leaderboard</a>';
      }, function (e) { line.textContent = e.message; });
  }

  function finished(r, mode) {
    var kills = r.kills[me.id] || 0;
    if (r.won) {
      save.unlocked = Math.max(save.unlocked, Math.min(D.LEVELS.length, r.level + 2));
      save.best[r.level] = Math.max(save.best[r.level] || 0, kills);
      store();
    }
    if (game) { game.stop(); game = null; }
    var last = r.won && r.level === D.LEVELS.length - 1;
    var points = kills * 10 + (r.won ? (r.level + 1) * 500 : r.level * 100);
    var rows = mode !== 'solo' && session ? session.players.map(function (p) { return '<tr><td>' + esc(p.name) + '</td><td>' + (r.kills[p.id] || 0) + ' ☠</td></tr>'; }).join('') : '';
    show('<div class="panel"><h2>' + (last ? '🏆 YOU SURVIVED EVERY NIGHT!' : r.won ? 'LEVEL CLEAR!' : 'GAME OVER') + '</h2>' +
      '<p class="tag">' + esc(D.LEVELS[r.level].name) + ' · you got <b>' + kills + '</b> zombies · <b>' + points + '</b> points</p>' + (rows ? '<table class="score">' + rows + '</table>' : '') +
      '<p class="small" id="lbline"></p>' +
      (r.won && !last ? '<p>' + esc(D.LEVELS[r.level + 1].name) + ' is open now!</p>' : '') +
      '<div class="btns">' + (mode === 'solo' ? (r.won && !last ? '<button id="next" class="big">Next level ▶</button>' : '') + '<button id="again">' + (r.won ? 'Play again' : 'Try again') + '</button><button id="lv">Levels</button><button id="menu2">Menu</button>' :
        (session && session.host ? '<button id="tolobby" class="big">Back to the room</button>' : '<p class="small">Waiting for the host to pick the next level…</p>') + '<button id="quit">Leave</button>') + '</div></div>');
    sendScore(points, kills, last);
    if (mode === 'solo') {
      if ($('next')) $('next').onclick = function () { startSolo(r.level + 1); };
      $('again').onclick = function () { startSolo(r.level); };
      $('lv').onclick = function () { levels('solo'); };
      $('menu2').onclick = title;
    } else {
      if ($('tolobby')) $('tolobby').onclick = function () { session.state = 'lobby'; lobbyView(); hostBroadcastLobby(); };
      $('quit').onclick = title;
      if (session) session.state = 'lobby';
    }
  }

  // ---------------------------------------------------------------- online menu and server list
  function online() {
    leave();
    show('<div class="panel"><h2>Play online</h2><p class="tag">Team up with up to 10 survivors.</p>' +
      '<div class="btns"><button id="host" class="big">Host a game</button></div>' +
      '<div class="join"><input id="code" inputmode="numeric" maxlength="5" placeholder="Room code"><button id="joinbtn">Join</button></div>' +
      '<h3>Games you can join</h3><table class="servers"><tbody id="servers"><tr><td class="empty">Looking for games…</td></tr></tbody></table>' +
      '<div class="btns"><button id="back">← Back</button></div><p class="small" id="netstatus"></p></div>');
    $('back').onclick = title;
    $('host').onclick = hostGame;
    $('joinbtn').onclick = function () { var c = $('code').value.replace(/\D/g, ''); if (c.length === 5) joinGame(c); };
    $('code').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('joinbtn').click(); });
    var rooms = {};
    lobbyCh = new Net.Channel(LOBBY_PROJECT, function (m) {
      if (m.k !== 'room' || !/^\d{5}$/.test(m.code)) return;
      rooms[m.code] = { m: m, seen: Date.now() };
      draw();
    }, function (s) { var el = $('netstatus'); if (el) el.textContent = s === 'open' ? 'Connected to the game server.' : s === 'error' ? 'Couldn\'t reach the game server.' : 'Connecting…'; });
    function draw() {
      var box = $('servers'); if (!box) return;
      var now = Date.now(), list = Object.keys(rooms).map(function (k) { return rooms[k]; }).filter(function (r) { return now - r.seen < 9000; });
      box.innerHTML = list.length ? list.map(function (r) {
        var m = r.m, full = m.n >= D.MAX_PLAYERS;
        return '<tr><td><b>' + esc(m.name) + '</b><br><span class="small">Room ' + m.code + '</span></td><td>' + esc((D.LEVELS[m.lv] || {}).name || '') + '</td><td>' + m.n + ' / ' + D.MAX_PLAYERS + '</td><td>' +
          (m.st === 'play' ? 'Playing' : 'In the room') + '</td><td>' + (full ? 'Full' : '<button data-code="' + m.code + '">Join</button>') + '</td></tr>';
      }).join('') : '<tr><td class="empty">No games right now. Host one!</td></tr>';
      box.querySelectorAll('[data-code]').forEach(function (b) { b.onclick = function () { joinGame(b.getAttribute('data-code')); }; });
    }
    watchT = setInterval(draw, 2000);
  }

  // ---------------------------------------------------------------- hosting
  function hostGame() {
    leave();
    var code = String(10000 + Math.floor(Math.random() * 90000));
    session = { host: true, code: code, hostId: me.id, players: [{ id: me.id, name: me.name, seen: Date.now() }], lv: Math.min(save.unlocked, D.LEVELS.length) - 1, state: 'lobby' };
    room = new Net.Channel(ROOM_PREFIX + code, hostMessage, netStatus);
    lobbyCh = new Net.Channel(LOBBY_PROJECT, function () {}, function () {});
    announceT = setInterval(function () {
      lobbyCh.send({ k: 'room', code: code, name: me.name + '\'s game', n: session.players.length, lv: session.lv, st: session.state });
      if (session.state === 'lobby') hostBroadcastLobby();
      // drop players we haven't heard from
      var now = Date.now();
      session.players = session.players.filter(function (p) {
        if (p.id === me.id || now - p.seen < 12000) return true;
        if (game) game.removePlayer(p.id);
        return false;
      });
      if (session.state === 'lobby') lobbyView();
    }, 3000);
    lobbyView();
  }
  function hostBroadcastLobby() {
    if (room && session) room.send({ k: 'lobby', hostId: me.id, players: session.players.map(function (p) { return { id: p.id, name: p.name }; }), lv: session.lv, st: session.state });
  }
  function hostMessage(m) {
    if (!session) return;
    var p = session.players.find(function (q) { return q.id === m.id; });
    if (m.k === 'join') {
      if (!p) {
        if (session.players.length >= D.MAX_PLAYERS) { room.send({ k: 'full', id: m.id }); return; }
        p = { id: m.id, name: String(m.name || 'Survivor').slice(0, 16), seen: Date.now() };
        session.players.push(p);
      }
      p.seen = Date.now();
      if (session.state === 'play' && game) {
        game.addPlayer(p.id, p.name);
        room.send({ k: 'start', lv: session.lv, hostId: me.id, players: session.players.map(function (q) { return { id: q.id, name: q.name }; }), late: m.id });
      } else { hostBroadcastLobby(); lobbyView(); }
    } else if (m.k === 'bye') {
      session.players = session.players.filter(function (q) { return q.id !== m.id; });
      if (game) game.removePlayer(m.id);
      if (session.state === 'lobby') { hostBroadcastLobby(); lobbyView(); }
    } else if (p) {
      p.seen = Date.now();
      if (game) game.receive(m);
    }
  }
  function hostStart() {
    session.state = 'play';
    var roster = session.players.map(function (q) { return { id: q.id, name: q.name }; });
    room.send({ k: 'start', lv: session.lv, hostId: me.id, players: roster });
    playOnline(session.lv, roster, 'host');
  }

  // ---------------------------------------------------------------- joining
  function joinGame(code) {
    leave();
    session = { host: false, code: code, players: [], lv: 0, state: 'joining', lastHost: Date.now() };
    show('<div class="panel"><h2>Joining room ' + esc(code) + '…</h2><p class="small" id="netstatus">Connecting…</p><div class="btns"><button id="back">Cancel</button></div></div>');
    $('back').onclick = online;
    room = new Net.Channel(ROOM_PREFIX + code, clientMessage, netStatus);
    var hello = function () { if (room) room.send({ k: 'join', id: me.id, name: me.name }); };
    hello();
    var tries = 0;
    watchT = setInterval(function () {
      if (!session) return;
      if (session.state === 'joining') { if (++tries > 6) { show('<div class="panel"><h2>Couldn\'t find room ' + esc(code) + '</h2><p>Check the code, or ask the host if the game is still open.</p><div class="btns"><button id="back">Back</button></div></div>'); $('back').onclick = online; clearInterval(watchT); return; } hello(); }
      else if (Date.now() - session.lastHost > 12000) { gone('The host left the game.'); }
      else if (session.state !== 'joining') room.send({ k: 'ping', id: me.id });
    }, 2000);
  }
  function clientMessage(m) {
    if (!session || session.host) return;
    if (m.k === 'full' && m.id === me.id) { gone('That room is full (10 players).'); return; }
    if (m.k === 'end') { gone('The host closed the room.'); return; }
    if (m.k === 'lobby' || m.k === 'start' || m.k === 's') session.lastHost = Date.now();
    if (m.k === 'lobby') {
      session.hostId = m.hostId;
      session.players = m.players; session.lv = m.lv;
      var inIt = m.players.some(function (p) { return p.id === me.id; });
      if (!inIt) { room.send({ k: 'join', id: me.id, name: me.name }); return; }
      if (m.st === 'lobby' && !game && session.state !== 'results') { session.state = 'lobby'; lobbyView(); }
    } else if (m.k === 'start') {
      session.hostId = m.hostId; session.players = m.players;
      if (m.late && m.late !== me.id) { if (game) game.addPlayer(m.late, (m.players.find(function (p) { return p.id === m.late; }) || {}).name); return; }
      if (!m.players.some(function (p) { return p.id === me.id; })) return;
      if (game && !m.late) game.stop();
      if (game && m.late === me.id) return;
      session.state = 'play';
      playOnline(m.lv, m.players, 'client');
    } else if (game) {
      if (m.k === 'p' && m.id !== me.id) { var p = game.players[m.id]; if (p) game.otherMove(p, m); }
      game.receive(m);
    }
  }
  function gone(text) {
    leave();
    show('<div class="panel"><h2>' + esc(text) + '</h2><div class="btns"><button id="back">OK</button></div></div>');
    $('back').onclick = online;
  }
  function netStatus(s) { var el = $('netstatus'); if (el) el.textContent = s === 'open' ? 'Connected.' : s === 'error' ? 'Couldn\'t reach the game server.' : 'Reconnecting…'; }

  // ---------------------------------------------------------------- the room before a level
  function lobbyView() {
    if (!session) return;
    var L = D.LEVELS[session.lv];
    show('<div class="panel"><h2>Room ' + esc(session.code) + '</h2><p class="tag">Friends join with code <b class="code">' + esc(session.code) + '</b> or find this game in the list.</p>' +
      '<div class="lobby"><div><h3>Survivors (' + session.players.length + ' / ' + D.MAX_PLAYERS + ')</h3><ul class="plist">' + session.players.map(function (p) {
        return '<li>' + esc(p.name) + (p.id === session.hostId || (session.host && p.id === me.id) ? ' <span class="small">host</span>' : '') + (p.id === me.id ? ' <span class="small">(you)</span>' : '') + '</li>';
      }).join('') + '</ul></div><div><h3>Level</h3><p><b>' + esc(L.name) + '</b><br><span class="small">' + esc(L.time) + ' · Boss: ' + esc(L.boss.name) + '</span></p>' +
      (session.host ? '<button id="pick">Change level</button>' : '') + '</div></div>' +
      '<div class="btns">' + (session.host ? '<button id="go" class="big">Start ▶</button>' : '<p class="small">Waiting for the host to start…</p>') + '<button id="quit">Leave</button></div></div>');
    if (session.host) {
      $('go').onclick = hostStart;
      $('pick').onclick = function () { levels('host', function (lv) { session.lv = lv; hostBroadcastLobby(); lobbyView(); }); };
    }
    $('quit').onclick = title;
  }

  function playOnline(lv, roster, role) {
    if (game) game.stop();
    hideMenu();
    session.lv = lv;
    game = new ZSGame(canvas, { role: role, me: me, level: lv, roster: roster, hostId: session.hostId || me.id,
      send: function (obj) { if (room) room.send(obj); },
      onEnd: function (r) { session.state = 'results'; finished(r, role); } });
    game.touchMode = touch;
  }

  // ---------------------------------------------------------------- leaving
  function leave() {
    clearInterval(announceT); clearInterval(watchT);
    if (game) { game.stop(); game = null; }
    if (room) { room.close(session && session.host ? { k: 'end' } : { k: 'bye', id: me.id }); room = null; }
    if (lobbyCh) { lobbyCh.close(); lobbyCh = null; }
    session = null;
  }
  window.addEventListener('beforeunload', leave);

  // ---------------------------------------------------------------- touch buttons
  function holdButton(id, key) {
    var b = $(id);
    var on = function (e) { e.preventDefault(); if (game) game.touch[key] = true; b.classList.add('on'); };
    var off = function (e) { e.preventDefault(); if (game) game.touch[key] = false; b.classList.remove('on'); };
    b.addEventListener('touchstart', on, { passive: false }); b.addEventListener('touchend', off); b.addEventListener('touchcancel', off);
    b.addEventListener('mousedown', on); b.addEventListener('mouseup', off); b.addEventListener('mouseleave', off);
  }
  holdButton('t-left', 'left'); holdButton('t-right', 'right'); holdButton('t-jump', 'jump'); holdButton('t-fire', 'fire');
  $('t-gun').addEventListener('click', function () { if (game) game.nextWeapon(1); });
  $('t-reload').addEventListener('click', function () { if (game) game.startReload(); });
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && game && menu.hidden && confirm('Leave this game?')) title();
  });
  window.ZSApp = { title: title, me: me, get game() { return game; }, get session() { return session; } };

  // wait for fonts so the title looks right, and for account.js to know your name
  window.addEventListener('load', title);
})();
