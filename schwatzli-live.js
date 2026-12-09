// Schwätzli Live: people 13+ stream their screen or a game window (never a camera). Viewers watch on Schwätzli.
// Video goes through Cloudflare Realtime; the Stick Hubs server sets up each connection (see /live/* on the server).
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); }
  function ic(n, s) { return window.W7 ? W7.svg(n, s || 16) : ''; }
  function api(path, body) { return SH.api(path, body ? {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(body)} : undefined); }
  function getPublic(path) {
    if (SH.session()) return SH.api(path);
    return SH.server().then(function (server) { return fetch(server + path).then(function (r) { return r.json(); }); });
  }
  function clock(ms) {
    var s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    s = s % 60;
    return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }
  var ICE = [{urls: 'stun:stun.cloudflare.com:3478'}];
  var canShare = !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia);

  // ---- styles
  var css = document.createElement('style');
  css.textContent = [
    '.lv-strip { display: flex; gap: 12px; overflow-x: auto; padding: 4px 2px 12px; margin-bottom: 6px; }',
    '.lv-strip:empty { display: none; }',
    '.lv-card { flex: 0 0 230px; text-align: left; cursor: pointer; border: 1px solid #e3b5ae; border-radius: 12px; padding: 0; overflow: hidden; background: #fff; box-shadow: 0 2px 8px rgba(120, 20, 10, .12); font: inherit; color: #1f2d3d; }',
    '.lv-card:hover { border-color: #e0231a; box-shadow: 0 3px 12px rgba(200, 30, 20, .25); }',
    '.lv-card .scr { position: relative; height: 112px; background: linear-gradient(135deg, #2b1630, #5a2a3a 55%, #b8503a); display: flex; align-items: center; justify-content: center; }',
    '.lv-card .scr svg { opacity: .85; }',
    '.lv-badge { display: inline-flex; align-items: center; gap: 5px; font: 800 11px/1 Verdana, sans-serif; letter-spacing: 1px; color: #fff; background: linear-gradient(180deg, #ff5a4a, #d0160c); border: 1px solid #7a0a04; border-radius: 4px; padding: 3px 7px; }',
    '.lv-badge::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: #fff; animation: lvb 1.2s infinite; }',
    '@keyframes lvb { 50% { opacity: .25; } }',
    '.lv-card .lv-badge { position: absolute; left: 8px; top: 8px; }',
    '.lv-card .vw { position: absolute; right: 8px; top: 8px; font-size: 12px; color: #fff; background: rgba(0,0,0,.55); border-radius: 4px; padding: 1px 6px; }',
    '.lv-card .in { padding: 8px 10px 10px; display: grid; gap: 2px; }',
    '.lv-card b { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
    '.lv-card small { color: #6a5a55; display: flex; align-items: center; gap: 4px; }',
    '.lv-go { display: none; align-items: center; gap: 8px; padding: 9px 16px; border-radius: 22px; cursor: pointer; font: 800 15px var(--body); color: #fff; border: 1px solid #5c0c48;',
    '  background: linear-gradient(180deg, #c06ad8, #8e24aa 50%, #6f1688 51%, #9a35b8); box-shadow: inset 0 1px 0 rgba(255,255,255,.4); }',
    'html.sh-teen .lv-go { display: inline-flex; }',
    '.lv-go:hover { filter: brightness(1.08); }',
    '.lv-win { position: relative; width: min(1100px, 100%); max-height: 94vh; display: grid; grid-template-columns: 1fr 300px; background: #fff; color: #1f2d3d; border-radius: 16px; overflow: hidden; box-shadow: 0 20px 60px rgba(0,0,0,.5); }',
    '.lv-main { display: flex; flex-direction: column; min-width: 0; background: #120c0c; }',
    '.lv-top { display: flex; align-items: center; gap: 10px; padding: 10px 14px; color: #fff; background: linear-gradient(180deg, #3a2030, #241418); }',
    '.lv-top b { font: 800 16px var(--body); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
    '.lv-top .sp { flex: 1; }',
    '.lv-top .t { font-size: 13px; color: #f1dcc8; display: flex; align-items: center; gap: 4px; }',
    '.lv-video { position: relative; flex: 1; min-height: 260px; display: flex; align-items: center; justify-content: center; }',
    '.lv-video video { width: 100%; max-height: 66vh; background: #000; display: block; }',
    '.lv-video .msg { position: absolute; inset: 0; display: flex; flex-direction: column; gap: 10px; align-items: center; justify-content: center; text-align: center; padding: 20px; color: #f4ecdf; background: rgba(18,12,12,.88); }',
    '.lv-video .msg[hidden] { display: none; }',
    '.lv-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 10px 14px; background: #fbf1ef; border-top: 1px solid #ecd3ce; }',
    '.lv-bar .sp { flex: 1; }',
    '.lv-side { display: flex; flex-direction: column; min-height: 0; border-left: 1px solid #ecd3ce; }',
    '.lv-side h4 { margin: 0; padding: 12px 14px; font: 800 15px var(--body); border-bottom: 1px solid #ecd3ce; display: flex; gap: 6px; align-items: center; }',
    '.lv-chat { flex: 1; overflow: auto; padding: 8px 12px; display: grid; align-content: start; gap: 6px; font-size: 14px; min-height: 200px; }',
    '.lv-chat p { margin: 0; overflow-wrap: anywhere; }',
    '.lv-chat p b { color: #b02a1a; margin-right: 4px; }',
    '.lv-chat .sys { color: #7a6a65; font-style: italic; font-size: 13px; }',
    '.lv-chatf { display: flex; gap: 6px; padding: 10px; border-top: 1px solid #ecd3ce; }',
    '.lv-chatf input { flex: 1; min-width: 0; padding: 8px 10px; border: 1px solid #d9c4bf; border-radius: 8px; font: inherit; }',
    '.lv-setup { display: grid; gap: 10px; padding: 16px; color: #1f2d3d; background: #fff; overflow: auto; }',
    '.lv-setup label { display: grid; gap: 4px; font-weight: 700; font-size: 14px; }',
    '.lv-setup input[type=text] { padding: 8px 10px; border: 1px solid #d9c4bf; border-radius: 8px; font: inherit; font-weight: 400; }',
    '.lv-check { display: grid; gap: 6px; padding: 12px 14px; border-radius: 10px; background: #fff7e0; border: 1px solid #ead08a; font-size: 14px; }',
    '.lv-check label { display: flex; align-items: flex-start; gap: 8px; font-weight: 400; }',
    '.lv-opt { display: flex !important; align-items: center; gap: 8px; font-weight: 400 !important; }',
    '.lv-err { color: #b3261e; margin: 0; min-height: 1em; font-size: 14px; }',
    '.lv-note { font-size: 12px; color: #6a5a55; margin: 0; }',
    '@media (max-width: 820px) { .lv-win { grid-template-columns: 1fr; overflow: auto; } .lv-side { border-left: 0; border-top: 1px solid #ecd3ce; } .lv-chat { max-height: 220px; } }'
  ].join('\n');
  document.head.appendChild(css);

  // ---- page parts
  var bar = document.querySelector('.sz-bar');
  var strip = document.createElement('div');
  strip.className = 'lv-strip';
  strip.id = 'lv-strip';
  strip.setAttribute('aria-label', 'Live now');
  bar.parentNode.insertBefore(strip, bar.nextSibling);
  var goBtn = document.createElement('button');
  goBtn.type = 'button';
  goBtn.className = 'lv-go';
  goBtn.id = 'lv-go';
  goBtn.innerHTML = ic('film', 18) + 'Go Live';
  $('sz-new').parentNode.insertBefore(goBtn, $('sz-new'));
  var over = document.createElement('div');
  over.className = 'sz-over';
  over.hidden = true;
  over.innerHTML = '<div class="lv-win" role="dialog" aria-modal="true" aria-label="Live"></div>';
  document.body.appendChild(over);
  var win = over.firstChild;

  // ---- who's live
  var liveList = [];
  function drawStrip() {
    strip.innerHTML = liveList.map(function (s) {
      return '<button type="button" class="lv-card" data-live="' + esc(s.id) + '"><span class="scr">' + ic('gamepad', 44) +
        '<span class="lv-badge">LIVE</span><span class="vw">' + s.viewers + ' watching</span></span>' +
        '<span class="in"><b>' + esc(s.title) + '</b><small>' + ic('user', 14) + esc(s.name) + '</small></span></button>';
    }).join('');
  }
  function refresh() {
    if (document.hidden) return;
    getPublic('/live/list').then(function (r) { liveList = r.streams || []; drawStrip(); }).catch(function () {});
  }
  strip.addEventListener('click', function (e) {
    var b = e.target.closest('[data-live]');
    if (b) watch(b.getAttribute('data-live'));
  });
  refresh();
  setInterval(refresh, 20000);

  // ---- chat (same for streamer and viewers)
  var chat = {id: null, after: 0, timer: null};
  function chatHtml() {
    return '<aside class="lv-side"><h4>' + ic('news', 18) + 'Live chat</h4><div class="lv-chat" id="lv-chat"><p class="sys">Be kind. Links, phone numbers and bad words are hidden.</p></div>' +
      (SH.session() ? '<form class="lv-chatf" id="lv-chatf"><input id="lv-chatt" maxlength="200" placeholder="Say something" aria-label="Chat message"><button class="sz-btn red" type="submit">Send</button></form>' : '') + '</aside>';
  }
  function chatAdd(list) {
    var box = $('lv-chat');
    if (!box || !list.length) return;
    var bottom = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
    list.forEach(function (m) {
      chat.after = Math.max(chat.after, m.id);
      var p = document.createElement('p');
      p.innerHTML = '<b>' + esc(m.login) + '</b>' + esc(m.body);
      box.appendChild(p);
    });
    while (box.children.length > 150) box.removeChild(box.children[1]);
    if (bottom) box.scrollTop = box.scrollHeight;
  }
  function chatSys(text) {
    var box = $('lv-chat');
    if (!box) return;
    var p = document.createElement('p');
    p.className = 'sys';
    p.textContent = text;
    box.appendChild(p);
    box.scrollTop = box.scrollHeight;
  }
  function chatStart(id) {
    chat.id = id; chat.after = 0;
    var poll = function () {
      if (chat.id !== id) return;
      getPublic('/live/chat?id=' + encodeURIComponent(id) + '&after=' + chat.after).then(function (r) { chatAdd(r.messages || []); }).catch(function () {});
    };
    poll();
    clearInterval(chat.timer);
    chat.timer = setInterval(poll, 3000);
    var f = $('lv-chatf');
    if (f) f.onsubmit = function (e) {
      e.preventDefault();
      var t = $('lv-chatt'), text = t.value.trim();
      if (!text) return;
      t.value = '';
      api('/live/chat', {id: id, text: text}).then(function (r) { chatAdd([r.message]); if (r.hidden) chatSys('Some words were hidden.'); })
        .catch(function (er) { chatSys(er.message); });
    };
  }
  function chatStop() { chat.id = null; clearInterval(chat.timer); }

  // a small picture of the video for the robot
  function snapshot(video) {
    try {
      if (!video.videoWidth) return null;
      var w = 320, h = Math.round(video.videoHeight * w / video.videoWidth);
      var c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(video, 0, 0, w, h);
      return c.toDataURL('image/jpeg', 0.6);
    } catch (e) { return null; }
  }

  function closeAll() {
    chatStop();
    if (cast.on) stopCast('stopped');
    if (view.pc) leave();
    over.hidden = true;
    win.innerHTML = '';
  }
  over.addEventListener('click', function (e) { if (e.target === over && !cast.on) closeAll(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !over.hidden && !cast.on) closeAll(); });

  // ================= streaming =================
  var cast = {on: false, pc: null, media: null, mic: null, id: null, started: 0, timer: null, ping: null, ctx: null};
  goBtn.onclick = function () {
    if (!SH.session()) { SH.signIn(); return; }
    var age = SH.age && SH.age();
    if (!age || !age.teen) { alert('Going live is for people 13 and older. You can still watch streams!'); return; }
    if (!canShare) { alert('This browser can\'t share the screen. Try Chrome, Edge or Firefox on a computer.'); return; }
    setup();
  };

  function setup() {
    over.hidden = false;
    win.innerHTML = '<div class="lv-main"><div class="lv-top">' + ic('film', 20) + '<b>Go Live on Schwätzli</b><span class="sp"></span>' +
      '<button type="button" class="sz-btn" id="lv-x">Close</button></div>' +
      '<div class="lv-video"><video id="lv-v" muted playsinline autoplay></video><div class="msg" id="lv-msg">' + ic('picture', 48) +
      '<span>Pick a screen or game window to share.<br>Your camera is never used.</span><button type="button" class="sz-btn red" id="lv-pick">Pick screen or window</button></div></div>' +
      '<div class="lv-bar"><span id="lv-status">Not live yet</span><span class="sp"></span><button type="button" class="sz-btn" id="lv-repick" hidden>Change</button>' +
      '<button type="button" class="sz-btn red" id="lv-start" disabled>' + ic('play', 16) + 'Go live</button></div></div>' +
      '<div class="lv-setup" id="lv-setup">' +
      '<label>Stream title<input type="text" id="lv-title" maxlength="80" placeholder="What are you playing?"></label>' +
      '<label class="lv-opt"><input type="checkbox" id="lv-mic">Use my microphone</label>' +
      '<div class="lv-check"><b>Before you go live</b>' +
      '<label><input type="checkbox" class="lv-ok">No real name, school, city or address on screen</label>' +
      '<label><input type="checkbox" class="lv-ok">No passwords, emails or private chats on screen</label>' +
      '<label><input type="checkbox" class="lv-ok">I\'ll keep it right for kids (a robot checks the stream)</label></div>' +
      '<p class="lv-note">Tip: share just the game window, not your whole screen, so pop-ups and messages stay private.</p>' +
      '<p class="lv-err" id="lv-err" aria-live="polite"></p></div>';
    $('lv-x').onclick = closeAll;
    $('lv-pick').onclick = pick;
    $('lv-repick').onclick = pick;
    $('lv-start').onclick = start;
    Array.prototype.forEach.call(win.querySelectorAll('.lv-ok'), function (c) { c.onchange = ready; });
  }
  function ready() {
    var all = Array.prototype.every.call(win.querySelectorAll('.lv-ok'), function (c) { return c.checked; });
    $('lv-start').disabled = !(all && cast.media);
  }
  function stopMedia() {
    [cast.media, cast.mic].forEach(function (m) { if (m) m.getTracks().forEach(function (t) { t.stop(); }); });
    cast.media = null; cast.mic = null;
    if (cast.ctx) { cast.ctx.close().catch(function () {}); cast.ctx = null; }
  }
  function pick() {
    $('lv-err').textContent = '';
    navigator.mediaDevices.getDisplayMedia({video: {frameRate: {ideal: 30, max: 30}, width: {max: 1280}, height: {max: 720}}, audio: true})
      .then(function (m) {
        if (cast.on) return;
        if (cast.media) cast.media.getTracks().forEach(function (t) { t.stop(); });
        cast.media = m;
        var v = $('lv-v');
        v.srcObject = new MediaStream(m.getVideoTracks());
        $('lv-msg').hidden = true;
        $('lv-repick').hidden = false;
        $('lv-status').textContent = 'Preview: this is what people will see';
        m.getVideoTracks()[0].addEventListener('ended', function () { if (cast.on) stopCast('stopped'); else { $('lv-msg').hidden = false; cast.media = null; ready(); } });
        ready();
      })
      .catch(function () { $('lv-err').textContent = 'Nothing was picked. Press "Pick screen or window" to try again.'; });
  }

  // one sound track: the game sound and the mic mixed together
  function soundTrack() {
    var parts = [];
    if (cast.media && cast.media.getAudioTracks().length) parts.push(cast.media);
    if (cast.mic) parts.push(cast.mic);
    if (!parts.length) return null;
    if (parts.length === 1) return parts[0].getAudioTracks()[0];
    var C = window.AudioContext || window.webkitAudioContext;
    cast.ctx = new C();
    var out = cast.ctx.createMediaStreamDestination();
    parts.forEach(function (p) { cast.ctx.createMediaStreamSource(p).connect(out); });
    return out.stream.getAudioTracks()[0];
  }

  function start() {
    var btn = $('lv-start');
    btn.disabled = true;
    $('lv-err').textContent = '';
    var micP = $('lv-mic').checked ? navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true, noiseSuppression: true}, video: false})
      .then(function (m) { cast.mic = m; }).catch(function () { $('lv-err').textContent = 'Couldn\'t use the microphone, so the stream has game sound only.'; }) : Promise.resolve();
    micP.then(function () {
      var pc = cast.pc = new RTCPeerConnection({iceServers: ICE, bundlePolicy: 'max-bundle'});
      var video = cast.media.getVideoTracks()[0];
      try { video.contentHint = 'detail'; } catch (e) { /* older browsers */ }
      var vt = pc.addTransceiver(video, {direction: 'sendonly'});
      var p = vt.sender.getParameters();
      if (!p.encodings || !p.encodings.length) p.encodings = [{}];
      p.encodings[0].maxBitrate = 1500000; // keeps it inside the free allowance
      p.encodings[0].maxFramerate = 30;
      vt.sender.setParameters(p).catch(function () {});
      var at = null, sound = soundTrack();
      if (sound) at = pc.addTransceiver(sound, {direction: 'sendonly'});
      return pc.createOffer().then(function (offer) { return pc.setLocalDescription(offer); }).then(function () {
        var tracks = [{kind: 'video', mid: vt.mid}];
        if (at) tracks.push({kind: 'audio', mid: at.mid});
        return api('/live/start', {title: $('lv-title').value, offer: {type: 'offer', sdp: pc.localDescription.sdp}, tracks: tracks});
      }).then(function (r) {
        return pc.setRemoteDescription(new RTCSessionDescription(r.answer)).then(function () { return r; });
      });
    }).then(function (r) {
      cast.on = true; cast.id = r.id; cast.started = Date.now();
      live(r);
    }).catch(function (e) {
      if (cast.pc) { cast.pc.close(); cast.pc = null; }
      if (cast.mic) { cast.mic.getTracks().forEach(function (t) { t.stop(); }); cast.mic = null; }
      $('lv-err').textContent = e.message || 'Couldn\'t go live. Try again.';
      btn.disabled = false;
    });
  }

  function live(r) {
    $('lv-setup').outerHTML = chatHtml();
    win.querySelector('.lv-top').innerHTML = '<span class="lv-badge">LIVE</span><b>' + esc(r.title) + '</b><span class="sp"></span>' +
      '<span class="t">' + ic('clock', 14) + '<span id="lv-time">0:00</span></span><span class="t">' + ic('user', 14) + '<span id="lv-n">0</span> watching</span>';
    win.querySelector('.lv-bar').innerHTML = '<span id="lv-status">You\'re live on Schwätzli!</span><span class="sp"></span>' +
      '<button type="button" class="sz-btn red" id="lv-end">End stream</button>';
    $('lv-end').onclick = function () { if (confirm('End your stream?')) stopCast('stopped'); };
    chatStart(r.id);
    chatSys('You\'re live! People can find you at the top of Schwätzli.');
    cast.timer = setInterval(function () { var t = $('lv-time'); if (t) t.textContent = clock(Date.now() - cast.started); }, 1000);
    var beat = function () {
      api('/live/ping', {id: cast.id}).then(function (p) {
        if (p.ended) { stopCast(p.why); return; }
        var n = $('lv-n'); if (n) n.textContent = p.viewers;
        if (p.snap) {
          var img = snapshot($('lv-v'));
          if (img) api('/live/snap', {id: cast.id, image: img}).then(function (s) { if (s.ended) stopCast(s.why); }).catch(function () {});
        }
      }).catch(function () {});
    };
    beat();
    cast.ping = setInterval(beat, 15000);
    refresh();
    window.addEventListener('beforeunload', bye);
  }
  function bye() {
    if (!cast.on) return;
    // tell the server even though the page is closing
    SH.server().then(function (server) {
      fetch(server + '/live/stop', {method: 'POST', keepalive: true, headers: {'content-type': 'application/json', authorization: 'Bearer ' + SH.session()}, body: JSON.stringify({id: cast.id})});
    });
  }
  var WHY = {
    stopped: 'Your stream has ended.',
    robot: 'The robot stopped your stream because something on screen wasn\'t right for Stick Hubs. You can go live again tomorrow.',
    reported: 'Your stream was stopped because people reported it. You can go live again in 3 days.',
    left: 'Your stream ended because the connection was lost.',
    restarted: 'Your stream was started again somewhere else.'
  };
  function stopCast(why) {
    if (!cast.on) return;
    cast.on = false;
    clearInterval(cast.timer); clearInterval(cast.ping);
    window.removeEventListener('beforeunload', bye);
    if (why === 'stopped') api('/live/stop', {id: cast.id}).catch(function () {});
    if (cast.pc) { cast.pc.close(); cast.pc = null; }
    stopMedia();
    chatStop();
    var m = win.querySelector('.lv-video');
    if (m) m.innerHTML = '<div class="msg">' + ic(why === 'stopped' ? 'check' : 'warning', 48) + '<span>' + esc(WHY[why] || WHY.stopped) + '</span>' +
      '<span>You were live for ' + clock(Date.now() - cast.started) + '.</span></div>';
    var b = win.querySelector('.lv-bar');
    if (b) b.innerHTML = '<span class="sp"></span><button type="button" class="sz-btn" id="lv-done">Close</button>';
    var d = $('lv-done'); if (d) d.onclick = closeAll;
    var top = win.querySelector('.lv-top .lv-badge'); if (top) top.remove();
    setTimeout(refresh, 1000);
  }

  // ================= watching =================
  var view = {pc: null, session: null, id: null, ping: null};
  function watch(id) {
    var s = liveList.filter(function (x) { return x.id === id; })[0];
    if (!SH.session()) {
      if (confirm('Sign in to watch live streams?')) SH.signIn();
      return;
    }
    if (cast.on) { alert('End your own stream first.'); return; }
    if (view.pc) leave();
    over.hidden = false;
    var me = SH.cached && SH.cached();
    var mine = me && s && me.login && me.login.toLowerCase() === s.login;
    win.innerHTML = '<div class="lv-main"><div class="lv-top"><span class="lv-badge">LIVE</span><b>' + esc(s ? s.title : 'Live') + '</b>' +
      '<span class="t">' + ic('user', 14) + esc(s ? s.name : '') + '</span><span class="sp"></span><span class="t"><span id="lv-n">' + (s ? s.viewers : 0) + '</span>&nbsp;watching</span></div>' +
      '<div class="lv-video"><video id="lv-v" playsinline autoplay controls></video><div class="msg" id="lv-msg">' + ic('refresh', 40) + '<span>Connecting…</span></div></div>' +
      '<div class="lv-bar">' + (mine ? '' : '<button type="button" class="sz-btn" id="lv-rep">' + ic('warning', 16) + 'Report</button>') +
      '<span class="sp"></span><button type="button" class="sz-btn" id="lv-x">Close</button></div></div>' + chatHtml();
    $('lv-x').onclick = closeAll;
    var rep = $('lv-rep');
    if (rep) rep.onclick = function () {
      if (!confirm('Report this stream to the Stick Hubs helpers? If 3 people report it, it stops.')) return;
      api('/live/report', {id: id}).then(function () { rep.disabled = true; rep.textContent = 'Reported'; chatSys('Thanks! You reported this stream.'); }).catch(function (e) { chatSys(e.message); });
    };
    chatStart(id);
    var pc = view.pc = new RTCPeerConnection({iceServers: ICE, bundlePolicy: 'max-bundle'});
    view.id = id;
    var stream = new MediaStream();
    pc.ontrack = function (e) {
      stream.addTrack(e.track);
      var v = $('lv-v');
      if (v && v.srcObject !== stream) v.srcObject = stream;
      if (v) v.play().catch(function () { v.muted = true; v.play().catch(function () {}); chatSys('Sound is off. Press the speaker on the video to turn it on.'); });
      var m = $('lv-msg'); if (m) m.hidden = true;
    };
    api('/live/watch', {id: id}).then(function (r) {
      if (view.pc !== pc) return null;
      view.session = r.session;
      return pc.setRemoteDescription(new RTCSessionDescription(r.offer))
        .then(function () { return pc.createAnswer(); })
        .then(function (a) { return pc.setLocalDescription(a); })
        .then(function () { return api('/live/answer', {session: r.session, answer: {type: 'answer', sdp: pc.localDescription.sdp}}); });
    }).then(function () {
      if (view.pc !== pc) return;
      view.ping = setInterval(function () {
        api('/live/vping', {session: view.session}).then(function (p) {
          if (p.ended) { ended(p.why); return; }
          var n = $('lv-n'); if (n) n.textContent = p.viewers;
          // sometimes a viewer sends the robot a picture too, so what viewers really see gets checked
          if (p.snap && Math.random() < 0.3) {
            var img = snapshot($('lv-v'));
            if (img) api('/live/snap', {id: id, image: img}).catch(function () {});
          }
        }).catch(function () {});
      }, 30000);
    }).catch(function (e) { ended(null, e.message); });
  }
  function ended(why, text) {
    if (view.ping) { clearInterval(view.ping); view.ping = null; }
    if (view.pc) { view.pc.close(); view.pc = null; }
    var m = $('lv-msg');
    var say = text || (why === 'full' ? 'Live is resting until next month.' : why === 'robot' || why === 'reported' ? 'This stream was stopped for safety.' : 'This stream has ended.');
    if (m) { m.hidden = false; m.innerHTML = ic('check', 40) + '<span>' + esc(say) + '</span>'; }
    var v = $('lv-v'); if (v) v.srcObject = null;
    setTimeout(refresh, 800);
  }
  function leave() {
    if (view.session) api('/live/leave', {session: view.session}).catch(function () {});
    if (view.ping) clearInterval(view.ping);
    if (view.pc) view.pc.close();
    view = {pc: null, session: null, id: null, ping: null};
  }
  window.addEventListener('pagehide', function () {
    if (view.session) SH.server().then(function (server) {
      fetch(server + '/live/leave', {method: 'POST', keepalive: true, headers: {'content-type': 'application/json', authorization: 'Bearer ' + SH.session()}, body: JSON.stringify({session: view.session})});
    });
  });
  var hl = /#live=([a-z0-9]{6,20})/.exec(location.hash);
  if (hl) setTimeout(function () { watch(hl[1]); }, 1500);
})();
