(function () {
  var SERVER = 'https://stick-hubs-server.stickmanx2015.workers.dev';
  var SITEKEY = '0x4AAAAAAGnMyzHj9LPZ7cjr';
  var DOMAIN = 'skyclouds.bitbucket.io';
  var KEY = 'skycloud-session';
  var $ = function (id) { return document.getElementById(id); };

  // ---- Windows 7 style icons (glossy, no emoji)
  var G = function (id, a, b, c) {
    return '<linearGradient id="k' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + a + '"/>' +
      (c ? '<stop offset=".5" stop-color="' + b + '"/><stop offset="1" stop-color="' + c + '"/>' : '<stop offset="1" stop-color="' + b + '"/>') + '</linearGradient>';
  };
  var DEFS = '<defs>' + G('Gold', '#fff4a8', '#ffcf2e', '#e08f00') + G('Blue', '#a8d8ff', '#2f8ae5', '#1452a8') + G('Red', '#ffa392', '#e2412d', '#a01a10') +
    G('Green', '#a6ea86', '#3cb22c', '#1f7d18') + G('Steel', '#fbfcfd', '#bcc5cf', '#7a8693') + G('Paper', '#ffffff', '#dbe6f3') + G('Env', '#fffbe6', '#f1d77a') +
    G('Sky', '#e9f6ff', '#8fcaf5', '#3a8fd8') + '<linearGradient id="kShine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>';
  var I = {
    mail: '<rect x="3" y="7" width="26" height="19" rx="2" fill="url(#kEnv)" stroke="#9a6a00" stroke-width="1.5"/><path d="M4 8.5 L16 18 L28 8.5" fill="none" stroke="#9a6a00" stroke-width="1.5" stroke-linejoin="round"/><rect x="5" y="9" width="22" height="3" fill="url(#kShine)" opacity=".6"/>',
    inbox: '<path d="M3 17 L7 6 H25 L29 17 V26 H3 Z" fill="url(#kSteel)" stroke="#4f5b68" stroke-width="1.4" stroke-linejoin="round"/><path d="M3 17 H11 L13 20 H19 L21 17 H29 V26 H3 Z" fill="url(#kBlue)" stroke="#13407f" stroke-width="1.4" stroke-linejoin="round"/><rect x="5" y="18" width="22" height="3" fill="url(#kShine)" opacity=".6"/><path d="M16 4 V13 M12 9.5 L16 13.5 L20 9.5" stroke="#1f7d18" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    send: '<path d="M3 15 L29 4 L22 28 L15 19 Z" fill="url(#kSky)" stroke="#1f5fa3" stroke-width="1.5" stroke-linejoin="round"/><path d="M29 4 L15 19 L14 27 L18.5 22.5" fill="url(#kBlue)" stroke="#1f5fa3" stroke-width="1.5" stroke-linejoin="round"/><path d="M6 15 L26 6.5" stroke="#fff" stroke-width="1.4" opacity=".8"/>',
    pen: '<rect x="4" y="3" width="18" height="24" rx="1.5" fill="url(#kPaper)" stroke="#6f8db3" stroke-width="1.3"/><path d="M8 9 H18 M8 13 H18 M8 17 H14" stroke="#9fb2c9" stroke-width="1.5"/><path d="M27 9 L30 12 L17 25 L13 26 L14 22 Z" fill="url(#kGold)" stroke="#9a6000" stroke-width="1.2" stroke-linejoin="round"/><path d="M27 9 L30 12 L28.5 13.5 L25.5 10.5 Z" fill="url(#kRed)" stroke="#7a1208" stroke-width="1"/>',
    trash: '<path d="M7 10 H25 L23.5 28 H8.5 Z" fill="url(#kSteel)" stroke="#4f5b68" stroke-width="1.4" stroke-linejoin="round"/><rect x="5" y="6" width="22" height="4" rx="1" fill="url(#kSteel)" stroke="#4f5b68" stroke-width="1.3"/><path d="M13 3.5 H19 V6 H13 Z" fill="none" stroke="#4f5b68" stroke-width="1.3"/><path d="M12 13 V25 M16 13 V25 M20 13 V25" stroke="#6b7785" stroke-width="1.4"/><rect x="9" y="11" width="3" height="15" fill="url(#kShine)" opacity=".7"/>',
    star: '<path d="M16 2.5 L20.1 11 L29.4 12.2 L22.6 18.6 L24.3 27.8 L16 23.3 L7.7 27.8 L9.4 18.6 L2.6 12.2 L11.9 11 Z" fill="url(#kGold)" stroke="#9a6000" stroke-width="1.3" stroke-linejoin="round"/><path d="M16 5.5 L19 12 L26 13 L16 15 L6 13 L13 12 Z" fill="url(#kShine)" opacity=".7"/>',
    starOff: '<path d="M16 2.5 L20.1 11 L29.4 12.2 L22.6 18.6 L24.3 27.8 L16 23.3 L7.7 27.8 L9.4 18.6 L2.6 12.2 L11.9 11 Z" fill="#f4f6f9" stroke="#9aa6b4" stroke-width="1.3" stroke-linejoin="round"/>',
    reply: '<path d="M13 6 L3 15 L13 24 V19 C20 19 25 21 29 27 C28 18 23 12 13 11 Z" fill="url(#kBlue)" stroke="#13407f" stroke-width="1.4" stroke-linejoin="round"/><path d="M12 9 L6 14.5 H14 C20 15 23 17 25 19" fill="none" stroke="#fff" stroke-width="1.2" opacity=".6"/>',
    replyall: '<path d="M10 6 L1 15 L10 24" fill="none" stroke="#13407f" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><path d="M17 6 L7 15 L17 24 V19 C23 19 27 21 30 27 C29 18 25 12 17 11 Z" fill="url(#kBlue)" stroke="#13407f" stroke-width="1.4" stroke-linejoin="round"/>',
    forward: '<path d="M19 6 L29 15 L19 24 V19 C12 19 7 21 3 27 C4 18 9 12 19 11 Z" fill="url(#kGreen)" stroke="#155f10" stroke-width="1.4" stroke-linejoin="round"/><path d="M20 9 L26 14.5 H18 C12 15 9 17 7 19" fill="none" stroke="#fff" stroke-width="1.2" opacity=".6"/>',
    warning: '<path d="M16 3 L30 28 H2 Z" fill="url(#kGold)" stroke="#9a6000" stroke-width="1.5" stroke-linejoin="round"/><path d="M16 11 V19" stroke="#2b1d00" stroke-width="3" stroke-linecap="round"/><circle cx="16" cy="23.5" r="1.8" fill="#2b1d00"/>',
    search: '<circle cx="13" cy="13" r="8.5" fill="url(#kSky)" stroke="#1f5fa3" stroke-width="2.2"/><path d="M8 10 C9 7 12 6 14.5 6.5" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M19.5 19.5 L28 28" stroke="#5a4020" stroke-width="4.5" stroke-linecap="round"/>',
    save: '<rect x="4" y="4" width="24" height="24" rx="2" fill="url(#kBlue)" stroke="#13407f" stroke-width="1.4"/><rect x="9" y="4" width="14" height="9" fill="url(#kPaper)" stroke="#13407f" stroke-width="1"/><rect x="8" y="17" width="16" height="11" fill="#e8eef6" stroke="#13407f" stroke-width="1"/><rect x="18" y="5.5" width="3" height="6" fill="#13407f"/>',
    key: '<circle cx="10" cy="16" r="6.5" fill="url(#kGold)" stroke="#9a6000" stroke-width="1.5"/><circle cx="9" cy="16" r="2.2" fill="#fff" stroke="#9a6000"/><path d="M16 15 H29 V19 H26 V22 H22 V19 H16 Z" fill="url(#kGold)" stroke="#9a6000" stroke-width="1.3" stroke-linejoin="round"/>',
    signout: '<rect x="3" y="4" width="15" height="24" rx="1.5" fill="url(#kSteel)" stroke="#4f5b68" stroke-width="1.3"/><path d="M14 16 H28 M23 11 L28 16 L23 21" stroke="#a01a10" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    back: '<path d="M14 5 L3 16 L14 27 V21 H28 V11 H14 Z" fill="url(#kBlue)" stroke="#13407f" stroke-width="1.4" stroke-linejoin="round"/><rect x="5" y="12" width="22" height="3" fill="url(#kShine)" opacity=".7"/>',
    draft: '<rect x="5" y="3" width="20" height="26" rx="1.5" fill="url(#kPaper)" stroke="#6f8db3" stroke-width="1.3"/><path d="M9 9 H21 M9 13 H21 M9 17 H17" stroke="#9fb2c9" stroke-width="1.5"/><path d="M26 14 L29 17 L19 27 L15 28 L16 24 Z" fill="url(#kGold)" stroke="#9a6000" stroke-width="1.2" stroke-linejoin="round"/>',
    block: '<circle cx="16" cy="16" r="12.5" fill="url(#kRed)" stroke="#7a1208" stroke-width="1.5"/><path d="M8 16 H24" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M8 9 C11 5 18 4 23 7" stroke="#fff" stroke-width="1.5" fill="none" opacity=".6"/>',
    check: '<circle cx="16" cy="16" r="13" fill="url(#kGreen)" stroke="#155f10" stroke-width="1.5"/><path d="M9 16.5 L14 21 L23 11" stroke="#fff" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    picture: '<rect x="3" y="5" width="26" height="22" rx="2" fill="url(#kPaper)" stroke="#4f5b68" stroke-width="1.4"/><rect x="6" y="8" width="20" height="16" fill="url(#kSky)"/><path d="M6 24 L13 15 L18 21 L21 18 L26 24 Z" fill="url(#kGreen)"/><circle cx="21" cy="12" r="2.2" fill="#ffe066"/>',
    cloud: '<path d="M8 25 C2 25 1 18 6 16 C5 10 12 7 16 11 C18 4 28 4 29 12 C33 12 33 19 30 21 C30 24 28 25 26 25 Z" fill="url(#kSky)" stroke="#1f5fa3" stroke-width="1.5" stroke-linejoin="round"/>'
  };
  function ic(name, size) {
    return '<svg class="ico" width="' + (size || 16) + '" height="' + (size || 16) + '" viewBox="0 0 32 32" aria-hidden="true" focusable="false">' + DEFS + (I[name] || '') + '</svg>';
  }
  function paint(root) {
    var list = (root || document).querySelectorAll('[data-i]');
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (!el.querySelector(':scope > svg.ico')) el.insertAdjacentHTML('afterbegin', ic(el.getAttribute('data-i')));
    }
  }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); }
  function addr(login) { return login + '@' + DOMAIN; }
  function when(t, long) {
    var d = new Date(t), now = new Date();
    if (long) return d.toLocaleString([], {weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'});
    if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
    if (now - d < 6 * 864e5) return d.toLocaleDateString([], {weekday: 'short'});
    return d.toLocaleDateString([], {day: 'numeric', month: 'short'});
  }
  // mail text: safe HTML, Skycloud addresses and Stick Hubs links clickable, quoted lines grey
  function render(text) {
    return esc(text).split('\n').map(function (line) {
      line = line.replace(/\bhttps?:\/\/(stick-hubs\.github\.io|skyclouds\.bitbucket\.io)(\/[^\s<]*)?/g, function (m) { return '<a href="' + m + '" target="_blank" rel="noopener">' + m + '</a>'; })
        .replace(/\b([a-z0-9-]{1,39})@skyclouds\.bitbucket\.io\b/gi, '<a href="#" data-to="$1">$&</a>');
      return /^&gt;/.test(line) ? '<span class="q">' + line + '</span>' : line;
    }).join('\n');
  }
  // a picture, or a coloured square with the first letter
  var COLORS = ['#2a6ab8', '#2f9a2a', '#c8452c', '#d77a00', '#8e24aa', '#00897b', '#b8860b', '#455a64'];
  function face(login, url) {
    login = String(login || '?');
    if (login === 'Stick Hubs') return '<span class="av sys">' + ic('cloud', 22) + '</span>';
    if (url) return '<img class="av" src="' + esc(url) + '" alt="">';
    var h = 0;
    for (var i = 0; i < login.length; i++) h = (h * 31 + login.charCodeAt(i)) >>> 0;
    return '<span class="av" style="background:linear-gradient(180deg,rgba(255,255,255,.35),rgba(255,255,255,0) 50%),' + COLORS[h % COLORS.length] + '">' + esc(login.charAt(0)) + '</span>';
  }
  function toast(text, icon) {
    var t = $('toast');
    t.innerHTML = ic(icon || 'check') + '<span>' + esc(text) + '</span>';
    t.hidden = false;
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { t.hidden = true; }, 3200);
  }

  // ---- signing in (uses the Stick Hubs account server)
  var token = '';
  try {
    var m = /[#&]session=([a-z0-9]{20,80})/i.exec(location.hash);
    if (m) { localStorage.setItem(KEY, m[1]); history.replaceState(null, '', location.pathname + location.search); }
    token = localStorage.getItem(KEY) || '';
  } catch (e) { /* storage off */ }
  var se = /[#&]signin-error=([^&]*)/.exec(location.hash);
  if (se) { $('signin-err').textContent = decodeURIComponent(se[1]); history.replaceState(null, '', location.pathname); }

  function api(path, body) {
    var opts = {headers: {authorization: 'Bearer ' + token}};
    if (body) { opts.method = 'POST'; opts.headers['content-type'] = 'application/json'; opts.body = JSON.stringify(body); }
    return fetch(SERVER + path, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.status === 401) { signedOut(); throw new Error(j.error || 'Please sign in again.'); }
        if (!r.ok) { var e = new Error(j.error || 'Something went wrong. Try again.'); e.data = j; throw e; }
        return j;
      });
    }, function () { throw new Error('Can\'t reach Skycloud. Check your internet.'); });
  }
  function signedOut() {
    token = '';
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    $('app').hidden = true; $('me').hidden = true; $('welcome').hidden = false;
    document.title = 'Skycloud Mail';
  }
  $('signin').onclick = function () { location.href = SERVER + '/auth/login?return=' + encodeURIComponent(location.origin + location.pathname); };
  // Security: passkeys and password for Skyclouds sign-in
  (function () {
    var so = $('signout');
    if (!so || $('security')) return;
    var sec = document.createElement('a'); sec.className = 'btn'; sec.id = 'security'; sec.href = SERVER + '/sky/security';
    sec.textContent = 'Security'; sec.title = 'Add a passkey or a password'; sec.style.textDecoration = 'none';
    so.parentNode.insertBefore(sec, so);
  })();
  $('signout').onclick = function () {
    fetch(SERVER + '/auth/logout', {method: 'POST', headers: {authorization: 'Bearer ' + token}}).catch(function () {});
    signedOut();
  };

  // ---- the mailbox
  var FOLDERS = [['inbox', 'Inbox', 'inbox'], ['starred', 'Starred', 'star'], ['sent', 'Sent', 'send'], ['drafts', 'Drafts', 'draft'], ['trash', 'Deleted', 'trash']];
  var state = {folder: 'inbox', q: '', mail: [], boxes: {}, open: null, me: null, contacts: []};
  var myLogin = '';
  function mineMail(m) { return m.fromLogin === myLogin; }
  function tick(m) {
    if (!mineMail(m) || m.folder === 'drafts') return '';
    return m.seen ? '<span class="tick seen" title="Opened">' + ic('check', 13) + 'Seen</span>' : '<span class="tick" title="Not opened yet">' + ic('send', 13) + 'Sent</span>';
  }

  function folders() {
    $('folders').innerHTML = FOLDERS.map(function (f) {
      var b = state.boxes[f[0]] || {}, n = f[0] === 'inbox' ? b.unread : f[0] === 'drafts' ? b.total : 0;
      return '<button type="button" class="fold" data-f="' + f[0] + '" aria-current="' + (state.folder === f[0]) + '">' + ic(f[2]) + f[1] + (n ? '<span class="n">' + n + '</span>' : '') + '</button>';
    }).join('');
    var name = FOLDERS.filter(function (f) { return f[0] === state.folder; })[0];
    $('ftitle').innerHTML = ic(name[2], 18) + name[1];
    var u = (state.boxes.inbox || {}).unread || 0;
    document.title = (u ? '(' + u + ') ' : '') + 'Skycloud Mail';
  }

  function rows() {
    if (!state.mail.length) {
      $('rows').innerHTML = '<div class="none">' + ic(state.q ? 'search' : 'cloud', 40) + (state.q ? 'No emails match "' + esc(state.q) + '".' : state.folder === 'inbox' ? 'Your inbox is empty. Send a friend an email!' : 'Nothing here.') + '</div>';
      return;
    }
    $('rows').innerHTML = state.mail.map(function (m) {
      var who = state.folder === 'sent' || state.folder === 'drafts' || mineMail(m) ? 'To: ' + (m.to.join(', ') || '(nobody yet)') : m.from;
      return '<div class="row' + (m.unread ? ' unread' : '') + '" role="option" tabindex="0" data-id="' + m.id + '" aria-selected="' + (state.open === m.id) + '">' +
        '<span class="f">' + esc(who) + '</span><span class="d">' + when(m.created) + '</span>' +
        '<span class="s">' + (m.pic ? '<span class="pc">' + ic('picture', 14) + '</span>' : '') + esc(m.subject || '(no subject)') + '</span><span class="p">' + esc((m.snippet || '').replace(/\s+/g, ' ')) + '</span>' +
        (m.starred ? '<span class="st">' + ic('star', 14) + '</span>' : '') + (tick(m) ? '<span class="tk">' + tick(m) + '</span>' : '') + '</div>';
    }).join('');
  }

  function load(keepOpen) {
    var qs = '?folder=' + state.folder + (state.q ? '&q=' + encodeURIComponent(state.q) : '');
    return api('/mail/list' + qs).then(function (j) {
      state.mail = j.mail; state.boxes = j.boxes; state.me = j.me;
      $('me-name').textContent = j.me.name;
      $('me-addr').textContent = j.me.address;
      myLogin = j.me.login.toLowerCase();
      $('me-av').outerHTML = face(j.me.login, j.me.avatar).replace('class="av"', 'class="av" id="me-av"');
      $('welcome').hidden = true; $('me').hidden = false; $('app').hidden = false;
      folders(); rows();
      if (!keepOpen) blank();
    }).catch(function (e) {
      if (token) $('rows').innerHTML = '<div class="none">' + ic('warning', 32) + esc(e.message) + '</div>';
    });
  }

  function blank() {
    state.open = null;
    $('tools').hidden = true;
    $('msg').innerHTML = '<div class="blank">' + ic('mail', 56) + 'Pick an email to read it.<br>Your address: <b>' + esc(state.me ? state.me.address : '') + '</b></div>';
    $('app').classList.remove('reading');
  }

  function contacts() {
    api('/mail/contacts').then(function (j) {
      state.contacts = j.contacts;
      state.faces = state.faces || {};
      j.contacts.forEach(function (p) { state.faces[p.login] = p.avatar; });
      if (state.me) state.faces[state.me.login.toLowerCase()] = state.me.avatar;
      $('contacts').innerHTML = j.contacts.length ? j.contacts.map(function (c) {
        return '<button type="button" class="contact" data-to="' + esc(c.addr) + '" title="Mail ' + esc(c.address) + '">' +
          face(c.login, c.avatar) + '<span>' + esc(c.name) + '</span></button>';
      }).join('') : '<p class="empty">No friends yet. Add friends on <a href="https://stick-hubs.github.io/friends.html">Stick Hubs</a> to mail them.</p>';
    }).catch(function () {});
  }

  function open(id) {
    var m0 = state.mail.filter(function (m) { return m.id === id; })[0];
    if (m0 && state.folder === 'drafts') { compose({draft: m0.id, to: m0.to, subject: m0.subject, body: null}); return; }
    state.open = id;
    rows();
    $('app').classList.add('reading');
    $('msg').innerHTML = '<div class="blank">Opening…</div>';
    api('/mail/read?id=' + encodeURIComponent(id)).then(function (j) {
      if (state.open !== id) return;
      var m = j.mail;
      state.current = j;
      if (m0 && m0.unread) { m0.unread = false; if (state.boxes.inbox && m.folder === 'inbox') state.boxes.inbox.unread = Math.max(0, state.boxes.inbox.unread - 1); folders(); rows(); }
      $('tools').hidden = false;
      var mine = mineMail(m), sys = !!m.system;
      var show = function (sel, on) { $('tools').querySelector('[data-act="' + sel + '"]').hidden = !on; };
      show('restore', m.folder === 'trash');
      show('trash', true);
      show('report', !mine && !sys && m.folder !== 'trash');
      show('unread', !mine && m.folder === 'inbox');
      show('reply', !sys);
      show('forward', true);
      show('replyall', !sys && m.to.length > 1);
      var starBtn = $('tools').querySelector('[data-act="star"]');
      starBtn.innerHTML = ic(m.starred ? 'star' : 'starOff') + (m.starred ? 'Starred' : 'Star');
      var list = j.thread.length ? j.thread : [m];
      $('msg').innerHTML = '<h1>' + esc(m.subject || '(no subject)') + '</h1>' + list.map(function (t, i) {
        var last = i === list.length - 1;
        return '<article class="mail' + (last || t.id === m.id ? '' : ' small') + '">' +
          '<div class="mh">' + face(t.system ? 'Stick Hubs' : t.from, t.system ? null : (state.faces || {})[t.fromLogin]) + '<div><b>' + esc(t.system ? 'Stick Hubs' : t.from) + '</b> <span class="to">&lt;' + esc(t.system ? 'news@' + DOMAIN : addr(t.from)) + '&gt;</span><div class="to">To: ' + esc(t.to.map(addr).join(', ')) + '</div></div>' +
          '<div class="when">' + esc(when(t.created, true)) + (tick(t) ? '<br>' + tick(t) : '') + '</div></div><div class="mb">' + (t.pic ? '<img class="pic" data-pic="' + esc(t.pic) + '" alt="Picture in this email">' : '') + render(t.body) + '</div></article>';
      }).join('') + (mine ? (m.seen ? '<p class="hint seenline">' + ic('check', 13) + ' Seen by ' + m.seen + ' of ' + m.to.length + '</p>' : '<p class="hint seenline">Not opened yet.</p>') :
        sys ? '<p class="hint">This is news from Stick Hubs. You can\'t reply to it.</p>' : '<p class="hint">Is this mean or unsafe? Press <b>Report</b>, or <a href="#" id="blockit">block ' + esc(m.from) + '</a> so they can\'t mail you.</p>');
      loadPics();
      var b = $('blockit');
      if (b) b.onclick = function (e) {
        e.preventDefault();
        if (!confirm('Block ' + m.from + '? They won\'t be able to mail or chat with you, and their emails go to Deleted.')) return;
        api('/mail/action', {action: 'block', login: m.from}).then(function () { toast(m.from + ' is blocked.', 'block'); load(); }).catch(function (e2) { toast(e2.message, 'warning'); });
      };
      $('msg').scrollTop = 0;
    }).catch(function (e) { $('msg').innerHTML = '<div class="blank">' + ic('warning', 32) + esc(e.message) + '</div>'; });
  }

  function act(action) {
    var j = state.current;
    if (!j) return;
    var m = j.mail, me = state.me.addr;
    if (action === 'reply' || action === 'replyall' || action === 'forward') {
      var quote = '\n\n\n--- ' + when(m.created, true) + ', ' + m.from + ' wrote:\n' + m.body.split('\n').map(function (l) { return '> ' + l; }).join('\n');
      var to = action === 'forward' ? [] : action === 'reply' ? [mineMail(m) ? m.to[0] : m.from] :
        [m.from].concat(m.to).filter(function (x, i, a) { return x !== me && a.indexOf(x) === i; });
      var subj = (action === 'forward' ? 'Fwd: ' : 'Re: ') + String(m.subject || '').replace(/^((re|fwd?):\s*)+/i, '');
      compose({to: to.length ? to : [], subject: subj, body: quote, reply: action === 'forward' ? null : m.id});
      return;
    }
    var payload = {action: action, ids: [m.id]};
    if (action === 'star') payload.action = m.starred ? 'unstar' : 'star';
    if (action === 'report' && !confirm('Report this email to the Stick Hubs helpers? It will be moved to Deleted.')) return;
    api('/mail/action', payload).then(function () {
      if (payload.action === 'star' || payload.action === 'unstar') { m.starred = payload.action === 'star'; toast(m.starred ? 'Starred' : 'Star removed', 'star'); load(true).then(function () { open(m.id); }); return; }
      toast({trash: m.folder === 'trash' ? 'Deleted forever' : 'Moved to Deleted', restore: 'Moved back', report: 'Thanks! The helpers will look at it.', unread: 'Marked as unread'}[action] || 'Done', action === 'report' ? 'check' : action === 'trash' ? 'trash' : 'check');
      load();
    }).catch(function (e) { toast(e.message, 'warning'); });
  }
  // in Deleted, "Delete" removes the email forever
  $('tools').addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    if (!b) return;
    var a = b.getAttribute('data-act');
    if (a === 'trash' && state.current && state.current.mail.folder === 'trash') {
      if (!confirm('Delete this email forever? You can\'t get it back.')) return;
      api('/mail/action', {action: 'delete', ids: [state.current.mail.id]}).then(function () { toast('Deleted forever', 'trash'); load(); }).catch(function (er) { toast(er.message, 'warning'); });
      return;
    }
    act(a);
  });

  $('folders').addEventListener('click', function (e) {
    var b = e.target.closest('[data-f]');
    if (!b) return;
    state.folder = b.getAttribute('data-f'); state.q = ''; $('q').value = '';
    load();
  });
  $('rows').addEventListener('click', function (e) { var r = e.target.closest('.row'); if (r) open(r.getAttribute('data-id')); });
  $('rows').addEventListener('keydown', function (e) {
    var r = e.target.closest('.row');
    if (!r) return;
    if (e.key === 'Enter') open(r.getAttribute('data-id'));
    if (e.key === 'ArrowDown' && r.nextElementSibling) { e.preventDefault(); r.nextElementSibling.focus(); }
    if (e.key === 'ArrowUp' && r.previousElementSibling) { e.preventDefault(); r.previousElementSibling.focus(); }
  });
  $('back').onclick = function () { blank(); rows(); };
  $('sform').onsubmit = function (e) { e.preventDefault(); state.q = $('q').value.trim(); load(); };
  $('q').addEventListener('search', function () { if (!$('q').value) { state.q = ''; load(); } });
  $('contacts').addEventListener('click', function (e) { var c = e.target.closest('[data-to]'); if (c) compose({to: [c.getAttribute('data-to')]}); });
  $('msg').addEventListener('click', function (e) {
    var a = e.target.closest('a[data-to]');
    if (a) { e.preventDefault(); compose({to: [a.getAttribute('data-to').toLowerCase()]}); }
    var s = e.target.closest('.mail.small');
    if (s) s.classList.remove('small');
  });
  $('new').onclick = function () { compose({}); };

  // ---- writing an email
  var c = {to: [], ok: {}, draft: null, reply: null, cfToken: '', cfId: null, dirty: false, pic: null, picUrl: null};
  function chips() {
    var box = $('chips'), input = $('to-in');
    box.querySelectorAll('.chip').forEach(function (n) { n.remove(); });
    c.to.forEach(function (name) {
      var s = document.createElement('span');
      s.className = 'chip' + (c.ok[name] === false ? ' bad' : '');
      s.title = typeof c.ok['_' + name] === 'string' ? c.ok['_' + name] : addr(name);
      s.innerHTML = esc(addr(name)) + '<button type="button" aria-label="Remove ' + esc(name) + '">&#x2715;</button>';
      s.querySelector('button').onclick = function () { c.to = c.to.filter(function (x) { return x !== name; }); chips(); sugg(); };
      box.insertBefore(s, input);
    });
  }
  function addTo(text) {
    String(text).split(/[\s,;]+/).forEach(function (raw) {
      var name = raw.trim().toLowerCase().replace(/^@/, '').replace(/@skyclouds?(\.bitbucket\.io)?$/, '');
      if (!name || c.to.indexOf(name) >= 0) return;
      if (!/^[a-z0-9-]{1,39}$/.test(name)) { $('cerr').textContent = '"' + raw + '" isn\'t a Skycloud address. It looks like name@' + DOMAIN; return; }
      c.to.push(name);
      api('/mail/check?to=' + encodeURIComponent(name)).then(function (j) {
        c.ok[name] = !!j.ok; c.ok['_' + name] = j.ok ? '' : j.error;
        if (!j.ok) $('cerr').textContent = j.error;
        chips();
      }).catch(function () {});
    });
    chips(); sugg();
  }
  function sugg() {
    var typed = $('to-in').value.trim().toLowerCase();
    var list = state.contacts.filter(function (p) { return c.to.indexOf(p.addr) < 0 && (!typed || p.addr.indexOf(typed) >= 0 || p.name.toLowerCase().indexOf(typed) >= 0); }).slice(0, 6);
    $('sugg').innerHTML = list.map(function (p) { return '<button type="button" data-to="' + esc(p.addr) + '">' + esc(p.name) + '</button>'; }).join('');
    $('allf-row').hidden = !state.contacts.length;
  }
  $('sugg').addEventListener('click', function (e) { var b = e.target.closest('[data-to]'); if (b) { addTo(b.getAttribute('data-to')); $('to-in').value = ''; sugg(); $('to-in').focus(); } });
  $('chips').addEventListener('click', function () { $('to-in').focus(); });
  $('to-in').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ',' || e.key === ';' || e.key === ' ' || e.key === 'Tab') {
      if (this.value.trim()) { if (e.key !== 'Tab') e.preventDefault(); addTo(this.value); this.value = ''; sugg(); }
    } else if (e.key === 'Backspace' && !this.value && c.to.length) { c.to.pop(); chips(); sugg(); }
  });
  $('to-in').addEventListener('input', function () { $('cerr').textContent = ''; c.dirty = true; sugg(); });
  $('to-in').addEventListener('blur', function () { if (this.value.trim()) { addTo(this.value); this.value = ''; } });
  $('subj').addEventListener('input', function () { c.dirty = true; });
  $('body').addEventListener('input', function () { c.dirty = true; });

  // the Cloudflare "I am human" box
  function captcha() {
    if (!window.turnstile) {
      if (!document.getElementById('cf-js')) {
        var s = document.createElement('script');
        s.id = 'cf-js'; s.async = true;
        s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=skyCf';
        document.head.appendChild(s);
      }
      return;
    }
    c.cfToken = '';
    if (c.cfId != null) { window.turnstile.reset(c.cfId); return; }
    c.cfId = window.turnstile.render('#cf', {
      sitekey: SITEKEY, theme: 'light', action: 'send-mail',
      callback: function (t) { c.cfToken = t; $('cerr').textContent = ''; },
      'expired-callback': function () { c.cfToken = ''; },
      'error-callback': function () { c.cfToken = ''; $('cerr').textContent = 'The "I am human" check didn\'t load. Try again.'; }
    });
  }
  window.skyCf = captcha;

  function compose(o) {
    c.to = (o.to || []).slice(); c.ok = {}; c.draft = o.draft || null; c.reply = o.reply || null; c.dirty = false;
    setPic(o.pic || null, o.picUrl || null);
    $('ctitle').textContent = o.draft ? 'Draft' : o.reply ? 'Reply' : /^Fwd:/.test(o.subject || '') ? 'Forward' : 'New mail';
    $('subj').value = o.subject || '';
    $('body').value = o.body || '';
    $('to-in').value = ''; $('cerr').textContent = '';
    $('cover').hidden = false;
    chips(); sugg();
    c.to.forEach(function (n) {
      api('/mail/check?to=' + encodeURIComponent(n)).then(function (j) { c.ok[n] = !!j.ok; c.ok['_' + n] = j.ok ? '' : j.error; if (!j.ok) $('cerr').textContent = j.error; chips(); }).catch(function () {});
    });
    if (o.draft && o.body == null) {
      api('/mail/read?id=' + encodeURIComponent(o.draft)).then(function (j) { $('body').value = j.mail.body; }).catch(function () {});
    }
    captcha();
    setTimeout(function () { (c.to.length ? (o.reply ? $('body') : $('subj')) : $('to-in')).focus(); if (o.reply) $('body').setSelectionRange(0, 0); }, 30);
  }
  function close() { $('cover').hidden = true; }
  function saveDraft(quiet) {
    if ($('to-in').value.trim()) { addTo($('to-in').value); $('to-in').value = ''; }
    return api('/mail/draft', {id: c.draft, to: c.to, subject: $('subj').value, body: $('body').value}).then(function (j) {
      c.draft = j.id; c.dirty = false;
      if (!quiet) toast('Saved in Drafts', 'save');
      if (state.folder === 'drafts') load(true);
    });
  }
  $('savedraft').onclick = function () { saveDraft().catch(function (e) { $('cerr').textContent = e.message; }); };
  $('cx').onclick = function () {
    var has = c.dirty && (c.to.length || $('subj').value.trim() || $('body').value.trim());
    if (has) saveDraft(true).then(function () { toast('Saved in Drafts', 'save'); }).catch(function () {});
    close();
  };
  $('discard').onclick = function () {
    if ((c.dirty || c.draft) && !confirm('Throw this email away?')) return;
    if (c.draft) api('/mail/action', {action: 'delete', ids: [c.draft]}).then(function () { if (state.folder === 'drafts') load(); }).catch(function () {});
    close();
  };
  $('cover').addEventListener('keydown', function (e) { if (e.key === 'Escape') $('cx').click(); });
  $('send').onclick = function () {
    if ($('to-in').value.trim()) { addTo($('to-in').value); $('to-in').value = ''; }
    $('cerr').textContent = '';
    if (!c.to.length) { $('cerr').textContent = 'Who is it for? Type an address in "To".'; return; }
    var bad = c.to.filter(function (n) { return c.ok[n] === false; });
    if (bad.length) { $('cerr').textContent = c.ok['_' + bad[0]] || 'You can\'t mail ' + bad[0] + '.'; return; }
    if (!$('subj').value.trim() && !$('body').value.trim() && !c.pic) { $('cerr').textContent = 'Write something first.'; return; }
    if (c.picBusy) { $('cerr').textContent = 'Wait a moment, the robot is still checking your picture.'; return; }
    if (!c.cfToken) { $('cerr').textContent = 'Click the "I am human" box first.'; return; }
    // Undo send: wait 10 seconds before it really goes
    var mail = {to: c.to.slice(), subject: $('subj').value, body: $('body').value, token: c.cfToken, reply: c.reply, draft: c.draft, pic: c.pic};
    var again = {to: c.to.slice(), subject: mail.subject, body: mail.body, reply: c.reply, draft: c.draft, pic: c.pic, picUrl: c.picUrl};
    close();
    pending.mail = mail;
    var left = 10, t = $('toast');
    var draw = function () { t.innerHTML = ic('send') + '<span>Sending in <span class="count">' + left + '</span> s</span><button type="button" class="btn" id="undo">Undo</button>'; $('undo').onclick = undo; };
    var undo = function () {
      clearInterval(pending.timer); pending.mail = null; t.hidden = true;
      compose(again);
      c.cfToken = mail.token; // it wasn't used, so it still works
      $('ctitle').textContent = 'Not sent';
    };
    clearTimeout(toast.t);
    t.hidden = false;
    draw();
    pending.timer = setInterval(function () {
      left--;
      if (left > 0) { t.querySelector('.count').textContent = left; return; }
      clearInterval(pending.timer);
      reallySend();
    }, 1000);
  };
  var pending = {mail: null, timer: null};
  function reallySend() {
    var mail = pending.mail;
    if (!mail) return;
    pending.mail = null;
    api('/mail/send', mail).then(function (j) {
      toast(j.hidden ? 'Sent! Some words were hidden to keep it safe.' : 'Sent!', 'send');
      if (state.folder === 'sent' || state.folder === 'drafts') load(); else if (state.open) load(true); else load();
    }).catch(function (e) {
      toast(e.message, 'warning');
      compose({to: mail.to, subject: mail.subject, body: mail.body, reply: mail.reply, draft: mail.draft, pic: mail.pic});
      $('cerr').textContent = e.message;
    });
  }
  // closing the page while waiting: send it now
  window.addEventListener('pagehide', function () {
    if (!pending.mail) return;
    clearInterval(pending.timer);
    fetch(SERVER + '/mail/send', {method: 'POST', keepalive: true, headers: {authorization: 'Bearer ' + token, 'content-type': 'application/json'}, body: JSON.stringify(pending.mail)});
    pending.mail = null;
  });

  // ---- pictures
  function setPic(id, url) {
    c.pic = id; c.picUrl = url; c.picBusy = false;
    $('picbox').innerHTML = id ? (url ? '<img src="' + esc(url) + '" alt="">' : '') + '<button type="button" class="btn" id="rmpic">Remove picture</button>' : '';
    if (id) $('rmpic').onclick = function () { setPic(null, null); };
  }
  $('addpic').onclick = function () { $('picfile').value = ''; $('picfile').click(); };
  $('picfile').onchange = function () {
    var f = this.files && this.files[0];
    if (!f) return;
    if (!/^image\//.test(f.type)) { $('cerr').textContent = 'That isn\'t a picture.'; return; }
    c.picBusy = true;
    $('picbox').innerHTML = '<span class="msg">The robot is checking your picture…</span>';
    shrink(f).then(function (data) {
      return api('/mail/picture', {image: data}).then(function (r) { setPic(r.pic, data); c.dirty = true; });
    }).catch(function (e) {
      c.picBusy = false;
      $('picbox').innerHTML = '<span class="msg" style="color:#b3261e">' + esc(e.message) + '</span>';
    });
  };
  // make the picture at most 1024 pixels wide or tall, as a JPEG
  function shrink(file) {
    return new Promise(function (ok, no) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var k = Math.min(1, 1024 / Math.max(img.width, img.height));
        var cv = document.createElement('canvas');
        cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
        var g = cv.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
        g.drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        var q = 0.85, data = cv.toDataURL('image/jpeg', q);
        while (data.length > 500000 && q > 0.4) { q -= 0.15; data = cv.toDataURL('image/jpeg', q); }
        ok(data);
      };
      img.onerror = function () { URL.revokeObjectURL(url); no(new Error('Couldn\'t open that picture.')); };
      img.src = url;
    });
  }
  // pictures in emails need the sign-in, so they're fetched and shown as blobs
  var picCache = {};
  function loadPics() {
    Array.prototype.forEach.call(document.querySelectorAll('img[data-pic]'), function (im) {
      var id = im.getAttribute('data-pic');
      im.onclick = function () { im.classList.toggle('big'); };
      if (picCache[id]) { im.src = picCache[id]; return; }
      fetch(SERVER + '/mail/pic?id=' + encodeURIComponent(id), {headers: {authorization: 'Bearer ' + token}})
        .then(function (r) { if (!r.ok) throw new Error(); return r.blob(); })
        .then(function (b) { picCache[id] = URL.createObjectURL(b); im.src = picCache[id]; })
        .catch(function () { im.replaceWith(document.createTextNode('[picture not available]')); });
    });
  }

  // ---- All my friends
  $('allf').onclick = function () {
    state.contacts.forEach(function (p) { if (c.to.indexOf(p.addr) < 0) { c.to.push(p.addr); c.ok[p.addr] = true; } });
    c.dirty = true;
    chips(); sugg();
  };

  // ---- change my address
  $('me-addr').onclick = function () {
    var me = state.me;
    if (!me) return;
    $('ncur').textContent = me.address;
    $('nname').value = '';
    $('nerr').textContent = '';
    var cost = $('ncost');
    if (!me.renameXp) { cost.className = 'cost'; cost.textContent = 'Your first change is free!'; }
    else { cost.className = 'cost pay'; cost.textContent = 'Changing it again costs ' + me.renameXp + ' XP. You have ' + (me.xp >= 999999 ? 'endless' : me.xp) + ' XP.'; }
    $('nover').hidden = false;
    setTimeout(function () { $('nname').focus(); }, 30);
  };
  function nclose() { $('nover').hidden = true; }
  $('nx').onclick = nclose;
  $('ncancel').onclick = nclose;
  $('nover').addEventListener('keydown', function (e) { if (e.key === 'Escape') nclose(); if (e.key === 'Enter') $('nsave').click(); });
  $('nname').addEventListener('input', function () { this.value = this.value.toLowerCase().replace(/[^a-z0-9-]/g, ''); $('nerr').textContent = ''; });
  $('nsave').onclick = function () {
    var name = $('nname').value.trim();
    if (!name) { $('nerr').textContent = 'Type your new address.'; return; }
    var b = this;
    if (state.me.renameXp && !confirm('Change your address to ' + name + '@' + DOMAIN + ' for ' + state.me.renameXp + ' XP?')) return;
    b.disabled = true;
    api('/mail/address', {name: name}).then(function (r) {
      nclose();
      state.me = r.me;
      $('me-addr').textContent = r.me.address;
      toast('Your address is now ' + r.me.address + (r.cost ? ' (-' + r.cost + ' XP)' : ''), 'check');
      blank();
    }).catch(function (e) { $('nerr').textContent = e.message; }).then(function () { b.disabled = false; });
  };

  // ---- start
  paint();
  if (token) {
    $('rows').innerHTML = '<div class="none">Loading…</div>';
    load().then(function () { if (token) contacts(); });
    setInterval(function () {
      if (!token || document.hidden || $('app').hidden) return;
      api('/mail/unread').then(function (j) {
        var had = (state.boxes.inbox || {}).unread || 0;
        if (j.unread !== had) {
          if (j.unread > had) toast('You have new mail!', 'mail');
          if (state.folder === 'inbox' && !state.q) load(!!state.open); else { state.boxes.inbox = state.boxes.inbox || {}; state.boxes.inbox.unread = j.unread; folders(); }
        }
      }).catch(function () {});
    }, 45000);
  } else {
    $('welcome').hidden = false;
  }
})();
