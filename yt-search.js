/* Search all of YouTube from Stick Hubs: videos, channels and Shorts, with no key.
   It asks free public YouTube mirror servers (Piped and Invidious). Those come and go, so it tries
   several and remembers the one that worked. Videos still play in YouTube's own player. */
(function () {
  'use strict';
  var PIPED = ['https://pipedapi.kavin.rocks', 'https://pipedapi.adminforge.de', 'https://api.piped.private.coffee', 'https://pipedapi.r4fo.com', 'https://pipedapi.leptons.xyz', 'https://piped-api.lunar.icu'];
  var INVIDIOUS = ['https://inv.nadeko.net', 'https://invidious.nerdvpn.de', 'https://invidious.f5.si', 'https://iv.melmac.space', 'https://invidious.privacyredirect.com', 'https://yewtu.be'];
  var KEY = 'stick-hubs-yt-mirror';
  var BAD = /\b(sex|sexy|nude|naked|porn|nsfw|18\+|onlyfans|gore|hentai|fuck|shit|bitch|kill yourself|suicide|drugs?|weed|gambling|casino)\b/i;

  function timeout(p, ms) { return Promise.race([p, new Promise(function (ok, no) { setTimeout(function () { no(new Error('timeout')); }, ms); })]); }
  function get(url) { return timeout(fetch(url, { headers: { accept: 'application/json' } }), 7000).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function first(list, fn) { return list.length ? (fn(list[0]).catch(function () { return first(list.slice(1), fn); })) : Promise.reject(new Error('none')); }

  // More mirrors from the public lists (when they answer).
  var extraLoaded = false;
  function loadExtra() {
    if (extraLoaded) return Promise.resolve();
    extraLoaded = true;
    return Promise.all([
      get('https://piped-instances.kavin.rocks/').then(function (l) { (l || []).forEach(function (i) { if (i.api_url && PIPED.indexOf(i.api_url) < 0) PIPED.push(i.api_url.replace(/\/$/, '')); }); }).catch(function () {}),
      get('https://api.invidious.io/instances.json?sort_by=health').then(function (l) {
        (l || []).forEach(function (x) { var i = x[1] || {}; if (i.api && i.cors && i.type === 'https' && i.uri && INVIDIOUS.indexOf(i.uri) < 0) INVIDIOUS.push(i.uri.replace(/\/$/, '')); });
      }).catch(function () {})
    ]);
  }

  // ---------------------------------------------------------------- turning answers into one shape
  function pipedItem(it) {
    if (it.type === 'stream' || (it.url && /watch\?v=/.test(it.url))) {
      var id = (it.url.match(/v=([\w-]{6,})/) || [])[1];
      if (!id) return null;
      return { kind: 'video', id: id, title: it.title, channel: it.uploaderName, channelId: (it.uploaderUrl || '').split('/').pop(), dur: it.duration, views: it.views, when: it.uploadedDate || '', short: !!it.isShort || (it.duration > 0 && it.duration <= 60), live: it.duration === -1 };
    }
    if (it.type === 'channel') return { kind: 'channel', id: (it.url || '').split('/').pop(), title: it.name, thumb: it.thumbnail, subs: it.subscribers, desc: it.description || '' };
    return null;
  }
  function invItem(it) {
    if (it.type === 'video' || it.videoId) return { kind: 'video', id: it.videoId, title: it.title, channel: it.author, channelId: it.authorId, dur: it.lengthSeconds, views: it.viewCount, when: it.publishedText || '', short: it.lengthSeconds > 0 && it.lengthSeconds <= 60, live: !!it.liveNow };
    if (it.type === 'channel') {
      var th = (it.authorThumbnails || []).slice(-1)[0];
      return { kind: 'channel', id: it.authorId, title: it.author, thumb: th && (th.url.indexOf('//') === 0 ? 'https:' + th.url : th.url), subs: it.subCount, desc: it.description || '' };
    }
    return null;
  }
  function clean(list) {
    var seen = {};
    return list.filter(function (x) {
      if (!x || !x.id || seen[x.kind + x.id]) return false;
      seen[x.kind + x.id] = 1;
      return !BAD.test((x.title || '') + ' ' + (x.channel || '') + ' ' + (x.desc || ''));
    });
  }

  var providers = {
    piped: {
      search: function (base, q, type) {
        var filter = type === 'channels' ? 'channels' : type === 'all' ? 'all' : 'videos';
        return get(base + '/search?q=' + encodeURIComponent(q) + '&filter=' + filter).then(function (d) { return (d.items || []).map(pipedItem); });
      },
      channel: function (base, id, tab) {
        return get(base + '/channel/' + encodeURIComponent(id)).then(function (d) {
          var out = { name: d.name, avatar: d.avatarUrl, subs: d.subscriberCount, items: (d.relatedStreams || []).map(pipedItem) };
          if (tab !== 'shorts') return out;
          var t = (d.tabs || []).find(function (x) { return x.name === 'shorts'; });
          if (!t) { out.items = out.items.filter(function (v) { return v && v.short; }); return out; }
          return get(base + '/channels/tabs?data=' + encodeURIComponent(t.data)).then(function (s) {
            out.items = (s.content || []).map(pipedItem).map(function (v) { if (v) v.short = true; return v; });
            return out;
          });
        });
      }
    },
    invidious: {
      search: function (base, q, type) {
        var t = type === 'channels' ? 'channel' : type === 'all' ? 'all' : 'video';
        return get(base + '/api/v1/search?q=' + encodeURIComponent(q) + '&type=' + t + (type === 'shorts' ? '&duration=short' : '')).then(function (d) { return (d || []).map(invItem); });
      },
      channel: function (base, id, tab) {
        return Promise.all([get(base + '/api/v1/channels/' + encodeURIComponent(id)), get(base + '/api/v1/channels/' + encodeURIComponent(id) + '/' + (tab === 'shorts' ? 'shorts' : 'videos'))]).then(function (r) {
          var ch = r[0], th = (ch.authorThumbnails || []).slice(-1)[0];
          var items = ((r[1] && r[1].videos) || []).map(function (v) { var x = invItem(v); if (x && tab === 'shorts') x.short = true; return x; });
          return { name: ch.author, avatar: th && th.url, subs: ch.subCount, items: items };
        });
      }
    }
  };

  // Try the mirror that worked last time, then the others.
  function ask(method, args) {
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* none */ }
    var order = [];
    if (saved && providers[saved.kind]) order.push(saved);
    PIPED.slice(0, 4).forEach(function (b) { order.push({ kind: 'piped', base: b }); });
    INVIDIOUS.slice(0, 4).forEach(function (b) { order.push({ kind: 'invidious', base: b }); });
    var tried = 0;
    function attempt(list) {
      return first(list, function (m) {
        tried++;
        return providers[m.kind][method].apply(null, [m.base].concat(args)).then(function (res) {
          try { localStorage.setItem(KEY, JSON.stringify(m)); } catch (e) { /* full */ }
          return res;
        });
      });
    }
    return attempt(order).catch(function () {
      // the usual ones are down: fetch the public lists and try a few more
      return loadExtra().then(function () {
        var more = PIPED.slice(4, 10).map(function (b) { return { kind: 'piped', base: b }; }).concat(INVIDIOUS.slice(4, 10).map(function (b) { return { kind: 'invidious', base: b }; }));
        return attempt(more);
      });
    });
  }

  window.YTSearch = {
    search: function (q, type) {
      return ask('search', [q, type]).then(function (items) {
        items = clean(items);
        if (type === 'shorts') items = items.filter(function (v) { return v.kind === 'video' && v.short; });
        if (type === 'videos') items = items.filter(function (v) { return v.kind === 'video' && !v.short; });
        if (type === 'channels') items = items.filter(function (v) { return v.kind === 'channel'; });
        return items;
      });
    },
    channel: function (id, tab) { return ask('channel', [id, tab]).then(function (c) { c.items = clean(c.items); return c; }); },
    bad: BAD
  };
})();
