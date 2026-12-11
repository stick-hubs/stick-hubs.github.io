/* Swiss: the calm search engine inside Stick Hubs.
   Results come from Swiss's own index (read by SwissBot on the Stick Hubs server), from Stick Hubs itself,
   and from free open sources: Wikipedia, Open-Meteo (weather), Free Dictionary, Open Library (books)
   and OpenStreetMap (places). Nothing sends you to another search engine. */
(function () {
  var PAGES = [
    ['Games', 'webstore/#/games', 'All the games in the Web Store. Play right in your browser.', 'games play hub arcade store'],
    ['For You', 'foryou.html', 'Tools the Stick Hubs owner recommends, like OpenClaw and Claude.', 'for you recommended picks openclaw claude tools'],
    ['Behemoth', 'behemoth.html', 'Make your own servers with channels and chat with friends.', 'behemoth servers chat channels discord community social'],
    ['Helvetic Script 2', 'https://stick-hubs.github.io/helvetic-docs.html#v2', 'The new Helvetic Script: / means inside (player/x), div divides, and /print, /cls, /wait and /color commands. BluePixel saves it as .bpx files.', 'helvetic script 2 hs2 bpx slash commands div print cls color std math lessons learn code bluepixel upgrade'],
    ['Silesia', 'https://stick-hubs.github.io/silesia.html', 'The Stick Hubs video maker: make your own Shorts with captions, styles and music, right in your browser.', 'silesia video maker shorts editor make videos captions music mp4 youtube tiktok reels'],
    ['GitFlare', 'https://stick-hubs.github.io/webstore/#/app/gitflare', 'A file explorer with Git superpowers: history, branches, time travel, a Preview pane and backups to Ci/Cd cloud.', 'gitflare git file explorer windows app github bitbucket history branches preview backup restore'],
    ['GitFlare Bot', 'https://cicd-cloud.bitbucket.io/', 'Checks your Helvetic Script code and BluePixel projects when you push from GitFlare, and publishes it to a page with a Run button.', 'gitflare bot ci cd check test publish helvetic script bluepixel run robot'],
    ['Ci/Cd cloud', 'https://cicd-cloud.bitbucket.io/', 'Free cloud storage for Stick Hubs: 100 MB free, 1 GB for 15 XP. Now with a Recycle Bin and search.', 'cicd cloud storage drive files upload backup skyclouds recycle bin search restore'],
    ['Bohemia', 'bohemia.html', 'Chat with Bohemia 1.1, the Stick Hubs AI.', 'bohemia ai chat bot assistant ask questions'],
    ['Battle Chess', 'battle-chess.html', 'A chess game with stickman armies.', 'chess board strategy'],
    ['Sort It!', 'sort-it.html', 'A relaxing puzzle game.', 'puzzle sort brain'],
    ['Stick Physics', 'physics.html', 'A physics playground: balls, boxes, planks and stickmen, pins and motors.', 'physics science sandbox'],
    ['Age of War Mobile', 'age-of-war.html', 'Train units through the Stone Age, Medieval and Modern ages.', 'war strategy history'],
    ['Stick Legions II', 'play.html', 'Build an army and destroy the enemy statue.', 'stick legions strategy war army'],
    ['Web Store', 'store.html', 'Download SwiftNet, the Stick Hubs web browser, and BluePixel for Windows and Mac.', 'download apps swiftnet browser store windows mac'],
    ['BluePixel', 'bluepixel.html', 'Make your own games with blocks, like Scratch.', 'make games code coding scratch blocks create'],
    ['YouTube', 'youtube.html', 'Videos: trailers, gameplay and how things are made.', 'videos watch youtube tv'],
    ['Animation', 'animation.html', 'Animated films.', 'movies films cartoon animation watch'],
    ['Books', 'books.html', 'Books to read.', 'books read stories reading'],
    ['Community', 'community.html', 'Play with friends and share.', 'community friends share'],
    ['Friends', 'friends.html', 'Add friends and chat with them.', 'friends chat message'],
    ['Your account', 'account.html', 'Sign in and change your profile.', 'account sign in login profile settings'],
    ['Swiss', 'swiss/', 'The Stick Hubs search engine.', 'swiss search engine']
  ];
  var STOP = /^(the|a|an|of|in|on|for|to|and|is|what|how|who|where|me|my|please)$/i;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function getJson(url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function strip(html) { var d = document.createElement('div'); d.innerHTML = html; return d.textContent; }
  function lang() { var l = (document.documentElement.lang || 'en').slice(0, 2).toLowerCase(); return /^[a-z]{2}$/.test(l) ? l : 'en'; }
  function hostOf(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }

  var serverPromise = null;
  function server() {
    if (!serverPromise) {
      serverPromise = fetch('/lab/duo-config.json', { cache: 'no-cache' })
        .then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
        .then(function (c) { return c.serverUrl ? c.serverUrl.replace(/\/$/, '') : null; });
    }
    return serverPromise;
  }

  function searchSite(q) {
    var words = q.toLowerCase().split(/\s+/).filter(function (w) { return w && !STOP.test(w); });
    return PAGES.map(function (p) {
      var title = p[0].toLowerCase(), hay = (p[0] + ' ' + p[2] + ' ' + p[3]).toLowerCase(), score = 0;
      words.forEach(function (w) {
        if (title.indexOf(w) >= 0) score += 5;
        else if (hay.indexOf(w) >= 0) score += 2;
      });
      return { p: p, score: score };
    }).filter(function (r) { return r.score > 0; })
      .sort(function (a, b) { return b.score - a.score; })
      .slice(0, 3).map(function (r) { return r.p; });
  }

  function box(opts) {
    opts = opts || {};
    var f = document.createElement('form');
    f.className = 'swiss-box' + (opts.big ? ' big' : '');
    f.action = '/swiss/'; f.method = 'get'; f.setAttribute('role', 'search');
    f.innerHTML = '<input type="search" name="q" autocomplete="off" aria-label="Search with Swiss" placeholder="Search with Swiss">' +
      '<button type="submit"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M15.5 15.5 L21 21" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg><span>Search</span></button>';
    if (opts.value) f.q.value = opts.value;
    return f;
  }

  // ------------------------------------------------------------ answer boxes
  // weather words and Windows 7 style icons (w7icons.js) for each Open-Meteo weather code
  var WMO = { 0: ['Clear sky', 'sun'], 1: ['Mostly clear', 'partsun'], 2: ['Partly cloudy', 'partsun'], 3: ['Cloudy', 'cloud'], 45: ['Fog', 'fog'], 48: ['Fog', 'fog'],
    51: ['Light drizzle', 'rain'], 53: ['Drizzle', 'rain'], 55: ['Heavy drizzle', 'rain'], 61: ['Light rain', 'rain'], 63: ['Rain', 'rain'], 65: ['Heavy rain', 'rain'],
    71: ['Light snow', 'snow'], 73: ['Snow', 'snow'], 75: ['Heavy snow', 'snow'], 80: ['Showers', 'rain'], 81: ['Showers', 'rain'], 82: ['Heavy showers', 'storm'],
    95: ['Thunderstorm', 'storm'], 96: ['Thunderstorm', 'storm'], 99: ['Thunderstorm', 'storm'] };
  function ico(name, size) { return window.W7 ? W7.svg(name, size) : ''; }
  function wmo(c) { var w = WMO[c] || ['', 'cloud']; return [w[0], ico(w[1], 30), ico(w[1], 56)]; }

  function geocode(place) {
    return getJson('https://geocoding-api.open-meteo.com/v1/search?count=1&language=' + lang() + '&name=' + encodeURIComponent(place))
      .then(function (d) { return d.results && d.results[0]; });
  }

  function weatherBox(place) {
    if (!place) return Promise.resolve('<div class="sw-card"><div><h3>Weather</h3><p>Add a city, for example <a href="/swiss/?q=weather+Jakarta">weather Jakarta</a>.</p></div></div>');
    return geocode(place).then(function (g) {
      if (!g) return '';
      return getJson('https://api.open-meteo.com/v1/forecast?latitude=' + g.latitude + '&longitude=' + g.longitude +
        '&current=temperature_2m,weather_code,wind_speed_10m,relative_humidity_2m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=4')
        .then(function (w) {
          var c = w.current, now = wmo(c.weather_code), days = '';
          for (var i = 0; i < w.daily.time.length; i++) {
            var day = new Date(w.daily.time[i] + 'T12:00').toLocaleDateString(undefined, { weekday: 'short' });
            days += '<div class="sw-day"><b>' + esc(i ? day : 'Today') + '</b><span class="sw-emoji">' + wmo(w.daily.weather_code[i])[1] + '</span>' +
              Math.round(w.daily.temperature_2m_max[i]) + '° / ' + Math.round(w.daily.temperature_2m_min[i]) + '°<small>' + ico('drop', 12) + ' ' + (w.daily.precipitation_probability_max[i] || 0) + '%</small></div>';
          }
          return '<div class="sw-card sw-weather"><div style="flex:1"><h3>Weather in ' + esc(g.name) + (g.country ? ', ' + esc(g.country) : '') + '</h3>' +
            '<div class="sw-now"><span class="sw-big-emoji">' + now[2] + '</span><span class="sw-temp">' + Math.round(c.temperature_2m) + '°C</span><span>' + esc(now[0]) +
            '<br><small>Wind ' + Math.round(c.wind_speed_10m) + ' km/h · Humidity ' + c.relative_humidity_2m + '%</small></span></div>' +
            '<div class="sw-days">' + days + '</div><p class="sw-src">Weather from Open-Meteo</p></div></div>';
        });
    });
  }

  function defineBox(word) {
    return getJson('https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(word)).then(function (d) {
      var e = d && d[0]; if (!e) return '';
      var phon = e.phonetic || ((e.phonetics || []).filter(function (p) { return p.text; })[0] || {}).text || '';
      var audio = ((e.phonetics || []).filter(function (p) { return p.audio; })[0] || {}).audio;
      var parts = (e.meanings || []).slice(0, 3).map(function (m) {
        return '<p><i>' + esc(m.partOfSpeech) + '</i></p><ol>' + m.definitions.slice(0, 2).map(function (x) {
          return '<li>' + esc(x.definition) + (x.example ? '<br><small>“' + esc(x.example) + '”</small>' : '') + '</li>';
        }).join('') + '</ol>';
      }).join('');
      return '<div class="sw-card"><div><h3>' + esc(e.word) + ' <small class="sw-phon">' + esc(phon) + '</small>' +
        (audio ? ' <button type="button" class="sw-say" data-audio="' + esc(audio) + '" aria-label="Hear it">' + ico('speaker', 20) + '</button>' : '') + '</h3>' + parts +
        '<p class="sw-src">Dictionary from Free Dictionary API (Wiktionary)</p></div></div>';
    }).catch(function () { return ''; });
  }

  function booksBox(q) {
    return getJson('https://openlibrary.org/search.json?limit=5&fields=key,title,author_name,first_publish_year,cover_i&q=' + encodeURIComponent(q)).then(function (d) {
      var docs = (d.docs || []).filter(function (b) { return b.title; }).slice(0, 5);
      if (!docs.length) return '';
      return '<div class="sw-card sw-books-card"><div style="flex:1"><h3>Books</h3><div class="sw-books">' + docs.map(function (b) {
        var cover = b.cover_i ? '<img src="https://covers.openlibrary.org/b/id/' + b.cover_i + '-M.jpg" alt="" loading="lazy">' : '<span class="sw-nocover">' + ico('book', 40) + '</span>';
        return '<a href="https://openlibrary.org' + esc(b.key) + '" target="_blank" rel="noopener">' + cover + '<b>' + esc(b.title) + '</b><small>' +
          esc((b.author_name || []).slice(0, 2).join(', ')) + (b.first_publish_year ? ' · ' + b.first_publish_year : '') + '</small></a>';
      }).join('') + '</div><p class="sw-src">Books from Open Library</p></div></div>';
    }).catch(function () { return ''; });
  }

  function mapBox(place) {
    return getJson('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=' + lang() + '&q=' + encodeURIComponent(place)).then(function (d) {
      var p = d && d[0]; if (!p) return '';
      var b = p.boundingbox.map(Number), lat = +p.lat, lon = +p.lon;
      if (b[1] - b[0] < 0.004) { b[0] = lat - 0.005; b[1] = lat + 0.005; b[2] = lon - 0.008; b[3] = lon + 0.008; }
      var bbox = [b[2], b[0], b[3], b[1]].join(',');
      return '<div class="sw-card sw-map"><div style="flex:1"><h3>' + esc(p.display_name.split(',').slice(0, 2).join(',')) + '</h3><p>' + esc(p.display_name) + '</p>' +
        '<iframe title="Map" loading="lazy" src="https://www.openstreetmap.org/export/embed.html?layer=mapnik&bbox=' + bbox + '&marker=' + lat + ',' + lon + '"></iframe>' +
        '<p><a href="https://www.openstreetmap.org/?mlat=' + lat + '&mlon=' + lon + '#map=13/' + lat + '/' + lon + '" target="_blank" rel="noopener">Open the big map</a></p>' +
        '<p class="sw-src">Map © OpenStreetMap contributors</p></div></div>';
    }).catch(function () { return ''; });
  }

  // A small, safe calculator: numbers, + - * / ^ % and brackets only.
  function calc(q) {
    var s = q.replace(/×/g, '*').replace(/÷/g, '/').replace(/,/g, '.').replace(/\s+/g, '');
    if (!/^[\d.+\-*/^%()]+$/.test(s) || !/\d[+\-*/^%]/.test(s)) return null;
    var pos = 0;
    function num() {
      if (s[pos] === '(') { pos++; var v = add(); if (s[pos] !== ')') throw 0; pos++; return v; }
      if (s[pos] === '-') { pos++; return -num(); }
      var m = /^\d*\.?\d+/.exec(s.slice(pos)); if (!m) throw 0; pos += m[0].length;
      var n = parseFloat(m[0]); if (s[pos] === '%') { pos++; n /= 100; } return n;
    }
    function pow() { var v = num(); if (s[pos] === '^') { pos++; return Math.pow(v, pow()); } return v; }
    function mul() { var v = pow(); while (s[pos] === '*' || s[pos] === '/') { var o = s[pos++], r = pow(); v = o === '*' ? v * r : v / r; } return v; }
    function add() { var v = mul(); while (s[pos] === '+' || s[pos] === '-') { var o = s[pos++], r = mul(); v = o === '+' ? v + r : v - r; } return v; }
    try { var v = add(); if (pos !== s.length || !isFinite(v)) return null; return Math.round(v * 1e10) / 1e10; } catch (e) { return null; }
  }

  function answer(q) {
    var t = q.trim(), m, c = calc(t);
    if (c !== null) return Promise.resolve('<div class="sw-card"><div><p class="sw-calc-q">' + esc(t) + ' =</p><p class="sw-calc">' + esc(c.toLocaleString(undefined, { maximumFractionDigits: 10 })) + '</p></div></div>');
    if ((m = /^(?:weather|cuaca|forecast)(?:\s+(?:in|at|for|di))?\s*(.*)$/i.exec(t)) || (m = /^(.+?)\s+(?:weather|forecast|cuaca)$/i.exec(t))) return weatherBox(m[1].trim());
    if ((m = /^(?:define|definition of|meaning of|what does)\s+([a-z' -]+?)(?:\s+mean)?\??$/i.exec(t)) || (m = /^([a-z'-]+)\s+(?:meaning|definition)$/i.exec(t))) return defineBox(m[1].trim());
    if ((m = /^(?:map of|where is|directions to|peta)\s+(.+?)\??$/i.exec(t)) || (m = /^(.+?)\s+(?:map|peta)$/i.exec(t))) return mapBox(m[1].trim());
    if ((m = /^(?:books? (?:by|about|on)|novels? by)\s+(.+)$/i.exec(t)) || (m = /^(.+?)\s+(?:books?|novels?)$/i.exec(t))) return booksBox(m[1].trim());
    return null;
  }


  // ------------------------------------------------------------ Fandom wikis
  // Fandom has thousands of fan wikis. Swiss finds the right wiki from the words you type
  // (a list of popular wikis, or a guess like "sonic" -> sonic.fandom.com) and searches it.
  var FANDOMS = [
    ['pokemon pikachu pokémon', 'pokemon', 'Pokémon Wiki'], ['roblox', 'roblox', 'Roblox Wiki'], ['sonic', 'sonic', 'Sonic Wiki'],
    ['harry potter hogwarts hermione dumbledore', 'harrypotter', 'Harry Potter Wiki'], ['star wars jedi sith yoda skywalker', 'starwars', 'Wookieepedia (Star Wars)'],
    ['marvel avengers spider-man spiderman iron man thor hulk', 'marvel', 'Marvel Wiki'], ['dc batman superman wonder woman', 'dc', 'DC Wiki'],
    ['naruto', 'naruto', 'Narutopedia'], ['one piece luffy', 'onepiece', 'One Piece Wiki'], ['dragon ball goku', 'dragonball', 'Dragon Ball Wiki'],
    ['genshin', 'genshin-impact', 'Genshin Impact Wiki'], ['fortnite', 'fortnite', 'Fortnite Wiki'], ['zelda hyrule link', 'zelda', 'Zelda Wiki'],
    ['terraria', 'terraria', 'Terraria Wiki'], ['adventure time finn jake', 'adventuretime', 'Adventure Time Wiki'], ['spongebob squarepants', 'spongebob', 'SpongeBob Wiki'],
    ['disney frozen elsa moana', 'disney', 'Disney Wiki'], ['pixar toy story', 'pixar', 'Pixar Wiki'], ['lego', 'lego', 'LEGO Wiki'], ['transformers optimus', 'tfwiki', 'Transformers Wiki'],
    ['ben 10 ben10', 'ben10', 'Ben 10 Wiki'], ['bluey', 'blueypedia', 'Bluey Wiki'], ['plants vs zombies pvz', 'plantsvszombies', 'Plants vs. Zombies Wiki'],
    ['undertale sans', 'undertale', 'Undertale Wiki'], ['fnaf five nights freddy', 'freddy-fazbears-pizza', 'Five Nights at Freddy\'s Wiki'],
    ['kirby', 'kirby', 'Kirby Wiki'], ['mario luigi bowser', 'mario', 'Super Mario Wiki (Fandom)'], ['animal crossing', 'animalcrossing', 'Animal Crossing Wiki'],
    ['among us', 'among-us', 'Among Us Wiki'], ['angry birds', 'angrybirds', 'Angry Birds Wiki'], ['subway surfers', 'subwaysurf', 'Subway Surfers Wiki'],
    ['brawl stars', 'brawlstars', 'Brawl Stars Wiki'], ['clash royale', 'clashroyale', 'Clash Royale Wiki'], ['clash of clans', 'clashofclans', 'Clash of Clans Wiki'],
    ['geometry dash', 'geometry-dash', 'Geometry Dash Wiki'], ['cookie run', 'cookierun', 'Cookie Run Wiki'], ['stardew', 'stardewvalleywiki', 'Stardew Valley Wiki'],
    ['avatar aang korra', 'avatar', 'Avatar Wiki'], ['gravity falls', 'gravityfalls', 'Gravity Falls Wiki'], ['phineas ferb', 'phineasandferb', 'Phineas and Ferb Wiki'],
    ['jojo', 'jojo', 'JoJo Wiki'], ['demon slayer tanjiro', 'kimetsu-no-yaiba', 'Demon Slayer Wiki'], ['my hero academia deku', 'bokunoheroacademia', 'My Hero Academia Wiki'],
    ['doraemon', 'doraemon', 'Doraemon Wiki'], ['upin ipin', 'upinipin', 'Upin & Ipin Wiki'], ['boboiboy', 'boboiboy', 'BoBoiBoy Wiki'],
    ['lord of the rings hobbit tolkien gandalf', 'lotr', 'Lord of the Rings Wiki'], ['doctor who tardis', 'tardis', 'Doctor Who Wiki'], ['star trek', 'memory-alpha', 'Memory Alpha (Star Trek)'],
    ['jurassic dinosaur', 'jurassicpark', 'Jurassic Park Wiki'], ['godzilla', 'godzilla', 'Godzilla Wiki'], ['hollow knight', 'hollowknight', 'Hollow Knight Wiki'],
    ['skylanders', 'skylanders', 'Skylanders Wiki'], ['scratch', 'scratch-wiki', 'Scratch Wiki'], ['warrior cats warriors', 'warriors', 'Warriors Wiki'],
    ['percy jackson', 'riordan', 'Riordan Wiki'], ['wings of fire', 'wingsoffire', 'Wings of Fire Wiki'], ['hunger games', 'thehungergames', 'Hunger Games Wiki']
  ];
  // Wikis Swiss never shows, because they're for grown-ups.
  var FANDOM_BLOCK = /^(gta|grandtheftauto|residentevil|mortalkombat|callofduty|doom|theboys|gameofthrones|dead-?by-?daylight|silenthill|outlast|thewalkingdead|walkingdead|cyberpunk|witcher|fallout|elderscrolls|hentai|nsfw)/i;

  function jsonp(url) {
    return new Promise(function (ok, fail) {
      var name = '__swiss' + Math.random().toString(36).slice(2), s = document.createElement('script'), done = false;
      var end = function () { done = true; delete window[name]; s.remove(); };
      window[name] = function (d) { if (!done) { end(); ok(d); } };
      s.onerror = function () { if (!done) { end(); fail(new Error('jsonp')); } };
      setTimeout(function () { if (!done) { end(); fail(new Error('timeout')); } }, 7000);
      s.src = url + '&callback=' + name;
      document.head.appendChild(s);
    });
  }
  // Fandom's own search on one wiki: try normal CORS first, then JSONP.
  function fandomApi(sub, params) {
    var url = 'https://' + sub + '.fandom.com/api.php?format=json&' + params;
    return getJson(url + '&origin=*').then(function (d) { if (!d || !d.query) throw new Error('empty'); return d; })
      .catch(function () { return jsonp(url); });
  }
  function pickWikis(q) {
    var t = ' ' + q.toLowerCase().replace(/[^\p{L}\p{N} -]/gu, ' ') + ' ', out = [], seen = {};
    FANDOMS.forEach(function (f) {
      if (out.length >= 2) return;
      if (f[0].split(' ').some(function (k) { return k.length > 1 && t.indexOf(' ' + k + ' ') >= 0; }) && !seen[f[1]]) { seen[f[1]] = 1; out.push({ sub: f[1], name: f[2] }); }
    });
    if (!out.length) {
      // a guess: the first word, or the first two words joined ("gravity falls" -> gravityfalls)
      var words = t.trim().split(/\s+/).filter(function (w) { return w.length >= 4 && !STOP.test(w); });
      if (words[0] && words[1]) out.push({ sub: words[0] + words[1], name: '' });
      if (words[0]) out.push({ sub: words[0], name: '' });
    }
    return out.filter(function (w) { return /^[a-z0-9-]{2,40}$/.test(w.sub) && !FANDOM_BLOCK.test(w.sub); }).slice(0, 2);
  }
  function renderFandom(q) {
    var box = $('sw-fandom'), wikis = pickWikis(q);
    if (!wikis.length) { box.hidden = true; return; }
    var found = 0, pending = wikis.length, html = [];
    wikis.forEach(function (w, wi) {
      fandomApi(w.sub, 'action=query&meta=siteinfo&siprop=general&list=search&srlimit=5&srprop=snippet&srsearch=' + encodeURIComponent(q))
        .then(function (d) {
          var hits = (d && d.query && d.query.search) || [];
          var name = w.name || (d.query.general && d.query.general.sitename) || (w.sub + ' wiki');
          if (!hits.length) return;
          var items = hits.filter(function (h) { BAD.lastIndex = 0; return !BAD.test(h.title + ' ' + strip(h.snippet || '')); }).map(function (h) {
            var url = 'https://' + w.sub + '.fandom.com/wiki/' + encodeURIComponent(h.title.replace(/ /g, '_'));
            return '<li><a href="' + url + '" target="_blank" rel="noopener">' + esc(h.title) + '</a><span class="sw-url">' + esc(name) + ' · ' + w.sub + '.fandom.com</span><p>' + esc(strip(h.snippet || '')) + '…</p></li>';
          });
          if (!items.length) return;
          found++;
          html[wi] = items.join('');
        })
        .catch(function () { /* that wiki doesn't exist or didn't answer */ })
        .then(function () {
          if (--pending) return;
          if (!found) { box.hidden = true; return; }
          $('sw-fandom-list').innerHTML = html.filter(Boolean).join('');
        });
    });
  }
  var BAD = /\b(sex|sexy|nude|naked|porn|gore|kill(ing|ed)? (yourself|himself|herself)|suicide|drugs?|fuck|shit)\b/i;


  // ------------------------------------------------------------ well-known websites
  // Searching a website's name (like "google" or "roblox") puts the real website first,
  // even before SwissBot has read it. [words people type, address, name, what it is]
  var SITES = [
    ['google', 'https://www.google.com', 'Google', 'Search the web, Maps, Gmail and more.'],
    ['youtube yt', 'https://www.youtube.com', 'YouTube', 'Watch and share videos.'],
    ['youtube kids', 'https://www.youtubekids.com', 'YouTube Kids', 'Videos made for kids.'],
    ['gmail', 'https://mail.google.com', 'Gmail', 'Google\'s email.'],
    ['google maps maps', 'https://maps.google.com', 'Google Maps', 'Maps and directions.'],
    ['google translate translate', 'https://translate.google.com', 'Google Translate', 'Translate words and pages.'],
    ['google drive drive', 'https://drive.google.com', 'Google Drive', 'Save files online.'],
    ['google docs docs', 'https://docs.google.com', 'Google Docs', 'Write documents online.'],
    ['google classroom classroom', 'https://classroom.google.com', 'Google Classroom', 'Classes and homework.'],
    ['bing', 'https://www.bing.com', 'Bing', 'Microsoft\'s search engine.'],
    ['duckduckgo ddg', 'https://duckduckgo.com', 'DuckDuckGo', 'A private search engine.'],
    ['yahoo', 'https://www.yahoo.com', 'Yahoo', 'News, mail and search.'],
    ['wikipedia wiki', 'https://www.wikipedia.org', 'Wikipedia', 'The free encyclopedia.'],
    ['fandom', 'https://www.fandom.com', 'Fandom', 'Fan wikis for games, shows and movies.'],
    ['roblox', 'https://www.roblox.com', 'Roblox', 'Play and make games with friends.'],
    ['minecraft', 'https://www.minecraft.net', 'Minecraft', 'The official Minecraft website.'],
    ['scratch', 'https://scratch.mit.edu', 'Scratch', 'Make games and stories with blocks.'],
    ['turbowarp', 'https://turbowarp.org', 'TurboWarp', 'A faster Scratch.'],
    ['code.org code org hour of code', 'https://code.org', 'Code.org', 'Learn to code.'],
    ['khan academy khan', 'https://www.khanacademy.org', 'Khan Academy', 'Free lessons for every subject.'],
    ['duolingo', 'https://www.duolingo.com', 'Duolingo', 'Learn languages.'],
    ['github', 'https://github.com', 'GitHub', 'Where people keep and share code. Stick Hubs lives here.'],
    ['cloudflare', 'https://www.cloudflare.com', 'Cloudflare', 'The company that runs the Stick Hubs server.'],
    ['itch itch.io', 'https://itch.io', 'itch.io', 'Indie games.'],
    ['steam', 'https://store.steampowered.com', 'Steam', 'PC games store.'],
    ['epic games epic fortnite', 'https://www.epicgames.com', 'Epic Games', 'Fortnite and the Epic Games Store.'],
    ['fortnite', 'https://www.fortnite.com', 'Fortnite', 'The official Fortnite website.'],
    ['nintendo switch', 'https://www.nintendo.com', 'Nintendo', 'Mario, Zelda, Pokémon and the Switch.'],
    ['playstation ps5 ps4 sony', 'https://www.playstation.com', 'PlayStation', 'Sony\'s game consoles.'],
    ['xbox', 'https://www.xbox.com', 'Xbox', 'Microsoft\'s game consoles.'],
    ['pokemon pokémon', 'https://www.pokemon.com', 'Pokémon', 'The official Pokémon website.'],
    ['poki', 'https://poki.com', 'Poki', 'Free online games.'],
    ['coolmath cool math games', 'https://www.coolmathgames.com', 'Coolmath Games', 'Free puzzle and logic games.'],
    ['crazygames crazy games', 'https://www.crazygames.com', 'CrazyGames', 'Free online games.'],
    ['geometry dash', 'https://www.robtopgames.com', 'RobTop Games', 'Makers of Geometry Dash.'],
    ['among us', 'https://www.innersloth.com', 'Innersloth', 'Makers of Among Us.'],
    ['microsoft', 'https://www.microsoft.com', 'Microsoft', 'Windows, Office and Xbox.'],
    ['windows', 'https://www.microsoft.com/windows', 'Windows', 'Microsoft Windows.'],
    ['office microsoft 365 word excel powerpoint', 'https://www.office.com', 'Microsoft 365', 'Word, Excel and PowerPoint online.'],
    ['outlook hotmail', 'https://outlook.live.com', 'Outlook', 'Microsoft email.'],
    ['apple iphone ipad mac', 'https://www.apple.com', 'Apple', 'iPhone, iPad and Mac.'],
    ['samsung', 'https://www.samsung.com', 'Samsung', 'Phones, tablets and TVs.'],
    ['android', 'https://www.android.com', 'Android', 'Google\'s phone system.'],
    ['chrome google chrome', 'https://www.google.com/chrome', 'Google Chrome', 'Google\'s web browser.'],
    ['firefox mozilla', 'https://www.mozilla.org/firefox', 'Firefox', 'A free web browser.'],
    ['amazon', 'https://www.amazon.com', 'Amazon', 'Online shopping.'],
    ['netflix', 'https://www.netflix.com', 'Netflix', 'Movies and shows.'],
    ['disney disney+ disney plus', 'https://www.disneyplus.com', 'Disney+', 'Disney, Pixar, Marvel and Star Wars.'],
    ['spotify', 'https://www.spotify.com', 'Spotify', 'Music and podcasts.'],
    ['twitch', 'https://www.twitch.tv', 'Twitch', 'Live streams.'],
    ['discord', 'https://discord.com', 'Discord', 'Chat with friends and groups.'],
    ['canva', 'https://www.canva.com', 'Canva', 'Make posters and designs.'],
    ['claude anthropic', 'https://claude.ai', 'Claude', 'An AI helper by Anthropic.'],
    ['chatgpt openai', 'https://chatgpt.com', 'ChatGPT', 'An AI helper by OpenAI.'],
    ['nasa', 'https://www.nasa.gov', 'NASA', 'Space, rockets and planets.'],
    ['national geographic nat geo', 'https://www.nationalgeographic.com', 'National Geographic', 'Animals, nature and the world.'],
    ['nat geo kids', 'https://kids.nationalgeographic.com', 'Nat Geo Kids', 'Animals and science for kids.'],
    ['bbc', 'https://www.bbc.com', 'BBC', 'News from the UK and the world.'],
    ['bbc bitesize bitesize', 'https://www.bbc.co.uk/bitesize', 'BBC Bitesize', 'Help with schoolwork.'],
    ['cnn', 'https://www.cnn.com', 'CNN', 'News.'],
    ['weather', 'https://weather.com', 'The Weather Channel', 'Weather forecasts.'],
    ['speedtest speed test', 'https://www.speedtest.net', 'Speedtest', 'Check your internet speed.'],
    ['archive internet archive wayback', 'https://archive.org', 'Internet Archive', 'Old websites, books and more.'],
    ['openstreetmap osm', 'https://www.openstreetmap.org', 'OpenStreetMap', 'A free map of the world.'],
    ['kompas', 'https://www.kompas.com', 'Kompas', 'Berita Indonesia.'],
    ['detik', 'https://www.detik.com', 'detik.com', 'Berita Indonesia.'],
    ['tokopedia', 'https://www.tokopedia.com', 'Tokopedia', 'Belanja online.'],
    ['shopee', 'https://shopee.co.id', 'Shopee', 'Belanja online.'],
    ['gojek', 'https://www.gojek.com', 'Gojek', 'Rides, food and more.'],
    ['ruangguru', 'https://www.ruangguru.com', 'Ruangguru', 'Belajar online.'],
    ['stick hubs stickhubs', 'https://stick-hubs.github.io', 'Stick Hubs', 'Games, BluePixel, Swiss and more.']
  ];
  var ADULT_SITE = /(porn|xxx|sex|casino|bet|gambl|onlyfans|xvideo|xnxx|hentai|nsfw|slot)/i;
  function siteMatches(q) {
    var t = q.toLowerCase().trim().replace(/\s+/g, ' ').replace(/\b(website|web site|site|official|home ?page|login|log in|sign in)\b/g, '').replace(/^www\./, '').replace(/\.(com|org|net|io|gov|co\.id|co\.uk|tv)$/, '').trim();
    if (!t) return [];
    var exact = [], part = [];
    SITES.forEach(function (x) {
      var names = x[0].split(/\s+/), full = x[2].toLowerCase(), host = hostOf(x[1]).replace(/\.(com|org|net|io|gov|co\.id|co\.uk|tv)$/, '');
      if (t === full || t === host || x[0] === t || (names.indexOf(t) >= 0 && t.length > 2) || (' ' + x[0] + ' ').indexOf(' ' + t + ' ') >= 0) exact.push(x);
      else if (t.length > 3 && (full.indexOf(t) === 0 || t.indexOf(full) === 0)) part.push(x);
    });
    return exact.concat(part).slice(0, 3);
  }
  // a typed address like "nasa.gov" or "https://example.com/page"
  function typedAddress(q) {
    var t = q.trim();
    if (/\s/.test(t) || !/^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/\S*)?$/i.test(t)) return null;
    var url = /^https?:\/\//i.test(t) ? t : 'https://' + t;
    return ADULT_SITE.test(url) ? null : url;
  }
  function icon(url) { return 'https://www.google.com/s2/favicons?sz=64&domain=' + encodeURIComponent(hostOf(url)); }
  function sitesHtml(q) {
    var list = siteMatches(q), typed = typedAddress(q), out = '';
    if (typed && !list.some(function (x) { return hostOf(x[1]) === hostOf(typed); })) list.unshift([0, typed, hostOf(typed), 'Go to this website.']);
    if (!list.length) return '';
    return '<div class="sw-sites">' + list.map(function (x, i) {
      return '<a class="sw-site' + (i ? '' : ' sw-site-top') + '" href="' + esc(x[1]) + '" target="_blank" rel="noopener"><img src="' + esc(icon(x[1])) + '" alt="" width="32" height="32"><span><b>' + esc(x[2]) + '</b>' +
        '<span class="sw-url">' + esc(x[1].replace(/^https?:\/\//, '')) + '</span><span class="sw-sdesc">' + esc(x[3]) + '</span></span><span class="sw-go">Open ›</span></a>';
    }).join('') + '</div>';
  }

  // ------------------------------------------------------------ results page
  function webResults(q, page) {
    return server().then(function (base) {
      if (!base) throw new Error('no server');
      return getJson(base + '/swiss/search?q=' + encodeURIComponent(q) + '&page=' + page);
    });
  }

  function snippetHtml(s) {
    return esc(s).replace(/\u0001/g, '<b>').replace(/\u0002/g, '</b>');
  }

  function renderWeb(q, page) {
    var ul = $('sw-webres'), more = $('sw-more');
    webResults(q, page).then(function (d) {
      var items = (d.results || []).map(function (r) {
        return '<li><a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.title || hostOf(r.url)) + '</a><span class="sw-url">' + esc(r.url.replace(/^https?:\/\//, '').slice(0, 90)) +
          '</span><p>' + (r.snip ? snippetHtml(r.snip) : esc(r.description)) + '</p></li>';
      }).join('');
      if (!page) ul.innerHTML = items || '<li class="sw-wait">Swiss hasn’t read a page about this yet. SwissBot reads more websites every day.</li>';
      else ul.insertAdjacentHTML('beforeend', items);
      more.hidden = !d.more;
      more.onclick = function () { more.hidden = true; renderWeb(q, page + 1); };
    }).catch(function () {
      $('sw-websec').hidden = true; // SwissBot isn't switched on yet: just hide this part
      var sug = document.querySelector('.sw-suggest'); if (sug) sug.hidden = true;
    });
  }

  function renderWiki(q) {
    var l = lang(), base = 'https://' + l + '.wikipedia.org', ul = $('sw-wiki');
    getJson(base + '/w/api.php?action=query&list=search&format=json&origin=*&srlimit=4&srsearch=' + encodeURIComponent(q))
      .then(function (d) {
        var hits = (d.query && d.query.search) || [];
        if (!hits.length) { ul.innerHTML = '<li class="sw-wait">No Wikipedia articles found.</li>'; return; }
        ul.innerHTML = hits.map(function (h) {
          var url = base + '/wiki/' + encodeURIComponent(h.title.replace(/ /g, '_'));
          return '<li><a href="' + url + '" target="_blank" rel="noopener">' + esc(h.title) + '</a><span class="sw-url">' + l + '.wikipedia.org</span><p>' + esc(strip(h.snippet)) + '…</p></li>';
        }).join('');
        if ($('sw-answer').innerHTML) return;
        return getJson(base + '/api/rest_v1/page/summary/' + encodeURIComponent(hits[0].title.replace(/ /g, '_'))).then(function (s) {
          if (!s.extract || s.type === 'disambiguation' || $('sw-answer').innerHTML) return;
          var img = s.thumbnail ? '<img src="' + esc(s.thumbnail.source) + '" alt="">' : '';
          $('sw-answer').innerHTML = '<div class="sw-card">' + img + '<div><h3>' + esc(s.title) + '</h3><p>' + esc(s.extract) + '</p><a href="' + esc(s.content_urls.desktop.page) + '" target="_blank" rel="noopener">Read more on Wikipedia</a></div></div>';
        });
      })
      .catch(function () { ul.innerHTML = '<li class="sw-wait">Couldn’t reach Wikipedia. Check your internet and try again.</li>'; });
  }

  function suggestForm() {
    return '<details class="sw-suggest"><summary>Know a good website Swiss should read?</summary>' +
      '<form id="sw-sug"><input type="text" name="url" placeholder="example.com" aria-label="Website address" required> <button class="btn" type="submit">Suggest</button></form><p id="sw-sug-msg" class="sw-wait"></p>' +
      '<p class="sw-src">SwissBot only reads websites the owner has checked, so Swiss stays safe for everyone. <a href="/swiss-bot.html">About SwissBot</a></p></details>';
  }

  function wireSuggest() {
    var f = $('sw-sug'); if (!f) return;
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = $('sw-sug-msg'); msg.textContent = 'Sending…';
      server().then(function (base) {
        return fetch(base + '/swiss/suggest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: f.url.value }) });
      }).then(function (r) { return r.json(); })
        .then(function (d) { msg.textContent = d.message || d.error || 'Done.'; if (d.ok) f.reset(); })
        .catch(function () { msg.textContent = 'Couldn’t send that. Try again later.'; });
    });
  }

  function results(el, q) {
    if (!q) { el.innerHTML = ''; return; }
    var site = searchSite(q), html = sitesHtml(q) + '<div id="sw-answer"></div>';
    if (site.length) {
      html += '<h2>On Stick Hubs</h2><ol class="sw-list">' + site.map(function (p) {
        return '<li><a href="' + p[1] + '">' + esc(p[0]) + '</a><span class="sw-url">' + (/^https:/.test(p[1]) ? p[1].replace(/^https:\/\/|\/$/g, '') : 'stick-hubs.github.io/' + p[1]) + '</span><p>' + esc(p[2]) + '</p></li>';
      }).join('') + '</ol>';
    }
    html += '<div id="sw-fandom"><h2>From Fandom wikis</h2><ol class="sw-list" id="sw-fandom-list"><li class="sw-wait">Searching…</li></ol></div>';
    html += '<div id="sw-websec"><h2>From the web</h2><ol class="sw-list" id="sw-webres"><li class="sw-wait">Searching…</li></ol><button type="button" class="btn sw-morebtn" id="sw-more" hidden>More results</button></div>' +
      '<h2>From Wikipedia</h2><ol class="sw-list" id="sw-wiki"><li class="sw-wait">Searching…</li></ol>' + suggestForm();
    if (calc(q.trim()) !== null && !typedAddress(q)) html = '<div id="sw-answer"></div>';
    el.innerHTML = html;
    var a = answer(q);
    if (a) a.then(function (h) { if (h) $('sw-answer').innerHTML = h; }).catch(function () {});
    if ($('sw-webres')) { renderFandom(q); renderWeb(q, 0); renderWiki(q); wireSuggest(); }
    el.addEventListener('click', function (e) {
      var b = e.target.closest('.sw-say'); if (b) new Audio(b.getAttribute('data-audio')).play().catch(function () {});
    });
  }

  function stats(el) {
    server().then(function (base) { return base && getJson(base + '/swiss/stats'); }).then(function (s) {
      if (s && s.pages) el.textContent = 'Swiss has read ' + s.pages.toLocaleString() + ' pages from ' + s.sites.toLocaleString() + ' websites so far, and reads more every day.';
    }).catch(function () {});
  }

  window.Swiss = { box: box, results: results, stats: stats, server: server, calc: calc, siteMatches: siteMatches, typedAddress: typedAddress,
    // used by the Swiss website (stick-hubs.github.io/swiss/)
    answer: answer, sitesHtml: sitesHtml, searchSite: searchSite, pickWikis: pickWikis, fandomApi: fandomApi, getJson: getJson, esc: esc, strip: strip,
    hostOf: hostOf, lang: lang, snippetHtml: snippetHtml, bad: BAD, suggestForm: suggestForm, wireSuggest: wireSuggest, booksBox: booksBox, mapBox: mapBox };
})();
