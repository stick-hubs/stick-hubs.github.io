// Stick Hubs server: a Cloudflare Worker that runs
//   1. BluePixel Duo (talks to Claude Opus 5.5), at POST /chat
//   2. the Game Hub, where people publish BluePixel projects, at /hub/...
//
// Secrets (set with `npx wrangler secret put NAME` or in the Cloudflare dashboard):
//   ANTHROPIC_API_KEY  your Anthropic API key (never put it in the website's code)
//   OWNER_PASS         a long secret phrase; a device that sends it has no Duo limit and can remove any project
// Variables (wrangler.toml [vars]):
//   DAILY_LIMIT          Duo messages per person per day for everyone else (default 10)
//   GLOBAL_DAILY_LIMIT   Duo messages per day for everyone together, so the bill can't run away (default 200)
//   PUBLISH_DAILY_LIMIT  projects one person can publish or update per day (default 5)
//   SITE_URL             the website (default https://stick-hubs.github.io)
// Accounts (sign in with GitHub) need a GitHub OAuth App:
//   GITHUB_CLIENT_ID     (variable) the app's Client ID
//   GITHUB_CLIENT_SECRET (secret)   the app's client secret
// KV namespace binding:
//   DUO_KV               stores Duo message counts, Game Hub projects and accounts
// D1 database binding (for friends and chat):
//   SH_DB                friend lists, chat messages, reports and the Swiss search index (tables are made automatically)
// Cron Trigger (for the Swiss search robot): */2 * * * *
// AI                   Workers AI (free daily allowance), used by WorkSheet++ for courses people write themselves,
//                      the Schwätzli picture robot and Hanover (the answer box on Swiss)

const MODEL = 'claude-opus-5-5';
const MAX_TOKENS = 4096;
const MAX_MESSAGES = 40;
const MAX_CHARS = 60000;

const MAX_FILE = 10 * 1024 * 1024; // a published .sl file can be up to 10 MB
const MAX_THUMB = 300 * 1024;
const MAX_INDEX = 1000; // projects kept in the Game Hub list
const HIDE_AFTER_REPORTS = 3;

const ALLOWED_ORIGINS = [
    'https://stick-hubs.github.io',
    'https://skyclouds.bitbucket.io', // Skycloud mail
    'https://app.stick-lab.local', // the BluePixel desktop app
    'http://localhost:8765',
    'mx://launcher', // MX Launcher on Windows and Mac
    'mx://player'
];

const corsHeaders = origin => ({
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type, x-duo-owner, authorization',
    'Access-Control-Expose-Headers': 'x-duo-remaining, x-duo-limit',
    'Vary': 'Origin'
});

const json = (status, body, headers) => new Response(JSON.stringify(body), {
    status,
    headers: {'content-type': 'application/json', ...headers}
});

// Constant-time comparison so secrets can't be guessed by timing.
const sameSecret = (a, b) => {
    if (typeof a !== 'string' || typeof b !== 'string' || !b) return false;
    let diff = a.length ^ b.length;
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
        diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
    }
    return diff === 0;
};

const isOwner = (request, env) => sameSecret(request.headers.get('x-duo-owner') || '', env.OWNER_PASS || '');

const today = () => new Date().toISOString().slice(0, 10);
const clientIp = request => request.headers.get('CF-Connecting-IP') || 'unknown';

// ---------------------------------------------------------------- Duo

const validMessages = messages => Array.isArray(messages) && messages.length > 0 &&
    messages.length <= MAX_MESSAGES &&
    messages.every(m => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string') &&
    messages[messages.length - 1].role === 'user' &&
    messages.reduce((n, m) => n + m.content.length, 0) <= MAX_CHARS;

const handleChat = async (request, env, cors) => {
    if (!env.ANTHROPIC_API_KEY) {
        return json(500, {error: 'The Duo server has no API key yet.'}, cors);
    }
    let body;
    try {
        body = await request.json();
    } catch (e) {
        return json(400, {error: 'Bad request'}, cors);
    }
    if (!validMessages(body.messages)) {
        return json(400, {error: 'That conversation is too long. Start a new chat.'}, cors);
    }

    // Daily limits, unless this is the owner's device:
    // each person gets DAILY_LIMIT messages, and everyone together gets GLOBAL_DAILY_LIMIT.
    const owner = isOwner(request, env);
    const limit = Math.max(1, parseInt(env.DAILY_LIMIT || '10', 10));
    const globalLimit = Math.max(1, parseInt(env.GLOBAL_DAILY_LIMIT || '200', 10));
    let remaining = 'unlimited';
    if (!owner) {
        const day = today();
        const key = `count:${day}:${clientIp(request)}`;
        const globalKey = `total:${day}`;
        const [usedText, totalText] = await Promise.all([env.DUO_KV.get(key), env.DUO_KV.get(globalKey)]);
        const used = parseInt(usedText || '0', 10);
        const total = parseInt(totalText || '0', 10);
        if (used >= limit) {
            return json(429, {
                error: `You've used all ${limit} Duo messages for today. Come back tomorrow, ` +
                    'or add your own Anthropic API key in Duo settings.'
            }, {...cors, 'x-duo-remaining': '0', 'x-duo-limit': String(limit)});
        }
        if (total >= globalLimit) {
            return json(429, {
                error: 'Duo is resting: everyone together has used today\'s free messages. ' +
                    'Try again tomorrow, or add your own Anthropic API key in Duo settings.'
            }, {...cors, 'x-duo-remaining': '0', 'x-duo-limit': String(limit)});
        }
        const ttl = {expirationTtl: 60 * 60 * 30};
        // Counting is best effort: if the counter store is briefly busy, the message still goes through.
        await Promise.all([
            env.DUO_KV.put(key, String(used + 1), ttl).catch(() => null),
            env.DUO_KV.put(globalKey, String(total + 1), ttl).catch(() => null)
        ]);
        remaining = String(Math.min(limit - used - 1, globalLimit - total - 1));
    }

    const upstream = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
            'content-type': 'application/json',
            'x-api-key': env.ANTHROPIC_API_KEY,
            'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
            model: MODEL,
            max_tokens: MAX_TOKENS,
            system: typeof body.system === 'string' ? body.system.slice(0, 24000) : undefined,
            messages: body.messages,
            stream: true
        })
    });
    if (!upstream.ok) {
        const text = await upstream.text();
        let message = `Claude returned an error (${upstream.status}).`;
        try {
            message = JSON.parse(text).error.message || message;
        } catch (e) {
            // keep the generic message
        }
        return json(502, {error: message}, cors);
    }
    // Pass the stream of words straight through to BluePixel.
    return new Response(upstream.body, {
        status: 200,
        headers: {
            ...cors,
            'content-type': 'text/event-stream',
            'cache-control': 'no-cache',
            'x-duo-remaining': remaining,
            'x-duo-limit': owner ? 'unlimited' : String(limit)
        }
    });
};

// ---------------------------------------------------------------- Game Hub
//
// KV keys:
//   hub:index        JSON list of every published project (newest first), with a hash of each edit key
//   hub:file:<id>    the .sl file
//   hub:thumb:<id>   the cover picture (JPEG or PNG)
//   hub:pub:<day>:<ip>     how many projects this person published today
//   hub:rep:<id>:<ip>      this person already reported this project

// Words that can't be used in titles, names or descriptions (the Game Hub is for kids).
const BLOCKED_WORDS = [
    'fuck', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'porn', 'sex', 'nude', 'naked', 'nigg', 'fag', 'retard',
    'rape', 'kill yourself', 'kys', 'nazi', 'hitler', 'whore', 'slut', 'asshole', 'bastard',
    'anjing', 'bangsat', 'kontol', 'memek', 'ngentot', 'babi', 'goblok', 'tolol', 'jancok', 'bajingan'
];

const cleanText = (value, max) => String(value || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const hasBlockedWord = text => {
    const plain = text.toLowerCase().replace(/[^a-z ]/g, '');
    const squashed = plain.replace(/ /g, '');
    return BLOCKED_WORDS.some(w => plain.includes(w) || squashed.includes(w.replace(/ /g, '')));
};

const randomId = length => {
    const bytes = crypto.getRandomValues(new Uint8Array(length));
    const chars = 'abcdefghijkmnopqrstuvwxyz23456789';
    return Array.from(bytes, b => chars[b % chars.length]).join('');
};

const sha256 = async text => {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
};

const readIndex = async env => {
    try {
        return JSON.parse(await env.DUO_KV.get('hub:index') || '[]');
    } catch (e) {
        return [];
    }
};
const writeIndex = (env, index) => env.DUO_KV.put('hub:index', JSON.stringify(index.slice(0, MAX_INDEX)));

// What everyone may see about a project (never the edit key hash).
const publicInfo = p => ({
    id: p.id, title: p.title, author: p.author, description: p.description,
    created: p.created, updated: p.updated, size: p.size, thumbType: p.thumbType,
    ownerLogin: p.ownerLogin || null
});

const isSlFile = bytes => {
    const magic = [0x53, 0x54, 0x49, 0x43, 0x4b, 0x4c, 0x41, 0x42]; // "STICKLAB"
    return bytes.length > 9 && magic.every((b, i) => bytes[i] === b);
};

const handlePublish = async (request, env, cors) => {
    let form;
    try {
        form = await request.formData();
    } catch (e) {
        return json(400, {error: 'Bad request'}, cors);
    }
    const title = cleanText(form.get('title'), 60);
    const author = cleanText(form.get('author'), 30);
    const description = cleanText(form.get('description'), 500);
    const file = form.get('file');
    const thumb = form.get('thumb');
    if (!title) return json(400, {error: 'Give your project a title.'}, cors);
    if (!author) return json(400, {error: 'Add a nickname.'}, cors);
    if (hasBlockedWord(`${title} ${author} ${description}`)) {
        return json(400, {error: 'Please change the title, nickname or description: they have a word that isn\'t allowed on the Game Hub.'}, cors);
    }
    if (!file || typeof file.arrayBuffer !== 'function') return json(400, {error: 'The project file is missing.'}, cors);
    if (file.size > MAX_FILE) return json(413, {error: 'Projects can be up to 10 MB. Try making the pictures or sounds smaller.'}, cors);
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!isSlFile(bytes)) return json(400, {error: 'Only BluePixel projects (.sl2) can be published.'}, cors);
    let thumbBytes = null;
    let thumbType = null;
    if (thumb && typeof thumb.arrayBuffer === 'function' && thumb.size > 0) {
        if (thumb.size > MAX_THUMB || !/^image\/(jpeg|png)$/.test(thumb.type)) {
            return json(400, {error: 'The cover picture must be a JPEG or PNG under 300 KB.'}, cors);
        }
        thumbBytes = await thumb.arrayBuffer();
        thumbType = thumb.type;
    }

    const owner = isOwner(request, env);
    const user = await sessionUser(request, env);
    if (!owner) {
        const limit = Math.max(1, parseInt(env.PUBLISH_DAILY_LIMIT || '5', 10));
        const key = `hub:pub:${today()}:${clientIp(request)}`;
        const used = parseInt(await env.DUO_KV.get(key) || '0', 10);
        if (used >= limit) {
            return json(429, {error: `You can publish ${limit} times a day. Try again tomorrow.`}, cors);
        }
        await env.DUO_KV.put(key, String(used + 1), {expirationTtl: 60 * 60 * 30}).catch(() => null);
    }

    const index = await readIndex(env);
    const now = new Date().toISOString();
    const updateId = cleanText(form.get('id'), 20);
    let entry;
    let editKey = null;
    if (updateId) {
        entry = index.find(p => p.id === updateId);
        if (!entry) return json(404, {error: 'That project is no longer on the Game Hub. Publish it as a new project.'}, cors);
        const given = cleanText(form.get('editKey'), 100);
        const isAuthor = (user && entry.ownerId === user.id) || sameSecret(await sha256(given), entry.keyHash);
        if (!owner && !isAuthor) {
            return json(403, {error: 'Only the device that published this project can update it.'}, cors);
        }
        Object.assign(entry, {title, author, description, updated: now, size: bytes.length});
        if (thumbType) entry.thumbType = thumbType;
        index.splice(index.indexOf(entry), 1);
    } else {
        editKey = randomId(24);
        entry = {
            id: randomId(8), title, author, description, created: now, updated: now,
            size: bytes.length, thumbType, keyHash: await sha256(editKey), reports: 0, hidden: false
        };
    }
    if (user && !entry.ownerId) {
        entry.ownerId = user.id;
        entry.ownerLogin = user.login;
    }
    await env.DUO_KV.put(`hub:file:${entry.id}`, bytes);
    if (thumbBytes) await env.DUO_KV.put(`hub:thumb:${entry.id}`, thumbBytes);
    index.unshift(entry);
    await writeIndex(env, index);
    if (user) await award(env, lc(user.login), 'game-maker');
    return json(200, {ok: true, id: entry.id, editKey, project: publicInfo(entry)}, cors);
};

const handleList = async (env, cors) => {
    const index = await readIndex(env);
    return json(200, {projects: index.filter(p => !p.hidden).map(publicInfo)},
        {...cors, 'cache-control': 'public, max-age=30'});
};

const handleInfo = async (env, cors, id) => {
    const entry = (await readIndex(env)).find(p => p.id === id && !p.hidden);
    if (!entry) return json(404, {error: 'This project isn\'t on the Game Hub.'}, cors);
    return json(200, {project: publicInfo(entry)}, cors);
};

const handleFile = async (env, cors, id, kind) => {
    const entry = (await readIndex(env)).find(p => p.id === id && !p.hidden);
    if (!entry) return json(404, {error: 'This project isn\'t on the Game Hub.'}, cors);
    const data = await env.DUO_KV.get(`hub:${kind}:${id}`, 'arrayBuffer');
    if (!data) return json(404, {error: 'Not found'}, cors);
    return new Response(data, {
        headers: {
            ...cors,
            'content-type': kind === 'thumb' ? (entry.thumbType || 'image/jpeg') : 'application/x-stick-lab',
            'cache-control': 'public, max-age=60'
        }
    });
};

const handleReport = async (request, env, cors) => {
    let body;
    try {
        body = await request.json();
    } catch (e) {
        return json(400, {error: 'Bad request'}, cors);
    }
    const id = cleanText(body.id, 20);
    const index = await readIndex(env);
    const entry = index.find(p => p.id === id);
    if (!entry) return json(404, {error: 'Not found'}, cors);
    const seenKey = `hub:rep:${id}:${clientIp(request)}`;
    if (await env.DUO_KV.get(seenKey)) return json(200, {ok: true}, cors);
    await env.DUO_KV.put(seenKey, '1', {expirationTtl: 60 * 60 * 24 * 60});
    entry.reports = (entry.reports || 0) + 1;
    if (entry.reports >= HIDE_AFTER_REPORTS) entry.hidden = true;
    await writeIndex(env, index);
    return json(200, {ok: true}, cors);
};

// The author (with the edit key saved on their device) or the owner can remove a project.
const handleDelete = async (request, env, cors) => {
    let body;
    try {
        body = await request.json();
    } catch (e) {
        return json(400, {error: 'Bad request'}, cors);
    }
    const id = cleanText(body.id, 20);
    const index = await readIndex(env);
    const entry = index.find(p => p.id === id);
    if (!entry) return json(404, {error: 'Not found'}, cors);
    const user = await sessionUser(request, env);
    const allowed = isOwner(request, env) || (user && entry.ownerId === user.id) ||
        sameSecret(await sha256(cleanText(body.editKey, 100)), entry.keyHash);
    if (!allowed) return json(403, {error: 'Only the person who published this project can remove it.'}, cors);
    index.splice(index.indexOf(entry), 1);
    await writeIndex(env, index);
    await Promise.all([env.DUO_KV.delete(`hub:file:${id}`), env.DUO_KV.delete(`hub:thumb:${id}`)]);
    return json(200, {ok: true}, cors);
};


// ---------------------------------------------------------------- Accounts (sign in with GitHub)
//
// KV keys:
//   user:<githubId>      the profile (JSON)
//   login:<login>        githubId for a GitHub username (lower case)
//   sess:<token-hash>    githubId for a signed-in device (expires after 30 days)
//   img:<kind>:<id>      profile picture or banner image
//   urep:<id>:<ip>       this person already reported this profile

const SESSION_DAYS = 30;
const MAX_AVATAR = 300 * 1024;
const MAX_BANNER = 600 * 1024;
const ACCENTS = ['#2a6ab8', '#2f9a2a', '#e53935', '#fb8c00', '#8e24aa', '#00897b', '#f6b93b', '#455a64'];
const BANNERS = ['sky', 'sunset', 'night', 'forest', 'lava', 'ocean'];
const FAVORITES = ['', 'Stick Legions II', 'Battle Chess', 'Sort It!', 'Age of War Mobile', 'BluePixel'];

const siteUrl = env => (env.SITE_URL || 'https://stick-hubs.github.io').replace(/\/$/, '');

const hmac = async (secret, text) => {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
    const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(text));
    return Array.from(new Uint8Array(sig), b => b.toString(16).padStart(2, '0')).join('');
};

const sessionUser = async (request, env) => {
    const auth = request.headers.get('authorization') || '';
    const m = /^Bearer ([a-z0-9]{20,80})$/i.exec(auth);
    if (!m) return null;
    const id = await env.DUO_KV.get(`sess:${await sha256(m[1])}`);
    if (!id) return null;
    try {
        return JSON.parse(await env.DUO_KV.get(`user:${id}`) || 'null');
    } catch (e) {
        return null;
    }
};

const imageUrl = (base, kind, user) => (user[`${kind}Version`] ? `${base}/img/${kind}/${user.id}?v=${user[`${kind}Version`]}` : null);

// What everyone may see about an account.
const publicProfile = (user, base) => ({
    login: user.login,
    displayName: user.displayName || user.login,
    bio: user.bio || '',
    accent: user.accent || ACCENTS[0],
    bannerPreset: user.bannerPreset || 'sky',
    favorite: user.favorite || '',
    joined: user.created,
    avatar: imageUrl(base, 'avatar', user) || user.githubAvatar || null,
    banner: imageUrl(base, 'banner', user)
});

// Where to go back to after signing in: only the Stick Hubs website or a test copy of it.
const safeReturn = (value, env) => {
    try {
        const url = new URL(value);
        if (ALLOWED_ORIGINS.includes(url.origin) || url.origin === new URL(siteUrl(env)).origin) return url.href.split('#')[0];
    } catch (e) {
        // fall through
    }
    return `${siteUrl(env)}/account.html`;
};

const handleLogin = async (request, env, url) => {
    if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) {
        return new Response('Accounts are not switched on yet.', {status: 503});
    }
    const back = safeReturn(url.searchParams.get('return') || '', env);
    const payload = `${Date.now()}|${back}`;
    const state = `${btoa(payload).replace(/=+$/, '')}.${await hmac(env.GITHUB_CLIENT_SECRET, payload)}`;
    const target = new URL('https://github.com/login/oauth/authorize');
    target.searchParams.set('client_id', env.GITHUB_CLIENT_ID);
    target.searchParams.set('redirect_uri', `${url.origin}/auth/callback`);
    target.searchParams.set('state', state);
    target.searchParams.set('allow_signup', 'true');
    return Response.redirect(target.href, 302);
};

const handleCallback = async (request, env, url) => {
    const fail = (back, why) => Response.redirect(`${back}#signin-error=${encodeURIComponent(why)}`, 302);
    const [encoded, sig] = (url.searchParams.get('state') || '').split('.');
    let payload = '';
    try {
        payload = atob(encoded || '');
    } catch (e) {
        payload = '';
    }
    const [time, back] = [payload.slice(0, payload.indexOf('|')), payload.slice(payload.indexOf('|') + 1)];
    const home = `${siteUrl(env)}/account.html`;
    if (!payload || !sig || !sameSecret(sig, await hmac(env.GITHUB_CLIENT_SECRET || '', payload))) return fail(home, 'Sign-in link is broken. Try again.');
    const goBack = safeReturn(back, env);
    if (Date.now() - parseInt(time, 10) > 15 * 60 * 1000) return fail(goBack, 'Sign-in took too long. Try again.');
    const code = url.searchParams.get('code');
    if (!code) return fail(goBack, 'Sign-in was cancelled.');

    const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {'content-type': 'application/json', 'accept': 'application/json'},
        body: JSON.stringify({client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code,
            redirect_uri: `${url.origin}/auth/callback`})
    });
    const tokenBody = await tokenResponse.json().catch(() => ({}));
    if (!tokenBody.access_token) return fail(goBack, 'GitHub did not sign you in. Try again.');
    const ghResponse = await fetch('https://api.github.com/user', {
        headers: {'authorization': `Bearer ${tokenBody.access_token}`, 'accept': 'application/vnd.github+json', 'user-agent': 'stick-hubs'}
    });
    const gh = await ghResponse.json().catch(() => ({}));
    if (!gh.id || !gh.login) return fail(goBack, 'Could not read your GitHub account.');

    const id = String(gh.id);
    let user = null;
    try {
        user = JSON.parse(await env.DUO_KV.get(`user:${id}`) || 'null');
    } catch (e) {
        user = null;
    }
    const now = new Date().toISOString();
    if (!user) {
        user = {id, login: gh.login, displayName: cleanText(gh.login, 30), bio: '', accent: ACCENTS[0], bannerPreset: 'sky',
            favorite: '', created: now};
    }
    if (user.login !== gh.login) {
        await env.DUO_KV.delete(`login:${user.login.toLowerCase()}`).catch(() => null);
        user.login = gh.login;
    }
    user.githubAvatar = typeof gh.avatar_url === 'string' ? gh.avatar_url : null;
    user.lastSeen = now;
    const token = randomId(40);
    await Promise.all([
        env.DUO_KV.put(`user:${id}`, JSON.stringify(user)),
        env.DUO_KV.put(`login:${gh.login.toLowerCase()}`, id),
        env.DUO_KV.put(`sess:${await sha256(token)}`, id, {expirationTtl: SESSION_DAYS * 24 * 60 * 60})
    ]);
    return Response.redirect(`${goBack}#session=${token}`, 302);
};

const handleLogout = async (request, env, cors) => {
    const m = /^Bearer ([a-z0-9]{20,80})$/i.exec(request.headers.get('authorization') || '');
    if (m) await env.DUO_KV.delete(`sess:${await sha256(m[1])}`);
    return json(200, {ok: true}, cors);
};

const handleMe = async (request, env, cors, base) => {
    const user = await sessionUser(request, env);
    if (!user) return json(401, {error: 'Please sign in again.'}, cors);
    if (request.method === 'GET') return json(200, {profile: publicProfile(user, base), id: user.id, age: ageInfo(user)}, cors);
    let body;
    try {
        body = await request.json();
    } catch (e) {
        return json(400, {error: 'Bad request'}, cors);
    }
    const next = {...user};
    if ('displayName' in body) next.displayName = cleanText(body.displayName, 30) || user.login;
    if ('bio' in body) next.bio = String(body.bio || '').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').slice(0, 300).trim();
    if ('accent' in body && ACCENTS.includes(body.accent)) next.accent = body.accent;
    if ('bannerPreset' in body && BANNERS.includes(body.bannerPreset)) next.bannerPreset = body.bannerPreset;
    if ('favorite' in body && FAVORITES.includes(body.favorite)) next.favorite = body.favorite;
    if (hasBlockedWord(`${next.displayName} ${next.bio}`)) {
        return json(400, {error: 'Your name or bio has a word that isn\'t allowed on Stick Hubs. Please change it.'}, cors);
    }
    next.updated = new Date().toISOString();
    await env.DUO_KV.put(`user:${user.id}`, JSON.stringify(next));
    return json(200, {profile: publicProfile(next, base)}, cors);
};

const isImage = (bytes, type) => {
    if (type === 'image/png') return bytes[0] === 0x89 && bytes[1] === 0x50;
    if (type === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8;
    if (type === 'image/webp') return bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
    return false;
};

const handleMeImage = async (request, env, cors, base, kind) => {
    const user = await sessionUser(request, env);
    if (!user) return json(401, {error: 'Please sign in again.'}, cors);
    const type = (request.headers.get('content-type') || '').split(';')[0].trim();
    const bytes = new Uint8Array(await request.arrayBuffer());
    const next = {...user};
    if (bytes.length === 0) {
        // an empty upload removes the picture
        await env.DUO_KV.delete(`img:${kind}:${user.id}`);
        delete next[`${kind}Version`];
        delete next[`${kind}Type`];
    } else {
        const max = kind === 'avatar' ? MAX_AVATAR : MAX_BANNER;
        if (bytes.length > max || !isImage(bytes, type)) {
            return json(400, {error: `Pictures must be PNG, JPEG or WebP, under ${Math.round(max / 1024)} KB.`}, cors);
        }
        await env.DUO_KV.put(`img:${kind}:${user.id}`, bytes);
        next[`${kind}Version`] = Date.now().toString(36);
        next[`${kind}Type`] = type;
    }
    await env.DUO_KV.put(`user:${user.id}`, JSON.stringify(next));
    return json(200, {profile: publicProfile(next, base)}, cors);
};

const userByLogin = async (env, login) => {
    const id = await env.DUO_KV.get(`login:${String(login).toLowerCase()}`);
    if (!id) return null;
    try {
        return JSON.parse(await env.DUO_KV.get(`user:${id}`) || 'null');
    } catch (e) {
        return null;
    }
};

const handleProfile = async (env, cors, base, login) => {
    const user = await userByLogin(env, login);
    if (!user) return json(404, {error: 'There is no Stick Hubs account with that name.'}, cors);
    const projects = (await readIndex(env)).filter(p => p.ownerId === user.id && !p.hidden).map(publicInfo);
    return json(200, {profile: publicProfile(user, base), projects}, {...cors, 'cache-control': 'public, max-age=20'});
};

const handleImage = async (env, cors, kind, id) => {
    let user = null;
    try {
        user = JSON.parse(await env.DUO_KV.get(`user:${id}`) || 'null');
    } catch (e) {
        user = null;
    }
    const data = user && await env.DUO_KV.get(`img:${kind}:${id}`, 'arrayBuffer');
    if (!data) return json(404, {error: 'Not found'}, cors);
    return new Response(data, {headers: {...cors, 'content-type': user[`${kind}Type`] || 'image/png',
        'cache-control': 'public, max-age=86400'}});
};

// Reports: after 3 different people report a profile, its pictures and bio are removed.
// The owner (OWNER_PASS) resets a profile straight away.
const handleProfileReport = async (request, env, cors) => {
    let body;
    try {
        body = await request.json();
    } catch (e) {
        return json(400, {error: 'Bad request'}, cors);
    }
    const user = await userByLogin(env, cleanText(body.login, 60));
    if (!user) return json(404, {error: 'Not found'}, cors);
    const owner = isOwner(request, env);
    if (!owner) {
        const seenKey = `urep:${user.id}:${clientIp(request)}`;
        if (await env.DUO_KV.get(seenKey)) return json(200, {ok: true}, cors);
        await env.DUO_KV.put(seenKey, '1', {expirationTtl: 60 * 60 * 24 * 60});
        user.reports = (user.reports || 0) + 1;
    }
    if (owner || user.reports >= HIDE_AFTER_REPORTS) {
        await Promise.all([env.DUO_KV.delete(`img:avatar:${user.id}`), env.DUO_KV.delete(`img:banner:${user.id}`)]);
        ['avatarVersion', 'avatarType', 'bannerVersion', 'bannerType'].forEach(k => delete user[k]);
        user.bio = '';
        user.displayName = user.login;
        user.reports = 0;
    }
    await env.DUO_KV.put(`user:${user.id}`, JSON.stringify(user));
    return json(200, {ok: true, reset: owner}, cors);
};

// ---------------------------------------------------------------- friends and chat
// Stored in a D1 database (binding SH_DB) because KV only allows about 1,000 writes a day
// on the free plan. Only accepted friends can chat. Every message goes through a filter
// that hides swear words, phone numbers, emails, links and "add me on ..." apps, like Roblox.

const FRIEND_LIMIT = 200;
const MSG_MAX = 200;
const MSG_GAP_MS = 1200; // one message per 1.2 seconds
const MSG_DAILY = 500;
const REQUESTS_DAILY = 30;

let schemaReady = null;
const db = env => {
    if (!env.SH_DB) return null;
    if (!schemaReady) {
        schemaReady = env.SH_DB.batch([
            'CREATE TABLE IF NOT EXISTS friends (a TEXT NOT NULL, b TEXT NOT NULL, status TEXT NOT NULL, asker TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (a, b))',
            'CREATE INDEX IF NOT EXISTS friends_b ON friends (b)',
            'CREATE TABLE IF NOT EXISTS blocks (who TEXT NOT NULL, blocked TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (who, blocked))',
            'CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, a TEXT NOT NULL, b TEXT NOT NULL, sender TEXT NOT NULL, body TEXT NOT NULL, created INTEGER NOT NULL, unread INTEGER NOT NULL DEFAULT 1)',
            'CREATE INDEX IF NOT EXISTS messages_pair ON messages (a, b, id)',
            'CREATE INDEX IF NOT EXISTS messages_sender ON messages (sender, created)',
            'CREATE TABLE IF NOT EXISTS reports (id INTEGER PRIMARY KEY AUTOINCREMENT, reporter TEXT NOT NULL, target TEXT NOT NULL, message_id INTEGER, body TEXT, reason TEXT, created INTEGER NOT NULL)',
            'CREATE TABLE IF NOT EXISTS mutes (login TEXT PRIMARY KEY, until INTEGER NOT NULL)',
            'CREATE TABLE IF NOT EXISTS seen (login TEXT PRIMARY KEY, at INTEGER NOT NULL)'
        ].map(sql => env.SH_DB.prepare(sql))).catch(e => {
            schemaReady = null;
            throw e;
        });
    }
    return schemaReady.then(() => env.SH_DB);
};

const pair = (x, y) => (x < y ? [x, y] : [y, x]);
const lc = s => String(s || '').toLowerCase();

const BAD_WORDS = /\b(f+u+c+k\w*|sh[i1]t\w*|b[i1]tch\w*|cunt\w*|d[i1]ck\w*|puss(y|ies)|n[i1]gg\w*|fag\w*|slut\w*|wh[o0]re\w*|bastard\w*|asshole\w*|porn\w*|sex\w*|nude\w*|kontol\w*|anjing\w*|bangsat\w*|memek\w*|ngentot\w*|babi\b|goblok\w*|tolol\w*)/gi;
const OFF_SITE = /\b(discord|snap(chat)?|insta(gram)?|whats ?app|wa\.me|telegram|tele\b|tiktok|facebook|fb\b|line id|kik|skype|messenger|phone|hp\b|alamat|address)\b/gi;
const LINKS = /\b((https?:\/\/|www\.)\S+|\S+\.(com|net|org|io|gg|me|xyz|id|co|ly|app|link)\b\S*)/gi;
const EMAILS = /\S+@\S+\.\S+/g;
const NUMBERS = /(\+?\d[\d\s\-().]{5,}\d)/g; // phone numbers and other long numbers

// Hides anything unsafe with #### and says whether something was hidden.
const filterMessage = text => {
    let hidden = false;
    const hide = m => {
        hidden = true;
        return '#'.repeat(Math.max(4, Math.min(m.length, 12)));
    };
    let out = String(text).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MSG_MAX);
    out = out.replace(LINKS, m => (/^(https?:\/\/)?stick-hubs\.github\.io(\/|$)/i.test(m) ? m : hide(m)));
    out = out.replace(EMAILS, hide).replace(NUMBERS, hide).replace(BAD_WORDS, hide).replace(OFF_SITE, hide);
    return {text: out, hidden};
};

const friendCard = (user, base) => {
    const p = publicProfile(user, base);
    return {login: p.login, displayName: p.displayName, avatar: p.avatar, accent: p.accent};
};

const markSeen = async (d, login) => {
    // remember when someone was last on, at most once every 2 minutes (saves database writes)
    const row = await d.prepare('SELECT at FROM seen WHERE login = ?').bind(login).first();
    const now = Date.now();
    if (!row || now - row.at > 120000) await d.prepare('INSERT INTO seen (login, at) VALUES (?, ?) ON CONFLICT(login) DO UPDATE SET at = excluded.at').bind(login, now).run();
};

const needFriends = async (request, env, cors) => {
    const user = await sessionUser(request, env);
    if (!user) return {error: json(401, {error: 'Sign in with GitHub first.'}, cors)};
    const d = await db(env);
    if (!d) return {error: json(503, {error: 'Friends aren\'t switched on yet. The owner needs to add the SH_DB database.'}, cors)};
    return {user, me: lc(user.login), d};
};

const blockedEither = async (d, x, y) => !!(await d.prepare('SELECT 1 FROM blocks WHERE (who = ? AND blocked = ?) OR (who = ? AND blocked = ?)').bind(x, y, y, x).first());

const handleFriends = async (request, env, cors, base) => {
    const ctx = await needFriends(request, env, cors);
    if (ctx.error) return ctx.error;
    const {me, d} = ctx;
    await markSeen(d, me);
    const rows = (await d.prepare('SELECT a, b, status, asker FROM friends WHERE a = ? OR b = ? LIMIT 400').bind(me, me).all()).results || [];
    const unread = (await d.prepare('SELECT sender, COUNT(*) AS n FROM messages WHERE (a = ? OR b = ?) AND sender != ? AND unread = 1 GROUP BY sender').bind(me, me, me).all()).results || [];
    const unreadBy = Object.fromEntries(unread.map(r => [r.sender, r.n]));
    const blocked = ((await d.prepare('SELECT blocked FROM blocks WHERE who = ?').bind(me).all()).results || []).map(r => r.blocked);
    const others = rows.map(r => (r.a === me ? r.b : r.a));
    const seen = others.length ? (await d.prepare(`SELECT login, at FROM seen WHERE login IN (${others.map(() => '?').join(',')})`).bind(...others).all()).results || [] : [];
    const seenBy = Object.fromEntries(seen.map(r => [r.login, r.at]));
    const out = {friends: [], incoming: [], outgoing: [], blocked};
    for (const r of rows) {
        const other = r.a === me ? r.b : r.a;
        const u = await userByLogin(env, other);
        if (!u) continue;
        const card = friendCard(u, base);
        if (r.status === 'friends') {
            card.unread = unreadBy[other] || 0;
            card.online = !!seenBy[other] && Date.now() - seenBy[other] < 5 * 60000;
            out.friends.push(card);
        } else if (r.asker === me) {
            out.outgoing.push(card);
        } else {
            out.incoming.push(card);
        }
    }
    out.friends.sort((x, y) => (y.unread - x.unread) || (y.online - x.online) || x.displayName.localeCompare(y.displayName));
    return json(200, out, cors);
};

const handleFriendAction = async (request, env, cors, action) => {
    const ctx = await needFriends(request, env, cors);
    if (ctx.error) return ctx.error;
    const {me, d} = ctx;
    let body = {};
    try {
        body = await request.json();
    } catch (e) {
        // empty
    }
    const other = lc(body.login).replace(/^@/, '').trim();
    if (!/^[a-z0-9-]{1,39}$/.test(other)) return json(400, {error: 'Type a Stick Hubs username.'}, cors);
    if (other === me) return json(400, {error: 'You can\'t add yourself.'}, cors);
    const [a, b] = pair(me, other);
    const row = await d.prepare('SELECT status, asker FROM friends WHERE a = ? AND b = ?').bind(a, b).first();
    const now = Date.now();

    if (action === 'request') {
        const target = await userByLogin(env, other);
        if (!target) return json(404, {error: 'There is no Stick Hubs account called "' + other + '". They need to sign in to Stick Hubs once first.'}, cors);
        if (await blockedEither(d, me, other)) return json(403, {error: 'You can\'t add this person.'}, cors);
        if (row && row.status === 'friends') return json(200, {ok: true, status: 'friends'}, cors);
        if (row && row.asker !== me) { // they already asked me: just accept
            await d.prepare('UPDATE friends SET status = \'friends\' WHERE a = ? AND b = ?').bind(a, b).run();
            await friendsMade(env, d, me, other);
            return json(200, {ok: true, status: 'friends'}, cors);
        }
        if (row) return json(200, {ok: true, status: 'sent'}, cors);
        const count = await d.prepare('SELECT COUNT(*) AS n FROM friends WHERE a = ? OR b = ?').bind(me, me).first();
        if (count.n >= FRIEND_LIMIT) return json(429, {error: `You can have up to ${FRIEND_LIMIT} friends and requests.`}, cors);
        const sentToday = await d.prepare('SELECT COUNT(*) AS n FROM friends WHERE asker = ? AND created > ?').bind(me, now - 86400000).first();
        if (sentToday.n >= REQUESTS_DAILY) return json(429, {error: 'You\'ve sent a lot of friend requests today. Try again tomorrow.'}, cors);
        await d.prepare('INSERT INTO friends (a, b, status, asker, created) VALUES (?, ?, \'pending\', ?, ?)').bind(a, b, me, now).run();
        await notify(env, other, `freq:${me}`, `@${me} wants to be your friend`, 'friends.html', true);
        await mailSystem(env, other, `${me} wants to be your friend`, `${me} sent you a friend request on Stick Hubs.\n\nSay yes or no here: https://stick-hubs.github.io/friends.html\n\nOnce you're friends, you can email each other on Skycloud.`);
        return json(200, {ok: true, status: 'sent'}, cors);
    }
    if (action === 'accept') {
        if (!row || row.asker === me) return json(404, {error: 'That friend request isn\'t there any more.'}, cors);
        await d.prepare('UPDATE friends SET status = \'friends\' WHERE a = ? AND b = ?').bind(a, b).run();
        await friendsMade(env, d, me, other);
        return json(200, {ok: true, status: 'friends'}, cors);
    }
    if (action === 'decline' || action === 'remove') {
        await d.prepare('DELETE FROM friends WHERE a = ? AND b = ?').bind(a, b).run();
        return json(200, {ok: true}, cors);
    }
    if (action === 'block') {
        await d.batch([
            d.prepare('DELETE FROM friends WHERE a = ? AND b = ?').bind(a, b),
            d.prepare('INSERT OR IGNORE INTO blocks (who, blocked, created) VALUES (?, ?, ?)').bind(me, other, now)
        ]);
        return json(200, {ok: true}, cors);
    }
    if (action === 'unblock') {
        await d.prepare('DELETE FROM blocks WHERE who = ? AND blocked = ?').bind(me, other).run();
        return json(200, {ok: true}, cors);
    }
    return json(404, {error: 'Not found'}, cors);
};

// two people just became friends: tell the one who asked, and hand out badges
const friendsMade = async (env, d, me, other) => {
    await notify(env, other, `facc:${me}`, `@${me} accepted your friend request. Say hi!`, `friends.html?chat=${me}`);
    for (const who of [me, other]) {
        await award(env, who, 'first-friend');
        const n = await d.prepare('SELECT COUNT(*) AS n FROM friends WHERE (a = ? OR b = ?) AND status = \'friends\'').bind(who, who).first();
        if (n.n >= 5) await award(env, who, 'five-friends');
    }
    await d.prepare('UPDATE notes SET unread = 0 WHERE login = ? AND kind = ?').bind(me, `freq:${other}`).run().catch(() => null);
};

const areFriends = async (d, me, other) => {
    const [a, b] = pair(me, other);
    const row = await d.prepare('SELECT status FROM friends WHERE a = ? AND b = ?').bind(a, b).first();
    return !!row && row.status === 'friends';
};

const handleChatRead = async (request, env, cors, other, url) => {
    const ctx = await needFriends(request, env, cors);
    if (ctx.error) return ctx.error;
    const {me, d} = ctx;
    other = lc(other);
    if (!(await areFriends(d, me, other))) return json(403, {error: 'You can only chat with friends.'}, cors);
    const [a, b] = pair(me, other);
    const after = Math.max(0, parseInt(url.searchParams.get('after') || '0', 10) || 0);
    const rows = after ?
        (await d.prepare('SELECT id, sender, body, created FROM messages WHERE a = ? AND b = ? AND id > ? ORDER BY id LIMIT 100').bind(a, b, after).all()).results :
        ((await d.prepare('SELECT id, sender, body, created FROM messages WHERE a = ? AND b = ? ORDER BY id DESC LIMIT 60').bind(a, b).all()).results || []).reverse();
    if ((rows || []).some(r => r.sender === other)) {
        await d.prepare('UPDATE messages SET unread = 0 WHERE a = ? AND b = ? AND sender = ? AND unread = 1').bind(a, b, other).run();
        const sd = await socialDb(env);
        if (sd) await sd.prepare('UPDATE notes SET unread = 0 WHERE login = ? AND kind = ? AND unread = 1').bind(me, `msg:${other}`).run();
    }
    await markSeen(d, me);
    const seen = await d.prepare('SELECT at FROM seen WHERE login = ?').bind(other).first();
    return json(200, {messages: rows || [], online: !!seen && Date.now() - seen.at < 5 * 60000}, cors);
};

const handleChatSend = async (request, env, cors) => {
    const ctx = await needFriends(request, env, cors);
    if (ctx.error) return ctx.error;
    const {me, d} = ctx;
    let body = {};
    try {
        body = await request.json();
    } catch (e) {
        // empty
    }
    const other = lc(body.to);
    if (!/^[a-z0-9-]{1,39}$/.test(other) || !(await areFriends(d, me, other))) return json(403, {error: 'You can only chat with friends.'}, cors);
    if (await blockedEither(d, me, other)) return json(403, {error: 'You can\'t message this person.'}, cors);
    const now = Date.now();
    const mute = await d.prepare('SELECT until FROM mutes WHERE login = ?').bind(me).first();
    if (mute && mute.until > now) return json(403, {error: 'Your chat is paused until ' + new Date(mute.until).toISOString().slice(0, 10) + ' because of reports.'}, cors);
    const last = await d.prepare('SELECT created FROM messages WHERE sender = ? ORDER BY created DESC LIMIT 1').bind(me).first();
    if (last && now - last.created < MSG_GAP_MS) return json(429, {error: 'Slow down a little!'}, cors);
    const todayCount = await d.prepare('SELECT COUNT(*) AS n FROM messages WHERE sender = ? AND created > ?').bind(me, now - 86400000).first();
    if (todayCount.n >= MSG_DAILY) return json(429, {error: 'You\'ve sent a lot of messages today. Try again tomorrow.'}, cors);
    const {text, hidden} = filterMessage(body.text || '');
    if (!text) return json(400, {error: 'Type a message first.'}, cors);
    const [a, b] = pair(me, other);
    const res = await d.prepare('INSERT INTO messages (a, b, sender, body, created) VALUES (?, ?, ?, ?, ?)').bind(a, b, me, text, now).run();
    await notify(env, other, `msg:${me}`, `@${me} sent you a message`, `friends.html?chat=${me}`, true);
    const sent = await d.prepare('SELECT COUNT(*) AS n FROM messages WHERE sender = ?').bind(me).first();
    if (sent.n >= 100) await award(env, me, 'chatter');
    return json(200, {message: {id: res.meta.last_row_id, sender: me, body: text, created: now}, hidden}, cors);
};

const handleUnread = async (request, env, cors) => {
    const ctx = await needFriends(request, env, cors);
    if (ctx.error) return ctx.error;
    const {me, d} = ctx;
    await markSeen(d, me);
    const msgs = await d.prepare('SELECT COUNT(*) AS n FROM messages WHERE (a = ? OR b = ?) AND sender != ? AND unread = 1').bind(me, me, me).first();
    const reqs = await d.prepare('SELECT COUNT(*) AS n FROM friends WHERE (a = ? OR b = ?) AND status = \'pending\' AND asker != ?').bind(me, me, me).first();
    let notes = 0, groups = 0;
    const sd = await socialDb(env);
    if (sd) {
        notes = (await sd.prepare('SELECT COUNT(*) AS n FROM notes WHERE login = ? AND unread = 1').bind(me).first()).n;
        groups = (await sd.prepare('SELECT COUNT(*) AS n FROM group_messages gm JOIN group_members m ON m.gid = gm.gid WHERE m.login = ? AND gm.id > m.last_read AND gm.sender != ?').bind(me, me).first()).n;
    }
    return json(200, {messages: msgs.n + groups, requests: reqs.n, notes}, cors);
};

const handleChatReport = async (request, env, cors) => {
    const ctx = await needFriends(request, env, cors);
    if (ctx.error) return ctx.error;
    const {me, d} = ctx;
    let body = {};
    try {
        body = await request.json();
    } catch (e) {
        // empty
    }
    const msg = await d.prepare('SELECT id, a, b, sender, body FROM messages WHERE id = ?').bind(parseInt(body.id, 10) || 0).first();
    if (!msg || (msg.a !== me && msg.b !== me) || msg.sender === me) return json(404, {error: 'Message not found.'}, cors);
    const now = Date.now();
    await d.prepare('INSERT INTO reports (reporter, target, message_id, body, reason, created) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(me, msg.sender, msg.id, msg.body, String(body.reason || '').slice(0, 200), now).run();
    // three different people reporting someone in a week pauses their chat for 3 days until the owner looks
    const reporters = await d.prepare('SELECT COUNT(DISTINCT reporter) AS n FROM reports WHERE target = ? AND created > ?').bind(msg.sender, now - (7 * 86400000)).first();
    if (reporters.n >= 3) {
        await d.prepare('INSERT INTO mutes (login, until) VALUES (?, ?) ON CONFLICT(login) DO UPDATE SET until = excluded.until').bind(msg.sender, now + (3 * 86400000)).run();
    }
    return json(200, {ok: true}, cors);
};

// The owner (OWNER_PASS) can read reports and pause or unpause someone's chat.
const handleOwnerReports = async (request, env, cors) => {
    if (!isOwner(request, env)) return json(403, {error: 'Owner password needed.'}, cors);
    const d = await db(env);
    if (!d) return json(503, {error: 'No SH_DB database.'}, cors);
    let body = {};
    try {
        body = await request.json();
    } catch (e) {
        // empty
    }
    if (body.mute) {
        const days = Math.max(0, Math.min(365, parseInt(body.days, 10) || 0));
        if (days) await d.prepare('INSERT INTO mutes (login, until) VALUES (?, ?) ON CONFLICT(login) DO UPDATE SET until = excluded.until').bind(lc(body.mute), Date.now() + (days * 86400000)).run();
        else await d.prepare('DELETE FROM mutes WHERE login = ?').bind(lc(body.mute)).run();
    }
    if (body.dismiss) await d.prepare('DELETE FROM reports WHERE id = ?').bind(parseInt(body.dismiss, 10) || 0).run();
    const reports = (await d.prepare('SELECT * FROM reports ORDER BY id DESC LIMIT 100').all()).results || [];
    const mutes = (await d.prepare('SELECT * FROM mutes WHERE until > ?').bind(Date.now()).all()).results || [];
    return json(200, {reports, mutes}, cors);
};

// ---------------------------------------------------------------- Swiss search engine
// Swiss has its own index. A small robot (SwissBot) runs every few minutes from a Cron Trigger,
// reads a few pages from a list of trusted, family-friendly websites, and saves their words in
// the same D1 database (binding SH_DB) with SQLite full-text search. It follows robots.txt,
// reads one page per website at a time, and never leaves the allowed websites, so kids don't
// land on bad pages. People can suggest a website; the owner approves it before SwissBot visits.

const SWISS_AGENT = 'SwissBot/1.0 (+https://stick-hubs.github.io/swiss-bot.html)';
const SWISS_PAGES_PER_RUN = 3;       // pages read every time the Cron Trigger runs
const SWISS_HOST_MAX = 4000;         // pages kept per website
const SWISS_LINKS_PER_PAGE = 25;     // new links saved from one page
const SWISS_TEXT_MAX = 6000;         // characters of text kept per page
const SWISS_HTML_MAX = 600 * 1024;   // bigger pages are cut off
const SWISS_REVISIT_DAYS = 30;
const SWISS_SUGGEST_DAILY = 20;      // website suggestions per person per day

// Where SwissBot starts. It only reads pages on these websites (and ones the owner approves).
const SWISS_SEEDS = [
    'https://stick-hubs.github.io/',
    'https://www.nasa.gov/', 'https://science.nasa.gov/', 'https://spaceplace.nasa.gov/',
    'https://www.weather.gov/', 'https://www.noaa.gov/', 'https://www.usgs.gov/',
    'https://www.nhs.uk/', 'https://www.cdc.gov/', 'https://medlineplus.gov/', 'https://www.who.int/',
    'https://www.gutenberg.org/', 'https://www.loc.gov/', 'https://www.si.edu/', 'https://www.smithsonianmag.com/',
    'https://www.bbc.co.uk/bitesize', 'https://www.bbcgoodfood.com/', 'https://www.bbc.com/news',
    'https://kids.nationalgeographic.com/', 'https://www.nationalgeographic.com/',
    'https://developer.mozilla.org/en-US/', 'https://www.w3schools.com/', 'https://docs.python.org/3/',
    'https://www.python.org/', 'https://scratch.mit.edu/', 'https://www.khanacademy.org/',
    'https://www.usa.gov/', 'https://www.gov.uk/', 'https://www.ready.gov/',
    'https://www.metoffice.gov.uk/', 'https://www.nps.gov/', 'https://www.britannica.com/',
    'https://www.howstuffworks.com/', 'https://www.wikihow.com/', 'https://www.ducksters.com/',
    'https://www.dkfindout.com/', 'https://www.coolmath.com/', 'https://www.mathsisfun.com/',
    'https://www.indonesia.go.id/', 'https://www.bmkg.go.id/', 'https://kemkes.go.id/',
    'https://www.un.org/', 'https://www.unicef.org/', 'https://www.worldwildlife.org/',
    'https://www.timeanddate.com/', 'https://www.rspb.org.uk/', 'https://www.nhm.ac.uk/'
];
const SWISS_SKIP_EXT = /\.(pdf|jpe?g|png|gif|webp|svg|ico|mp[34]|m4a|wav|ogg|webm|mov|avi|zip|gz|rar|7z|exe|dmg|msi|apk|iso|docx?|xlsx?|pptx?|csv|json|xml|rss|atom|css|js|woff2?|ttf)$/i;

let swissReady = null;
const swissDb = env => {
    if (!env.SH_DB) return null;
    if (!swissReady) {
        swissReady = env.SH_DB.batch([
            'CREATE TABLE IF NOT EXISTS swiss_urls (url TEXT PRIMARY KEY, host TEXT NOT NULL, depth INTEGER NOT NULL, status INTEGER NOT NULL DEFAULT 0, tries INTEGER NOT NULL DEFAULT 0, added INTEGER NOT NULL, visited INTEGER)',
            'CREATE INDEX IF NOT EXISTS swiss_urls_next ON swiss_urls (status, depth, added)',
            'CREATE INDEX IF NOT EXISTS swiss_urls_host ON swiss_urls (host, status)',
            'CREATE INDEX IF NOT EXISTS swiss_urls_visited ON swiss_urls (status, visited)',
            'CREATE TABLE IF NOT EXISTS swiss_hosts (host TEXT PRIMARY KEY, allowed INTEGER NOT NULL DEFAULT 0, robots TEXT, robots_at INTEGER, pages INTEGER NOT NULL DEFAULT 0, last INTEGER NOT NULL DEFAULT 0)',
            'CREATE TABLE IF NOT EXISTS swiss_suggest (host TEXT PRIMARY KEY, url TEXT NOT NULL, created INTEGER NOT NULL)',
            'CREATE TABLE IF NOT EXISTS swiss_rate (k TEXT PRIMARY KEY, n INTEGER NOT NULL)',
            'CREATE VIRTUAL TABLE IF NOT EXISTS swiss_fts USING fts5(url UNINDEXED, title, description, body, host UNINDEXED, tokenize = "unicode61 remove_diacritics 2")',
            // pictures and videos found on pages (kind: image or video), for the Images and Videos tabs
            'CREATE VIRTUAL TABLE IF NOT EXISTS swiss_media USING fts5(kind UNINDEXED, src UNINDEXED, page UNINDEXED, thumb UNINDEXED, title, words, host UNINDEXED, added UNINDEXED, tokenize = "unicode61 remove_diacritics 2")',
            'CREATE TABLE IF NOT EXISTS swiss_media_done (url TEXT PRIMARY KEY)'
        ].map(sql => env.SH_DB.prepare(sql))).catch(e => {
            swissReady = null;
            throw e;
        });
    }
    return swissReady.then(() => env.SH_DB);
};

const swissNormalize = (href, base) => {
    let u;
    try { u = new URL(href, base); } catch (e) { return null; }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    if (u.username || u.password || u.port) return null;
    u.hash = '';
    u.hostname = u.hostname.toLowerCase();
    for (const k of [...u.searchParams.keys()]) {
        if (/^(utm_|fbclid|gclid|ref$|ref_|share|mc_)/i.test(k)) u.searchParams.delete(k);
    }
    if ([...u.searchParams.keys()].length > 2) return null; // endless search and filter pages
    if (SWISS_SKIP_EXT.test(u.pathname)) return null;
    u.pathname = u.pathname.replace(/\/index\.(html?|php)$/i, '/');
    if (/\/(login|signin|sign-in|logout|register|cart|checkout|account|search)(\/|$)/i.test(u.pathname)) return null;
    const s = u.toString();
    return s.length > 400 ? null : s;
};

// robots.txt: the rules for "*" (or SwissBot), as [allow, path] pairs; the longest match wins.
const swissParseRobots = text => {
    const groups = [];
    let current = null, lastWasAgent = false;
    for (const raw of String(text).split(/\r?\n/)) {
        const line = raw.replace(/#.*/, '').trim();
        const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line);
        if (!m) continue;
        const key = m[1].toLowerCase(), value = m[2].trim();
        if (key === 'user-agent') {
            if (!lastWasAgent) { current = {agents: [], rules: []}; groups.push(current); }
            current.agents.push(value.toLowerCase());
            lastWasAgent = true;
        } else {
            lastWasAgent = false;
            if (current && (key === 'allow' || key === 'disallow') && value) current.rules.push([key === 'allow', value]);
            if (current && key === 'disallow' && !value) current.rules.push([true, '/']);
        }
    }
    const mine = groups.filter(g => g.agents.some(a => a.startsWith('swissbot')));
    const pick = mine.length ? mine : groups.filter(g => g.agents.includes('*'));
    return pick.flatMap(g => g.rules);
};
const swissRobotsAllow = (rules, pathname) => {
    let best = null;
    for (const [allow, pattern] of rules) {
        const re = new RegExp('^' + pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$'));
        if (re.test(pathname) && (!best || pattern.length > best[1].length || (pattern.length === best[1].length && allow))) best = [allow, pattern];
    }
    return !best || best[0];
};

const swissSeedHosts = () => SWISS_SEEDS.map(s => new URL(s).hostname);

const swissHostAllowed = async (d, host) => {
    if (swissSeedHosts().includes(host)) return true;
    const row = await d.prepare('SELECT allowed FROM swiss_hosts WHERE host = ?').bind(host).first();
    return !!(row && row.allowed);
};

const swissQueue = async (d, urls, depth) => {
    const now = Date.now();
    const stmts = urls.map(u => d.prepare('INSERT OR IGNORE INTO swiss_urls (url, host, depth, added) VALUES (?, ?, ?, ?)').bind(u, new URL(u).hostname, depth, now));
    for (let i = 0; i < stmts.length; i += 50) await d.batch(stmts.slice(i, i + 50));
};

const swissRobots = async (d, host) => {
    const row = await d.prepare('SELECT robots, robots_at FROM swiss_hosts WHERE host = ?').bind(host).first();
    if (row && row.robots_at && Date.now() - row.robots_at < 7 * 864e5) return JSON.parse(row.robots || '[]');
    let rules = [];
    try {
        const r = await fetch(`https://${host}/robots.txt`, {headers: {'user-agent': SWISS_AGENT}, redirect: 'follow', cf: {cacheTtl: 86400}});
        if (r.ok) rules = swissParseRobots((await r.text()).slice(0, 200000));
        else if (r.status === 401 || r.status === 403) rules = [[false, '/']];
    } catch (e) { /* no robots.txt: everything allowed */ }
    await d.prepare('INSERT INTO swiss_hosts (host, robots, robots_at) VALUES (?, ?, ?) ON CONFLICT(host) DO UPDATE SET robots = excluded.robots, robots_at = excluded.robots_at')
        .bind(host, JSON.stringify(rules), Date.now()).run();
    return rules;
};

// Read one page with HTMLRewriter (fast and light): title, description, text and links.
const swissRead = async response => {
    const page = {title: '', description: '', text: '', links: [], images: [], videos: [], noindex: false, nofollow: false, lang: ''};
    let ogImage = '';
    let skip = 0, inTitle = false, textLen = 0;
    const addText = t => {
        if (skip || textLen > SWISS_TEXT_MAX) return;
        page.text += t; textLen += t.length;
    };
    const rewriter = new HTMLRewriter()
        .on('html', {element: e => { page.lang = (e.getAttribute('lang') || '').slice(0, 5); }})
        .on('title', {element: e => { inTitle = true; e.onEndTag(() => { inTitle = false; }); }, text: t => { if (inTitle && page.title.length < 200) page.title += t.text; }})
        .on('meta', {element: e => {
            const name = (e.getAttribute('name') || e.getAttribute('property') || '').toLowerCase();
            const content = e.getAttribute('content') || '';
            if ((name === 'description' || name === 'og:description') && !page.description) page.description = content.slice(0, 300);
            if (name === 'og:image' && !ogImage) ogImage = content;
            if (name === 'robots' || name === 'swissbot') {
                if (/noindex|none/i.test(content)) page.noindex = true;
                if (/nofollow|none/i.test(content)) page.nofollow = true;
            }
        }})
        .on('script, style, noscript, svg, nav, footer, header, form, template, iframe', {element: e => { skip++; e.onEndTag(() => { skip--; }); }})
        .on('h1, h2, h3, p, li, td, blockquote, figcaption, dd, dt', {text: t => { addText(t.text); if (t.lastInTextNode) addText(' '); }})
        .on('a[href]', {element: e => {
            const href = e.getAttribute('href');
            if (page.links.length < 300 && !/nofollow/i.test(e.getAttribute('rel') || '')) page.links.push(href);
            const yt = swissYouTube(href);
            if (yt && page.videos.length < 12) page.videos.push({id: yt, title: e.getAttribute('title') || e.getAttribute('aria-label') || ''});
        }})
        .on('img', {element: e => {
            if (page.images.length >= 16) return;
            const src = e.getAttribute('src') || e.getAttribute('data-src') || '';
            const alt = (e.getAttribute('alt') || e.getAttribute('title') || '').trim();
            const w = parseInt(e.getAttribute('width') || '0', 10), h = parseInt(e.getAttribute('height') || '0', 10);
            if (!src || /^data:/i.test(src) || alt.length < 4 || (w && w < 120) || (h && h < 90)) return;
            if (/(logo|icon|sprite|avatar|badge|button|spacer|pixel|blank|tracking|banner-ad|\.svg)/i.test(src)) return;
            page.images.push({src, alt: alt.slice(0, 160)});
        }})
        .on('iframe[src]', {element: e => {
            const yt = swissYouTube(e.getAttribute('src'));
            if (yt && page.videos.length < 12) page.videos.push({id: yt, title: e.getAttribute('title') || ''});
        }})
        .on('video', {element: e => {
            const src = e.getAttribute('src') || '';
            if (src && page.videos.length < 12) page.videos.push({src, poster: e.getAttribute('poster') || '', title: e.getAttribute('title') || e.getAttribute('aria-label') || ''});
        }});
    // Cut off very big pages.
    const reader = response.body.getReader();
    let size = 0;
    const limited = new ReadableStream({
        async pull (controller) {
            const {done, value} = await reader.read();
            if (done || size > SWISS_HTML_MAX) { controller.close(); reader.cancel().catch(() => {}); return; }
            size += value.byteLength;
            controller.enqueue(value);
        }
    });
    await rewriter.transform(new Response(limited, {headers: {'content-type': 'text/html'}})).arrayBuffer();
    const tidy = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, '\'').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
    page.title = tidy(page.title);
    page.description = tidy(page.description);
    page.text = tidy(page.text).slice(0, SWISS_TEXT_MAX);
    if (ogImage) page.images.unshift({src: ogImage, alt: page.title, og: true});
    page.images.forEach(i => { i.alt = tidy(i.alt); });
    page.videos.forEach(v => { v.title = tidy(v.title); });
    return page;
};

// YouTube video id from a watch / youtu.be / embed / shorts link
const swissYouTube = href => {
    const m = /^(?:https?:)?\/\/(?:www\.|m\.)?(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/.exec(String(href || ''));
    return m ? m[1] : null;
};
// a picture or video address made whole (pictures have file endings that page links skip)
const swissAbs = (href, base) => {
    try {
        const u = new URL(href, base);
        if (u.protocol === 'http:') u.protocol = 'https:';
        if (u.protocol !== 'https:' || u.username || u.password) return null;
        const s = u.toString();
        return s.length > 600 ? null : s;
    } catch (e) { return null; }
};
// save the pictures and videos of one page (replaces what was saved before)
const swissSaveMedia = (d, url, host, page, keep) => {
    const stmts = [d.prepare('DELETE FROM swiss_media WHERE page = ?').bind(url), d.prepare('INSERT OR IGNORE INTO swiss_media_done (url) VALUES (?)').bind(url)];
    if (!keep) return stmts;
    const now = Date.now(), seen = new Set();
    const words = `${page.title} ${page.description}`.slice(0, 400);
    for (const img of page.images) {
        const src = swissAbs(img.src, url);
        if (!src || seen.has(src) || !/^https:/i.test(src)) continue;
        BAD_WORDS.lastIndex = 0;
        if (BAD_WORDS.test(img.alt)) continue;
        seen.add(src);
        stmts.push(d.prepare('INSERT INTO swiss_media (kind, src, page, thumb, title, words, host, added) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
            .bind('image', src, url, src, img.alt || page.title, words, host, now));
        if (seen.size >= 12) break;
    }
    for (const v of page.videos) {
        const src = v.id ? `https://www.youtube.com/watch?v=${v.id}` : (swissAbs(v.src, url) || '');
        if (!src || seen.has(src) || !/^https:/i.test(src)) continue;
        seen.add(src);
        const thumb = v.id ? `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg` : (v.poster ? swissAbs(v.poster, url) || '' : '');
        stmts.push(d.prepare('INSERT INTO swiss_media (kind, src, page, thumb, title, words, host, added) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
            .bind('video', src, url, thumb, v.title || page.title, words, host, now));
    }
    return stmts;
};

const swissCrawlOne = async (d, row) => {
    const {url, host, depth} = row;
    await d.prepare('UPDATE swiss_urls SET status = 2, tries = tries + 1, visited = ? WHERE url = ?').bind(Date.now(), url).run();
    const rules = await swissRobots(d, host);
    const u = new URL(url);
    if (!swissRobotsAllow(rules, u.pathname + u.search)) {
        await d.prepare('UPDATE swiss_urls SET status = 3 WHERE url = ?').bind(url).run();
        return 'robots';
    }
    let response;
    try {
        response = await fetch(url, {headers: {'user-agent': SWISS_AGENT, 'accept': 'text/html', 'accept-language': 'en, id;q=0.8'}, redirect: 'follow'});
    } catch (e) { return 'error'; }
    const finalUrl = swissNormalize(response.url || url, url);
    const type = response.headers.get('content-type') || '';
    if (!response.ok || !/text\/html|application\/xhtml/i.test(type) || /noindex/i.test(response.headers.get('x-robots-tag') || '')) {
        await d.prepare('UPDATE swiss_urls SET status = 3 WHERE url = ?').bind(url).run();
        return 'skip';
    }
    if (finalUrl && finalUrl !== url && new URL(finalUrl).hostname !== host && !(await swissHostAllowed(d, new URL(finalUrl).hostname))) {
        await d.prepare('UPDATE swiss_urls SET status = 3 WHERE url = ?').bind(url).run();
        return 'left';
    }
    const page = await swissRead(response);
    const all = `${page.title} ${page.description} ${page.text}`;
    BAD_WORDS.lastIndex = 0;
    const badHits = (all.match(BAD_WORDS) || []).length;
    const keep = !page.noindex && page.text.length > 80 && badHits < 2;
    const stmts = [d.prepare('DELETE FROM swiss_fts WHERE url = ?').bind(url)];
    if (keep) {
        stmts.push(d.prepare('INSERT INTO swiss_fts (url, title, description, body, host) VALUES (?, ?, ?, ?, ?)')
            .bind(url, page.title || u.hostname, page.description, page.text, host));
        stmts.push(d.prepare('UPDATE swiss_hosts SET pages = pages + 1, last = ? WHERE host = ?').bind(Date.now(), host));
    }
    stmts.push(d.prepare('UPDATE swiss_urls SET status = 1 WHERE url = ?').bind(url));
    stmts.push(...swissSaveMedia(d, url, host, page, keep));
    await d.batch(stmts);
    if (!page.nofollow && depth < 6 && badHits < 2) {
        const seen = new Set(), next = [];
        for (const href of page.links) {
            const n = swissNormalize(href, finalUrl || url);
            if (!n || seen.has(n)) continue;
            seen.add(n);
            const h = new URL(n).hostname;
            if (h === host || swissSeedHosts().includes(h)) next.push(n);
            if (next.length >= SWISS_LINKS_PER_PAGE) break;
        }
        if (next.length) await swissQueue(d, next, depth + 1);
    }
    return keep ? 'saved' : 'empty';
};

const swissCrawl = async env => {
    const d = await swissDb(env);
    if (!d) return {error: 'No SH_DB database.'};
    // (reading one row instead of counting them all keeps the free database limit safe)
    const any = await d.prepare('SELECT 1 AS n FROM swiss_urls LIMIT 1').first();
    if (!any) await swissQueue(d, SWISS_SEEDS.map(s => swissNormalize(s, s)).filter(Boolean), 0);
    // Pages that failed a lot are dropped; ones that look stuck go back in the queue.
    await d.prepare('UPDATE swiss_urls SET status = 0 WHERE status = 2 AND tries < 3 AND visited < ?').bind(Date.now() - 3600e3).run();
    // Pages read before Swiss saved pictures and videos are read again, one each run.
    await d.prepare(`UPDATE swiss_urls SET status = 0, tries = 0 WHERE rowid IN (SELECT u.rowid FROM swiss_urls u LEFT JOIN swiss_media_done m ON m.url = u.url
        WHERE u.status = 1 AND m.url IS NULL LIMIT 1)`).run();
    // Revisit old pages now and then so the index stays fresh.
    await d.prepare('UPDATE swiss_urls SET status = 0, tries = 0 WHERE rowid IN (SELECT rowid FROM swiss_urls WHERE status = 1 AND visited < ? LIMIT 2)').bind(Date.now() - SWISS_REVISIT_DAYS * 864e5).run();
    const candidates = (await d.prepare(`SELECT u.url, u.host, u.depth FROM swiss_urls u LEFT JOIN swiss_hosts h ON h.host = u.host
        WHERE u.rowid IN (SELECT rowid FROM swiss_urls WHERE status = 0 ORDER BY depth, added LIMIT 300) AND IFNULL(h.pages, 0) < ? ORDER BY u.depth, u.added LIMIT 60`).bind(SWISS_HOST_MAX).all()).results || [];
    // One page per website each run, and websites read most recently go last.
    const lastByHost = {};
    const candHosts = [...new Set(candidates.map(c => c.host))].slice(0, 60);
    if (candHosts.length) {
        for (const r of (await d.prepare(`SELECT host, last FROM swiss_hosts WHERE host IN (${candHosts.map(() => '?').join(',')})`).bind(...candHosts).all()).results || []) lastByHost[r.host] = r.last;
    }
    const picked = [], hosts = new Set();
    candidates.sort((a, b) => (lastByHost[a.host] || 0) - (lastByHost[b.host] || 0) || a.depth - b.depth);
    for (const c of candidates) {
        if (hosts.has(c.host)) continue;
        if (!(await swissHostAllowed(d, c.host))) {
            await d.prepare('UPDATE swiss_urls SET status = 3 WHERE url = ?').bind(c.url).run();
            continue;
        }
        hosts.add(c.host);
        picked.push(c);
        if (picked.length >= SWISS_PAGES_PER_RUN) break;
    }
    const results = [];
    for (const row of picked) {
        await d.prepare('INSERT OR IGNORE INTO swiss_hosts (host) VALUES (?)').bind(row.host).run();
        await d.prepare('UPDATE swiss_hosts SET last = ? WHERE host = ?').bind(Date.now(), row.host).run();
        try { results.push([row.url, await swissCrawlOne(d, row)]); } catch (e) { results.push([row.url, 'error: ' + e.message]); }
    }
    return {results};
};

// Search words become an FTS5 query: every word must match (word* also finds longer words).
const swissMatch = (q, any) => {
    let words = (String(q).toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).slice(0, 8);
    const meaningful = words.filter(w => !/^(the|a|an|of|in|on|at|for|to|and|or|is|are|what|how|who|where|why|me|my|i|yang|di|dan|ke|dari)$/.test(w));
    if (meaningful.length) words = meaningful;
    if (!words.length) return null;
    return words.map(w => `"${w}"${w.length > 2 ? '*' : ''}`).join(any ? ' OR ' : ' ');
};

// Topics for "More" on the Swiss website: only results from these websites
const SWISS_TOPICS = {
    news: ['bbc.com', 'bbc.co.uk', 'nationalgeographic.com', 'smithsonianmag.com', 'un.org', 'unicef.org', 'noaa.gov', 'nasa.gov', 'who.int'],
    books: ['gutenberg.org', 'loc.gov', 'britannica.com', 'si.edu'],
    science: ['nasa.gov', 'noaa.gov', 'usgs.gov', 'weather.gov', 'metoffice.gov.uk', 'bmkg.go.id', 'nhm.ac.uk', 'si.edu', 'worldwildlife.org', 'rspb.org.uk', 'nps.gov'],
    learning: ['khanacademy.org', 'bbc.co.uk', 'ducksters.com', 'dkfindout.com', 'mathsisfun.com', 'coolmath.com', 'w3schools.com', 'developer.mozilla.org',
        'python.org', 'scratch.mit.edu', 'kids.nationalgeographic.com', 'wikihow.com', 'howstuffworks.com', 'britannica.com', 'timeanddate.com'],
    health: ['nhs.uk', 'cdc.gov', 'medlineplus.gov', 'who.int', 'kemkes.go.id'],
    stickhubs: ['stick-hubs.github.io']
};
const SWISS_TIMES = {d: 864e5, w: 7 * 864e5, m: 31 * 864e5, y: 366 * 864e5};
// "AND host IN (...)" for a topic: the website itself and its subdomains
const swissTopicSql = topic => {
    const hosts = SWISS_TOPICS[topic];
    if (!hosts) return {sql: '', args: []};
    return {sql: ' AND (' + hosts.map(() => 'host = ? OR host LIKE ?').join(' OR ') + ')', args: hosts.flatMap(h => [h, '%.' + h])};
};
// exact words: the whole search as one phrase
const swissPhrase = q => {
    const words = (String(q).toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).slice(0, 10);
    return words.length ? '"' + words.join(' ') + '"' : null;
};

const handleSwissSearch = async (env, cors, url) => {
    const d = await swissDb(env);
    if (!d) return json(503, {error: 'Swiss isn\'t switched on yet.'}, cors);
    const q = (url.searchParams.get('q') || '').slice(0, 200);
    const page = Math.max(0, Math.min(9, parseInt(url.searchParams.get('page') || '0', 10) || 0));
    const topic = swissTopicSql(url.searchParams.get('in') || '');
    const since = SWISS_TIMES[url.searchParams.get('t')] ? Date.now() - SWISS_TIMES[url.searchParams.get('t')] : 0;
    const exact = url.searchParams.get('v') === '1';
    const run = async any => {
        const match = exact ? swissPhrase(q) : swissMatch(q, any);
        if (!match) return [];
        const time = since ? ' AND url IN (SELECT url FROM swiss_urls WHERE visited >= ?)' : '';
        return (await d.prepare(`SELECT url, title, description,
                snippet(swiss_fts, 3, char(1), char(2), '…', 28) AS snip, host
            FROM swiss_fts WHERE swiss_fts MATCH ?${topic.sql}${time} ORDER BY bm25(swiss_fts, 0, 10, 4, 1) LIMIT 11 OFFSET ?`)
            .bind(match, ...topic.args, ...(since ? [since] : []), page * 10).all()).results || [];
    };
    let results = [], loose = false;
    try {
        results = await run(false);
        if (!results.length && !page && !exact) { results = await run(true); loose = true; }
    } catch (e) {
        return json(400, {error: 'Swiss couldn\'t understand that search.'}, cors);
    }
    return json(200, {results: results.slice(0, 10), more: results.length > 10, loose}, {...cors, 'cache-control': 'public, max-age=300'});
};

const handleSwissMedia = async (env, cors, url) => {
    const d = await swissDb(env);
    if (!d) return json(503, {error: 'Swiss isn\'t switched on yet.'}, cors);
    const q = (url.searchParams.get('q') || '').slice(0, 200);
    const kind = url.searchParams.get('kind') === 'video' ? 'video' : 'image';
    const page = Math.max(0, Math.min(9, parseInt(url.searchParams.get('page') || '0', 10) || 0));
    const topic = swissTopicSql(url.searchParams.get('in') || '');
    const since = SWISS_TIMES[url.searchParams.get('t')] ? Date.now() - SWISS_TIMES[url.searchParams.get('t')] : 0;
    const per = kind === 'image' ? 40 : 20;
    const run = async any => {
        const match = url.searchParams.get('v') === '1' ? swissPhrase(q) : swissMatch(q, any);
        if (!match) return [];
        return (await d.prepare(`SELECT src, page, thumb, title, host FROM swiss_media
            WHERE swiss_media MATCH ? AND kind = ?${topic.sql}${since ? ' AND added >= ?' : ''} ORDER BY bm25(swiss_media, 0, 0, 0, 0, 10, 2, 0, 0) LIMIT ? OFFSET ?`)
            .bind(match, kind, ...topic.args, ...(since ? [since] : []), per + 1, page * per).all()).results || [];
    };
    let results = [];
    try {
        results = await run(false);
        if (!results.length && !page) results = await run(true);
    } catch (e) {
        return json(400, {error: 'Swiss couldn\'t understand that search.'}, cors);
    }
    return json(200, {results: results.slice(0, per), more: results.length > per}, {...cors, 'cache-control': 'public, max-age=300'});
};

// The words a Workers AI model wrote, whichever answer shape it uses ({response} or chat completions)
const aiText = r => {
    if (!r) return '';
    if (typeof r === 'string') return r;
    if (typeof r.response === 'string') return r.response;
    if (r.result && typeof r.result.response === 'string') return r.result.response;
    const c = r.choices && r.choices[0] && r.choices[0].message;
    return c && typeof c.content === 'string' ? c.content : '';
};

// ---------------------------------------------------------------- Svizra: the Helvetic Software web engine
// Svizra draws web pages itself, but a page can only read other websites through a server. This reads one page
// (or stylesheet) for Svizra, and only from websites Swiss trusts: SwissBot's websites, ones the owner approved, and Wikipedia.
const SVIZRA_MAX = 2 * 1024 * 1024;      // bigger pages are cut off
const SVIZRA_DAILY_IP = 1500;            // pages and stylesheets per day from one place
const SVIZRA_AGENT = 'Mozilla/5.0 (compatible; Svizra/1.0; Helvetic Software; +https://stick-hubs.github.io/svizra/)';
// Wikipedia articles and searches Svizra won't open (by their title), to keep it right for children
const SVIZRA_WIKI_BAD = /\b(porn\w*|sex\w*|nude\w*|nudi\w*|naked|nsfw|hentai|xxx|onlyfans|erotic\w*|fetish\w*|prostitut\w*|brothel\w*|strip(per|tease|club)\w*|masturbat\w*|orgasm\w*|genital\w*|penis\w*|vagina\w*|testic\w*|breast.?feed\w*|rape\w*|incest\w*|p(a)?edophil\w*|bdsm|bondage|camgirl\w*|escort.?service\w*|suicide\w*|self.?harm\w*|gore|beheading\w*|f+u+c+k\w*|sh[i1]t\w*|b[i1]tch\w*|cunt\w*|n[i1]gg\w*|slut\w*|wh[o0]re\w*|kontol\w*|memek\w*|ngentot\w*|bokep\w*)\b/i;
const svizraHostOk = async (d, host) => {
    host = String(host || '').toLowerCase();
    if (/(^|\.)wikipedia\.org$/.test(host) || host === 'upload.wikimedia.org' || host === 'commons.wikimedia.org') return true;
    if (await swissHostAllowed(d, host)) return true;
    return swissHostAllowed(d, host.startsWith('www.') ? host.slice(4) : 'www.' + host);
};
const svizraBump = async (d, key, limit) => {
    const row = await d.prepare('SELECT n FROM swiss_rate WHERE k = ?').bind(key).first();
    if (row && row.n >= limit) return false;
    await d.prepare('INSERT INTO swiss_rate (k, n) VALUES (?, 1) ON CONFLICT(k) DO UPDATE SET n = n + 1').bind(key).run();
    if (Math.random() < 0.01) await d.prepare('DELETE FROM swiss_rate WHERE k LIKE ? AND k NOT LIKE ?').bind('svz:%', `svz:${today()}:%`).run();
    return true;
};
const handleSvizraGet = async (request, env, cors, url) => {
    const d = await swissDb(env);
    if (!d) return json(503, {error: 'Svizra isn\'t switched on yet.'}, cors);
    let target;
    try { target = new URL(url.searchParams.get('url') || ''); } catch (e) { return json(200, {error: 'That isn\'t a web address.'}, cors); }
    if (!/^https?:$/.test(target.protocol) || target.username || target.password || target.port) return json(200, {error: 'Svizra can only open http and https pages.'}, cors);
    if (!(await svizraBump(d, `svz:${today()}:${clientIp(request)}`, SVIZRA_DAILY_IP))) return json(200, {error: 'Svizra has opened a lot of pages for you today. Try again tomorrow.'}, cors);
    for (let hop = 0; hop < 6; hop++) {
        target.hash = '';
        const blocked = {blocked: true, url: target.toString(), host: target.hostname};
        if (!(await svizraHostOk(d, target.hostname))) return json(200, blocked, cors);
        if (/(^|\.)wiki[pm]edia\.org$/.test(target.hostname)) {
            let words = target.pathname + ' ' + target.search;
            try { words = decodeURIComponent(words); } catch (e) { /* keep it as it is */ }
            if (SVIZRA_WIKI_BAD.test(words.replace(/[_+/=&?:%-]/g, ' '))) return json(200, {...blocked, unsafe: true}, cors);
        }
        let r;
        try {
            r = await fetch(target.toString(), {redirect: 'manual', headers: {'user-agent': SVIZRA_AGENT, accept: 'text/html,application/xhtml+xml,text/css;q=0.9,*/*;q=0.5', 'accept-language': 'en,id;q=0.8'}, cf: {cacheTtl: 300, cacheEverything: true}});
        } catch (e) {
            return json(200, {error: `Svizra couldn't reach ${target.hostname}.`, url: target.toString()}, cors);
        }
        const loc = r.headers.get('location');
        if (r.status >= 300 && r.status < 400 && loc) {
            try { target = new URL(loc, target); } catch (e) { break; }
            continue;
        }
        const type = (r.headers.get('content-type') || '').toLowerCase();
        // web pages, style sheets, and the scripts and data that pages' JavaScript reads
        const kind = type.includes('text/css') ? 'css' : type.includes('json') ? 'json' : (type.includes('javascript') || type.includes('ecmascript')) ? 'js' : type.includes('text/plain') ? 'text' : (type.includes('html') || type.includes('xml') || !type) ? 'html' : '';
        if (!kind) return json(200, {error: 'Svizra can only show web pages, not this kind of file.', url: target.toString(), type}, cors);
        let bytes = new Uint8Array(await r.arrayBuffer());
        if (bytes.length > SVIZRA_MAX) bytes = bytes.slice(0, SVIZRA_MAX);
        const cs = (/charset=([\w-]+)/.exec(type) || [])[1] || 'utf-8';
        let text;
        try { text = new TextDecoder(cs).decode(bytes); } catch (e) { text = new TextDecoder().decode(bytes); }
        return json(200, {url: target.toString(), status: r.status, kind, type: type.split(';')[0].trim(), text}, cors);
    }
    return json(200, {error: 'This page keeps sending Svizra somewhere else.'}, cors);
};

// ---------------------------------------------------------------- Hanover: the AI answer box on Swiss
// Signed-in people who search Swiss with a real question get a short answer written by a free Workers AI
// model from the best Swiss pages and Wikipedia, with numbered links to them. Answers are kept for 3 days so
// the same question never uses the AI twice. When the free daily allowance runs out, Hanover rests until tomorrow.
const HAN_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';   // Llama 3.1 8B was retired by Cloudflare on 2026-05-30
const HAN_DAILY_TOTAL = 150;   // new answers per day for everyone together (about 20 of the free daily AI 'neurons' each)
const HAN_DAILY_USER = 25;     // new answers per account per day
const HAN_QUESTION = /(\?\s*$)|^(what|who|whom|whose|why|how|when|where|which|is|are|was|were|can|could|does|do|did|should|will|would|explain|define|tell me|apa|apakah|siapa|kenapa|mengapa|bagaimana|kapan|di ?mana|berapa|jelaskan)\b/i;
const HAN_BAD = /\b(suicide|self.?harm|kill (my|your|him|her)self|drugs?|weed|cocaine|meth|gun|bomb|weapon|casino|gambl\w*|hack(ing)? (into|someone)|nsfw|hentai|xxx|gore|bunuh diri|narkoba)\b/i;
const hanClean = s => String(s || '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim();
const hanIsQuestion = q => {
    const words = (q.match(/[\p{L}\p{N}]+/gu) || []).length;
    return words >= 3 && q.length >= 10 && HAN_QUESTION.test(q.trim());
};
const hanUnsafe = t => {
    BAD_WORDS.lastIndex = 0;
    const b = BAD_WORDS.test(t);
    BAD_WORDS.lastIndex = 0;
    return b || HAN_BAD.test(t);
};
// Pages and answers are checked a little more kindly than questions: science pages say things like
// "sexual reproduction" or talk about weapons in history, which shouldn't throw the whole page away.
const HAN_STRONG = /\b(porn\w*|nude\w*|naked|nsfw|hentai|xxx|onlyfans|f+u+c+k\w*|sh[i1]t\w*|b[i1]tch\w*|cunt\w*|n[i1]gg\w*|slut\w*|wh[o0]re\w*|kontol\w*|memek\w*|ngentot\w*)\b/i;
const hanUnsafeText = t => HAN_STRONG.test(String(t || ''));
// why Hanover last gave up (the owner can look in KV: han:last)
const hanWhy = async (env, why, detail) => {
    try { await env.DUO_KV.put('han:last', JSON.stringify({why, detail: String(detail || '').slice(0, 300), at: Date.now()}), {expirationTtl: 3 * 86400}); } catch (e) { /* ignore */ }
};

const hanWikipedia = async (q, lang) => {
    try {
        const base = `https://${lang}.wikipedia.org`;
        const s = await fetch(`${base}/w/api.php?action=query&list=search&format=json&srlimit=1&srsearch=${encodeURIComponent(q)}`,
            {headers: {'user-agent': SWISS_AGENT}, cf: {cacheTtl: 86400}}).then(r => r.json());
        const hit = s.query && s.query.search && s.query.search[0];
        if (!hit) return null;
        const page = await fetch(`${base}/api/rest_v1/page/summary/${encodeURIComponent(hit.title.replace(/ /g, '_'))}`,
            {headers: {'user-agent': SWISS_AGENT}, cf: {cacheTtl: 86400}}).then(r => r.json());
        if (!page.extract || page.type === 'disambiguation') return null;
        return {url: `${base}/wiki/${encodeURIComponent(hit.title.replace(/ /g, '_'))}`, title: `${page.title} - Wikipedia`, host: `${lang}.wikipedia.org`, text: page.extract.slice(0, 1200)};
    } catch (e) {
        return {error: String(e && e.message)};
    }
};

const hanSwissPages = async (env, q) => {
    const d = await swissDb(env);
    if (!d) return [];
    const run = async any => {
        const match = swissMatch(q, any);
        if (!match) return [];
        return (await d.prepare(`SELECT url, title, description, snippet(swiss_fts, 3, '', '', '…', 48) AS snip, host
            FROM swiss_fts WHERE swiss_fts MATCH ? ORDER BY bm25(swiss_fts, 0, 10, 4, 1) LIMIT 4`).bind(match).all()).results || [];
    };
    try {
        let rows = await run(false);
        if (rows.length < 2) rows = rows.concat((await run(true)).filter(r => !rows.some(x => x.url === r.url))).slice(0, 4);
        return rows.map(r => ({url: r.url, title: hanClean(r.title) || r.host, host: r.host, text: hanClean(`${r.description || ''} ${r.snip || ''}`).slice(0, 700)}))
            .filter(r => r.text.length > 40 && !hanUnsafeText(`${r.title} ${r.text}`));
    } catch (e) {
        await hanWhy(env, 'swissError', e && e.message);
        return [];
    }
};

const handleHanoverAsk = async (request, env, cors) => {
    const a = await needAccount(request, env, cors);
    if (a.error) return a.error;
    let body;
    try { body = await request.json(); } catch (e) { return json(400, {error: 'Bad request'}, cors); }
    const q = hanClean(body.q).slice(0, 200);
    const lang = body.lang === 'id' ? 'id' : 'en';
    if (!hanIsQuestion(q)) return json(200, {none: true, why: 'notQuestion'}, cors);
    if (hanUnsafe(q)) return json(200, {none: true, why: 'unsafe'}, cors);
    const key = `han:${lang}:${await sha256(q.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim())}`;
    const kept = await env.DUO_KV.get(key);
    if (kept) return json(200, {...JSON.parse(kept), kept: true}, cors);
    if (!env.AI) return json(200, {none: true, why: 'off'}, cors);
    if (await env.DUO_KV.get(`han:rest:${today()}`)) return json(200, {none: true, why: 'rest'}, cors);
    if (!(await bump(a.d, `han:${today()}:all`, HAN_DAILY_TOTAL))) return json(200, {none: true, why: 'rest'}, cors);
    if (!(await bump(a.d, `han:${today()}:${a.me}`, HAN_DAILY_USER))) return json(200, {none: true, why: 'mine'}, cors);
    await a.d.prepare('DELETE FROM ws_rate WHERE k LIKE ? AND k NOT LIKE ?').bind('han:%', `han:${today()}:%`).run();

    const [pages, wikiGot] = await Promise.all([hanSwissPages(env, q), hanWikipedia(q, lang)]);
    if (wikiGot && wikiGot.error) await hanWhy(env, 'wikiError', wikiGot.error);
    const wiki = wikiGot && !wikiGot.error ? wikiGot : null;
    const sources = (wiki && !hanUnsafeText(`${wiki.title} ${wiki.text}`) ? [wiki] : []).concat(pages).slice(0, 5);
    if (!sources.length) {
        await hanWhy(env, 'noPages', `wiki: ${wiki ? 'yes' : 'no'}, swiss pages: ${pages.length}, q: ${q}`);
        return json(200, {none: true, why: 'noPages'}, cors);
    }
    const system = 'You are Hanover, the answer helper on Swiss, a safe search engine for children and teenagers made by Stick Hubs. ' +
        'Answer the question using ONLY the numbered sources. Write 2 to 4 short, clear sentences in simple words, in the same language as the question. ' +
        'After each fact put the number of the source it came from, like [1] or [2]. No lists, no headings, no links, no emoji. ' +
        'If the sources do not answer the question, or the question is not suitable for children, or it asks for personal, medical or dangerous advice, ' +
        'reply with exactly NO_ANSWER and nothing else.';
    const user = `Question: ${q}\n\nSources:\n` + sources.map((s, i) => `[${i + 1}] ${s.title}\n${s.text}`).join('\n\n');
    let raw = '';
    try {
        const r = await env.AI.run(HAN_MODEL, {messages: [{role: 'system', content: system}, {role: 'user', content: user}], max_tokens: 320, temperature: 0.2});
        raw = aiText(r);
    } catch (e) {
        // the free allowance is used up (or the AI is very busy): rest until tomorrow
        if (/4006|neuron|allocation|quota|limit/i.test(String(e && e.message))) await env.DUO_KV.put(`han:rest:${today()}`, '1', {expirationTtl: 86400});
        await hanWhy(env, 'aiError', e && e.message);
        return json(200, {none: true, why: 'busy'}, cors);
    }
    let answer = hanClean(String(raw)).replace(/\*\*?|__|#+\s|`/g, '').replace(/https?:\/\/\S+/g, '')
        .replace(/,?\s*\[(\d)\]\s*([.,])?/g, (m, n, p) => ` [${n}]${p || ''}`).replace(/\s+([.,])/g, '$1').trim();
    if (!answer || /NO_ANSWER/.test(answer) || answer.length < 20 || hanUnsafeText(answer)) {
        await hanWhy(env, 'noAnswer', answer.slice(0, 200));
        const out = {none: true, why: 'noAnswer'};
        await env.DUO_KV.put(key, JSON.stringify(out), {expirationTtl: 86400});
        return json(200, out, cors);
    }
    answer = answer.slice(0, 900);
    const used = sources.map((s, i) => ({n: i + 1, url: s.url, title: s.title.slice(0, 120), host: s.host}));
    const out = {answer, sources: used};
    await env.DUO_KV.put(key, JSON.stringify(out), {expirationTtl: 3 * 86400});
    return json(200, out, cors);
};

const handleSwissStats = async (env, cors) => {
    const d = await swissDb(env);
    if (!d) return json(503, {error: 'Swiss isn\'t switched on yet.'}, cors);
    // counting whole tables is expensive on the free database, so the numbers are saved for 30 minutes
    let stats = null;
    try { stats = JSON.parse(await env.DUO_KV.get('swiss:stats') || 'null'); } catch (e) { stats = null; }
    if (!stats || Date.now() - stats.at > 1800e3) {
        const pages = await d.prepare('SELECT COUNT(*) AS n FROM swiss_fts').first();
        const sites = await d.prepare('SELECT COUNT(*) AS n FROM swiss_hosts WHERE pages > 0').first();
        const waiting = await d.prepare('SELECT COUNT(*) AS n FROM swiss_urls WHERE status = 0').first();
        stats = {pages: pages.n, sites: sites.n, waiting: waiting.n, at: Date.now()};
        await env.DUO_KV.put('swiss:stats', JSON.stringify(stats));
    }
    return json(200, {pages: stats.pages, sites: stats.sites, waiting: stats.waiting}, {...cors, 'cache-control': 'public, max-age=600'});
};

const handleSwissSuggest = async (request, env, cors) => {
    const d = await swissDb(env);
    if (!d) return json(503, {error: 'Swiss isn\'t switched on yet.'}, cors);
    let body;
    try { body = await request.json(); } catch (e) { return json(400, {error: 'Bad request'}, cors); }
    let raw = String(body.url || '').trim();
    if (raw && !/^https?:\/\//i.test(raw)) raw = 'https://' + raw;
    const n = swissNormalize(raw, raw);
    if (!n) return json(400, {error: 'That doesn\'t look like a website address.'}, cors);
    const host = new URL(n).hostname;
    if (!/\./.test(host) || /^(\d+\.){3}\d+$/.test(host)) return json(400, {error: 'That doesn\'t look like a website address.'}, cors);
    if (await swissHostAllowed(d, host)) {
        await swissQueue(d, [n], 0);
        return json(200, {ok: true, message: 'Swiss already reads that website. It will visit that page soon.'}, cors);
    }
    const key = `sug:${today()}:${clientIp(request)}`;
    const used = await d.prepare('SELECT n FROM swiss_rate WHERE k = ?').bind(key).first();
    if (used && used.n >= SWISS_SUGGEST_DAILY) return json(429, {error: 'That\'s enough suggestions for today. Thank you!'}, cors);
    await d.batch([
        d.prepare('INSERT INTO swiss_rate (k, n) VALUES (?, 1) ON CONFLICT(k) DO UPDATE SET n = n + 1').bind(key),
        d.prepare('DELETE FROM swiss_rate WHERE k NOT LIKE ?').bind(`sug:${today()}:%`),
        d.prepare('INSERT OR IGNORE INTO swiss_suggest (host, url, created) VALUES (?, ?, ?)').bind(host, n, Date.now())
    ]);
    return json(200, {ok: true, message: 'Thanks! The owner will check the website, then Swiss will start reading it.'}, cors);
};

// The owner sees suggested websites and approves or removes them.
const handleSwissOwner = async (request, env, cors) => {
    if (!isOwner(request, env)) return json(403, {error: 'Owner only.'}, cors);
    const d = await swissDb(env);
    if (!d) return json(503, {error: 'No SH_DB database.'}, cors);
    let body = {};
    try { body = await request.json(); } catch (e) { /* list */ }
    const host = String(body.host || '').toLowerCase();
    if (body.action === 'approve' && host) {
        const row = await d.prepare('SELECT url FROM swiss_suggest WHERE host = ?').bind(host).first();
        await d.batch([
            d.prepare('INSERT INTO swiss_hosts (host, allowed) VALUES (?, 1) ON CONFLICT(host) DO UPDATE SET allowed = 1').bind(host),
            d.prepare('DELETE FROM swiss_suggest WHERE host = ?').bind(host)
        ]);
        await swissQueue(d, [row ? row.url : `https://${host}/`], 0);
    } else if (body.action === 'reject' && host) {
        await d.prepare('DELETE FROM swiss_suggest WHERE host = ?').bind(host).run();
    } else if (body.action === 'block' && host) {
        // Take a website out of Swiss completely.
        await d.batch([
            d.prepare('INSERT INTO swiss_hosts (host, allowed) VALUES (?, 0) ON CONFLICT(host) DO UPDATE SET allowed = 0, pages = 0').bind(host),
            d.prepare('DELETE FROM swiss_fts WHERE host = ?').bind(host),
            d.prepare('DELETE FROM swiss_media WHERE host = ?').bind(host),
            d.prepare('UPDATE swiss_urls SET status = 3 WHERE host = ?').bind(host),
            d.prepare('DELETE FROM swiss_suggest WHERE host = ?').bind(host)
        ]);
    } else if (body.action === 'crawl') {
        return json(200, await swissCrawl(env), cors);
    }
    const suggestions = (await d.prepare('SELECT host, url, created FROM swiss_suggest ORDER BY created LIMIT 100').all()).results || [];
    const sites = (await d.prepare('SELECT host, allowed, pages FROM swiss_hosts WHERE pages > 0 OR allowed = 1 ORDER BY pages DESC LIMIT 200').all()).results || [];
    return json(200, {suggestions, sites}, cors);
};

// ---------------------------------------------------------------- WorkSheet++ and Web Store uploads
// Both use the same D1 database (binding SH_DB). WorkSheet++ saves each account's progress, and makes
// worksheets with Cloudflare Workers AI (binding AI, free daily allowance) for courses people write
// themselves. Built-in courses (fractions, English) are made in the browser and need no AI.
// Web Store: people with an account submit apps (files stay on their own site, like GitHub Releases
// or itch.io); nothing is shown until the owner approves it.

const WS_SAVE_MAX = 200 * 1024;
const WS_AI_DAILY_TOTAL = 150;   // AI worksheets per day for everyone together
const WS_AI_DAILY_USER = 6;      // AI worksheets per account per day
const WS_AI_MODEL = '@cf/meta/llama-4-scout-17b-16e-instruct';   // Llama 3.1 8B was retired by Cloudflare on 2026-05-30
const STORE_CATEGORIES = ['game', 'education', 'tool', 'creative', 'browser', 'other'];
const STORE_PLATFORMS = ['web', 'windows', 'mac', 'linux', 'android', 'ios'];
const STORE_PER_USER = 10;
const STORE_IMG_MAX = 300 * 1024; // one picture, as a data: URL
// Program files people upload for each device. They're kept in DUO_KV (one value can be up to 25 MB, and the
// free plan has 1 GB in all), and only downloadable once the owner has approved the app.
const STORE_FILE_MAX = 25 * 1000 * 1000;
const STORE_FILE_TYPES = {
    windows: ['.exe', '.msi', '.msix', '.zip'],
    mac: ['.dmg', '.pkg', '.zip'],
    linux: ['.appimage', '.deb', '.rpm', '.flatpak', '.tar.gz', '.tar.xz', '.zip'],
    android: ['.apk']
};

let extraReady = null;
const extraDb = env => {
    if (!env.SH_DB) return null;
    if (!extraReady) {
        extraReady = env.SH_DB.batch([
            'CREATE TABLE IF NOT EXISTS ws_progress (login TEXT PRIMARY KEY, data TEXT NOT NULL, updated INTEGER NOT NULL)',
            'CREATE TABLE IF NOT EXISTS ws_rate (k TEXT PRIMARY KEY, n INTEGER NOT NULL)',
            'CREATE TABLE IF NOT EXISTS ws_feedback (id INTEGER PRIMARY KEY AUTOINCREMENT, login TEXT NOT NULL, course TEXT, question TEXT, note TEXT, created INTEGER NOT NULL)',
            'CREATE TABLE IF NOT EXISTS store_apps (id TEXT PRIMARY KEY, owner TEXT NOT NULL, name TEXT NOT NULL, tagline TEXT, description TEXT, category TEXT, platforms TEXT, url TEXT NOT NULL, status TEXT NOT NULL, note TEXT, shots INTEGER NOT NULL DEFAULT 0, version INTEGER NOT NULL DEFAULT 1, created INTEGER NOT NULL, updated INTEGER NOT NULL)',
            'CREATE INDEX IF NOT EXISTS store_apps_status ON store_apps (status, updated)',
            'CREATE INDEX IF NOT EXISTS store_apps_owner ON store_apps (owner)',
            'CREATE TABLE IF NOT EXISTS store_images (app TEXT NOT NULL, n INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (app, n))',
            'CREATE TABLE IF NOT EXISTS store_ratings (app TEXT NOT NULL, login TEXT NOT NULL, stars INTEGER NOT NULL, PRIMARY KEY (app, login))',
            'CREATE TABLE IF NOT EXISTS store_reports (id INTEGER PRIMARY KEY AUTOINCREMENT, app TEXT NOT NULL, login TEXT NOT NULL, reason TEXT, created INTEGER NOT NULL)'
        ].map(sql => env.SH_DB.prepare(sql)))
            // newer column: program files and links for each device (fails harmlessly once it's there)
            .then(() => env.SH_DB.prepare('ALTER TABLE store_apps ADD COLUMN files TEXT').run().catch(() => null))
            .catch(e => {
                extraReady = null;
                throw e;
            });
    }
    return extraReady.then(() => env.SH_DB);
};

const needAccount = async (request, env, cors) => {
    const user = await sessionUser(request, env);
    if (!user) return {error: json(401, {error: 'Sign in with GitHub first.'}, cors)};
    const d = await extraDb(env);
    if (!d) return {error: json(503, {error: 'This isn\'t switched on yet. The owner needs to add the SH_DB database.'}, cors)};
    return {user, me: lc(user.login), d};
};

const bump = async (d, key, limit) => {
    const row = await d.prepare('SELECT n FROM ws_rate WHERE k = ?').bind(key).first();
    if (row && row.n >= limit) return false;
    await d.prepare('INSERT INTO ws_rate (k, n) VALUES (?, 1) ON CONFLICT(k) DO UPDATE SET n = n + 1').bind(key).run();
    return true;
};


// ---------------------------------------------------------------- notifications, group chats, badges, leaderboards
// All in the SH_DB database. Notifications are kept to the newest 100 per person.

let socialReady = null;
const socialDb = env => {
    if (!env.SH_DB) return null;
    if (!socialReady) {
        socialReady = db(env).then(() => extraDb(env)).then(() => env.SH_DB.batch([
            'CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY AUTOINCREMENT, login TEXT NOT NULL, kind TEXT NOT NULL, text TEXT NOT NULL, link TEXT, created INTEGER NOT NULL, unread INTEGER NOT NULL DEFAULT 1)',
            'CREATE INDEX IF NOT EXISTS notes_login ON notes (login, id)',
            'CREATE TABLE IF NOT EXISTS chat_groups (id TEXT PRIMARY KEY, name TEXT NOT NULL, owner TEXT NOT NULL, created INTEGER NOT NULL)',
            'CREATE TABLE IF NOT EXISTS group_members (gid TEXT NOT NULL, login TEXT NOT NULL, joined INTEGER NOT NULL, last_read INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (gid, login))',
            'CREATE INDEX IF NOT EXISTS group_members_login ON group_members (login)',
            'CREATE TABLE IF NOT EXISTS group_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, gid TEXT NOT NULL, sender TEXT NOT NULL, body TEXT NOT NULL, created INTEGER NOT NULL)',
            'CREATE INDEX IF NOT EXISTS group_messages_gid ON group_messages (gid, id)',
            'CREATE TABLE IF NOT EXISTS badges (login TEXT NOT NULL, badge TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (login, badge))',
            'CREATE TABLE IF NOT EXISTS scores (game TEXT NOT NULL, login TEXT NOT NULL, score INTEGER NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (game, login))',
            'CREATE INDEX IF NOT EXISTS scores_top ON scores (game, score)'
        ].map(sql => env.SH_DB.prepare(sql)))).catch(e => {
            socialReady = null;
            throw e;
        });
    }
    return socialReady.then(() => env.SH_DB);
};
const needSocial = async (request, env, cors) => {
    const user = await sessionUser(request, env);
    if (!user) return {error: json(401, {error: 'Sign in with GitHub first.'}, cors)};
    const d = await socialDb(env);
    if (!d) return {error: json(503, {error: 'This isn\'t switched on yet. The owner needs to add the SH_DB database.'}, cors)};
    return {user, me: lc(user.login), d};
};
const readBody = async request => {
    try { return (await request.json()) || {}; } catch (e) { return {}; }
};

// collapse: if there's already an unread note with this kind for this person, don't add another one
const notify = async (env, login, kind, text, link, collapse) => {
    try {
        const d = await socialDb(env);
        if (!d || !login) return;
        if (collapse && await d.prepare('SELECT 1 FROM notes WHERE login = ? AND kind = ? AND unread = 1').bind(login, kind).first()) return;
        await d.prepare('INSERT INTO notes (login, kind, text, link, created) VALUES (?, ?, ?, ?, ?)').bind(login, kind, String(text).slice(0, 200), link || null, Date.now()).run();
        if (Math.random() < 0.1) {
            await d.prepare('DELETE FROM notes WHERE login = ? AND id NOT IN (SELECT id FROM notes WHERE login = ? ORDER BY id DESC LIMIT 100)').bind(login, login).run();
        }
    } catch (e) {
        console.log('notify', e.message);
    }
};

const handleNotes = async (request, env, cors) => {
    const c = await needSocial(request, env, cors);
    if (c.error) return c.error;
    const rows = (await c.d.prepare('SELECT id, kind, text, link, created, unread FROM notes WHERE login = ? ORDER BY id DESC LIMIT 40').bind(c.me).all()).results || [];
    const unread = await c.d.prepare('SELECT COUNT(*) AS n FROM notes WHERE login = ? AND unread = 1').bind(c.me).first();
    return json(200, {notes: rows, unread: unread.n}, cors);
};
const handleNotesRead = async (request, env, cors) => {
    const c = await needSocial(request, env, cors);
    if (c.error) return c.error;
    const body = await readBody(request);
    if (body.id) await c.d.prepare('UPDATE notes SET unread = 0 WHERE login = ? AND id = ?').bind(c.me, parseInt(body.id, 10) || 0).run();
    else await c.d.prepare('UPDATE notes SET unread = 0 WHERE login = ? AND unread = 1').bind(c.me).run();
    return json(200, {ok: true}, cors);
};
const handleNotesClear = async (request, env, cors) => {
    const c = await needSocial(request, env, cors);
    if (c.error) return c.error;
    await c.d.prepare('DELETE FROM notes WHERE login = ?').bind(c.me).run();
    return json(200, {ok: true}, cors);
};

// ----- badges
const BADGES = [
    ['welcome', '👋', 'Welcome!', 'Signed in to Stick Hubs.'],
    ['first-friend', '🤝', 'First friend', 'Made your first friend.'],
    ['five-friends', '👥', 'Friend group', 'Have 5 friends.'],
    ['chatter', '💬', 'Chatterbox', 'Sent 100 messages.'],
    ['group-maker', '🎉', 'Party starter', 'Made a group chat.'],
    ['app-maker', '🛍️', 'App maker', 'Got an app into the Web Store.'],
    ['worksheet-1', '📝', 'First worksheet', 'Finished a WorkSheet++ worksheet.'],
    ['streak-7', '🔥', 'On fire', 'A 7 day WorkSheet++ streak.'],
    ['scholar', '🎓', 'Scholar', 'Earned 1,000 XP in WorkSheet++.'],
    ['survivor', '🧟', 'Survivor', 'Survived all 5 nights in Zombie Survival 2009.'],
    ['zombie-slayer', '💀', 'Zombie slayer', 'Beat 100 zombies in one game.'],
    ['top-10', '🏆', 'Top 10', 'Got into the top 10 on a leaderboard.'],
    ['champion', '👑', 'Champion', 'Number 1 on a leaderboard.'],
    ['dark-side', '🌙', 'Night mode', 'Tried dark mode.'],
    ['start-page', '🏠', 'Home sweet home', 'Visited the Stick Hubs start page.'],
    // earned in the SwiftNet browser
    ['swiftnet', '🌐', 'SwiftNet surfer', 'Browsed the web with SwiftNet.'],
    ['explorer', '🧭', 'Explorer', 'Visited 50 different websites in SwiftNet.'],
    ['arcade-fan', '🕹️', 'Arcade fan', 'Downloaded 3 games to the SwiftNet Arcade.'],
    ['offline-hero', '✈️', 'Offline hero', 'Played a game in SwiftNet with no internet.'],
    ['snapper', '📸', 'Snapper', 'Took a screenshot with SwiftNet.'],
    ['ad-free', '🛡️', 'Ad blocker', 'SwiftNet blocked 100 ads for you.'],
    // Schwätzli, Game Hub, Skycloud and Live
    ['poster', '📌', 'Poster', 'Posted 10 times on Schwätzli.'],
    ['regular', '📅', 'Regular', 'Signed in to Stick Hubs on 15 different days.'],
    ['game-maker', '🎮', 'Game maker', 'Published a game to the Game Hub.'],
    ['first-mail', '✉️', 'First email', 'Sent your first Skycloud email.'],
    ['skycloud-user', '☁️', 'Skycloud regular', 'Used Skycloud Mail on 10 different days.'],
    ['streamer', '📺', 'Streamer', 'Went live on Schwätzli.'],
    ['watcher', '🍿', 'Watcher', 'Watched 5 different live streams on Schwätzli.']
];
// Every badge gives 3 XP. Special badges give more.
const BADGE_XP = {'regular': 10, 'skycloud-user': 10, 'game-maker': 5};
// Windows 7 style icon for each badge (w7icons.js names), shown on profiles instead of emoji
const BADGE_ICON = {
    'welcome': 'user', 'first-friend': 'user', 'five-friends': 'user', 'chatter': 'news', 'group-maker': 'gift', 'app-maker': 'bag',
    'worksheet-1': 'book', 'streak-7': 'star', 'scholar': 'cap', 'survivor': 'health', 'zombie-slayer': 'warning', 'top-10': 'trophy',
    'champion': 'trophy', 'dark-side': 'clock', 'start-page': 'globe', 'swiftnet': 'globe', 'explorer': 'map', 'arcade-fan': 'gamepad',
    'offline-hero': 'play', 'snapper': 'picture', 'ad-free': 'lock', 'poster': 'news', 'regular': 'clock', 'game-maker': 'gamepad',
    'first-mail': 'book', 'skycloud-user': 'cloud', 'streamer': 'film', 'watcher': 'film'
};
const BADGE_IDS = new Set(BADGES.map(b => b[0]));
const CLAIMABLE = new Set(['welcome', 'dark-side', 'start-page', 'swiftnet', 'explorer', 'arcade-fan', 'offline-hero', 'snapper', 'ad-free']); // harmless ones the website or SwiftNet can just ask for
const award = async (env, login, badge) => {
    try {
        const d = await socialDb(env);
        if (!d || !login || !BADGE_IDS.has(badge)) return false;
        const res = await d.prepare('INSERT OR IGNORE INTO badges (login, badge, created) VALUES (?, ?, ?)').bind(login, badge, Date.now()).run();
        if (!res.meta || !res.meta.changes) return false;
        const b = BADGES.find(x => x[0] === badge);
        const xp = BADGE_XP[badge] || 3;
        try {
            const xd = await xpDb(env);
            await xd.batch([
                xd.prepare('INSERT OR IGNORE INTO xp (login) VALUES (?)').bind(login),
                xd.prepare('UPDATE xp SET xp = xp + ?, total = total + ? WHERE login = ?').bind(xp, xp, login)
            ]);
        } catch (e) {
            console.log('badge xp', e.message);
        }
        await notify(env, login, 'badge', `You earned the "${b[2]}" badge (+${xp} XP): ${b[3]}`, `profile.html?u=${encodeURIComponent(login)}#badges`);
        await mailSystem(env, login, `You earned the "${b[2]}" badge!`,
            `Well done! You earned the "${b[2]}" badge: ${b[3]}\n\nYou got +${xp} XP. Spend it in the Catalog: https://stick-hubs.github.io/catalog.html\n\nSee all your badges: https://stick-hubs.github.io/profile.html#badges`);
        return true;
    } catch (e) {
        console.log('award', e.message);
        return false;
    }
};
const handleBadges = async (request, env, cors, url) => {
    const d = await socialDb(env);
    if (!d) return json(503, {error: 'Not switched on yet.'}, cors);
    const who = lc(url.searchParams.get('u') || '');
    const rows = /^[a-z0-9-]{1,39}$/.test(who) ? ((await d.prepare('SELECT badge, created FROM badges WHERE login = ?').bind(who).all()).results || []) : [];
    const got = Object.fromEntries(rows.map(r => [r.badge, r.created]));
    return json(200, {badges: BADGES.map(([id, emoji, name, about]) => ({id, emoji, icon: BADGE_ICON[id] || 'star', xp: BADGE_XP[id] || 3, name, about, earned: got[id] || 0}))}, cors);
};
const handleBadgeClaim = async (request, env, cors) => {
    const c = await needSocial(request, env, cors);
    if (c.error) return c.error;
    const body = await readBody(request);
    if (!CLAIMABLE.has(body.badge)) return json(400, {error: 'That badge has to be earned.'}, cors);
    return json(200, {ok: true, new: await award(env, c.me, body.badge)}, cors);
};

// ----- group chats
const GROUP_MAX = 20;
const handleGroups = async (request, env, cors, base) => {
    const c = await needSocial(request, env, cors);
    if (c.error) return c.error;
    const groups = (await c.d.prepare('SELECT g.id, g.name, g.owner, m.last_read FROM group_members m JOIN chat_groups g ON g.id = m.gid WHERE m.login = ? LIMIT 50').bind(c.me).all()).results || [];
    const out = [];
    for (const g of groups) {
        const members = ((await c.d.prepare('SELECT login FROM group_members WHERE gid = ? ORDER BY joined LIMIT 25').bind(g.id).all()).results || []).map(r => r.login);
        const unread = await c.d.prepare('SELECT COUNT(*) AS n FROM group_messages WHERE gid = ? AND id > ? AND sender != ?').bind(g.id, g.last_read, c.me).first();
        const last = await c.d.prepare('SELECT sender, body, created FROM group_messages WHERE gid = ? ORDER BY id DESC LIMIT 1').bind(g.id).first();
        const cards = [];
        for (const m of members) {
            const u = await userByLogin(env, m);
            cards.push(u ? friendCard(u, base) : {login: m, displayName: m});
        }
        out.push({id: g.id, name: g.name, owner: g.owner, members: cards, unread: unread.n, last: last || null});
    }
    out.sort((x, y) => ((y.last && y.last.created) || 0) - ((x.last && x.last.created) || 0));
    return json(200, {groups: out}, cors);
};
const isMember = async (d, gid, login) => !!(await d.prepare('SELECT 1 FROM group_members WHERE gid = ? AND login = ?').bind(gid, login).first());
const handleGroupCreate = async (request, env, cors) => {
    const c = await needSocial(request, env, cors);
    if (c.error) return c.error;
    const body = await readBody(request);
    const {text: name} = filterMessage(cleanText(body.name, 40));
    if (!name) return json(400, {error: 'Give your group a name.'}, cors);
    const want = [...new Set((Array.isArray(body.members) ? body.members : []).map(lc).filter(x => /^[a-z0-9-]{1,39}$/.test(x) && x !== c.me))].slice(0, GROUP_MAX - 1);
    if (!want.length) return json(400, {error: 'Pick at least one friend.'}, cors);
    for (const m of want) {
        if (!(await areFriends(c.d, c.me, m))) return json(403, {error: `@${m} isn't your friend yet.`}, cors);
    }
    const mine = await c.d.prepare('SELECT COUNT(*) AS n FROM chat_groups WHERE owner = ? AND created > ?').bind(c.me, Date.now() - 86400000).first();
    if (mine.n >= 10) return json(429, {error: 'You\'ve made a lot of groups today. Try again tomorrow.'}, cors);
    const id = Array.from(crypto.getRandomValues(new Uint8Array(6)), b => (b % 36).toString(36)).join('') + Date.now().toString(36).slice(-4);
    const now = Date.now();
    await c.d.batch([
        c.d.prepare('INSERT INTO chat_groups (id, name, owner, created) VALUES (?, ?, ?, ?)').bind(id, name, c.me, now),
        ...[c.me, ...want].map((m, i) => c.d.prepare('INSERT INTO group_members (gid, login, joined) VALUES (?, ?, ?)').bind(id, m, now + i))
    ]);
    await Promise.all(want.map(m => notify(env, m, `group:${id}`, `@${c.me} added you to the group "${name}"`, `friends.html?group=${id}`)));
    await award(env, c.me, 'group-maker');
    return json(200, {ok: true, id}, cors);
};
const handleGroupMessages = async (request, env, cors, gid, url) => {
    const c = await needSocial(request, env, cors);
    if (c.error) return c.error;
    if (!(await isMember(c.d, gid, c.me))) return json(403, {error: 'You\'re not in this group.'}, cors);
    const after = Math.max(0, parseInt(url.searchParams.get('after') || '0', 10) || 0);
    const rows = after ?
        (await c.d.prepare('SELECT id, sender, body, created FROM group_messages WHERE gid = ? AND id > ? ORDER BY id LIMIT 100').bind(gid, after).all()).results || [] :
        ((await c.d.prepare('SELECT id, sender, body, created FROM group_messages WHERE gid = ? ORDER BY id DESC LIMIT 60').bind(gid).all()).results || []).reverse();
    if (rows.length) await c.d.prepare('UPDATE group_members SET last_read = ? WHERE gid = ? AND login = ? AND last_read < ?').bind(rows[rows.length - 1].id, gid, c.me, rows[rows.length - 1].id).run();
    await c.d.prepare('UPDATE notes SET unread = 0 WHERE login = ? AND kind = ? AND unread = 1').bind(c.me, `gmsg:${gid}`).run();
    await markSeen(c.d, c.me);
    return json(200, {messages: rows}, cors);
};
const handleGroupSend = async (request, env, cors) => {
    const c = await needSocial(request, env, cors);
    if (c.error) return c.error;
    const body = await readBody(request);
    const gid = String(body.gid || '');
    const g = await c.d.prepare('SELECT name FROM chat_groups WHERE id = ?').bind(gid).first();
    if (!g || !(await isMember(c.d, gid, c.me))) return json(403, {error: 'You\'re not in this group.'}, cors);
    const now = Date.now();
    const mute = await c.d.prepare('SELECT until FROM mutes WHERE login = ?').bind(c.me).first();
    if (mute && mute.until > now) return json(403, {error: 'Your chat is paused until ' + new Date(mute.until).toISOString().slice(0, 10) + ' because of reports.'}, cors);
    const last = await c.d.prepare('SELECT created FROM group_messages WHERE sender = ? ORDER BY id DESC LIMIT 1').bind(c.me).first();
    if (last && now - last.created < MSG_GAP_MS) return json(429, {error: 'Slow down a little!'}, cors);
    if (!(await bump(c.d, `gmsg:${today()}:${c.me}`, MSG_DAILY))) return json(429, {error: 'You\'ve sent a lot of messages today. Try again tomorrow.'}, cors);
    const {text, hidden} = filterMessage(body.text || '');
    if (!text) return json(400, {error: 'Type a message first.'}, cors);
    const res = await c.d.prepare('INSERT INTO group_messages (gid, sender, body, created) VALUES (?, ?, ?, ?)').bind(gid, c.me, text, now).run();
    const id = res.meta.last_row_id;
    await c.d.prepare('UPDATE group_members SET last_read = ? WHERE gid = ? AND login = ?').bind(id, gid, c.me).run();
    const others = ((await c.d.prepare('SELECT login FROM group_members WHERE gid = ? AND login != ?').bind(gid, c.me).all()).results || []).map(r => r.login);
    await Promise.all(others.map(m => notify(env, m, `gmsg:${gid}`, `New messages in "${g.name}"`, `friends.html?group=${gid}`, true)));
    return json(200, {message: {id, sender: c.me, body: text, created: now}, hidden}, cors);
};
const handleGroupAction = async (request, env, cors, action) => {
    const c = await needSocial(request, env, cors);
    if (c.error) return c.error;
    const body = await readBody(request);
    const gid = String(body.gid || '');
    const g = await c.d.prepare('SELECT id, name, owner FROM chat_groups WHERE id = ?').bind(gid).first();
    if (!g || !(await isMember(c.d, gid, c.me))) return json(403, {error: 'You\'re not in this group.'}, cors);
    if (action === 'add') {
        const who = lc(body.login).replace(/^@/, '');
        if (!(await areFriends(c.d, c.me, who))) return json(403, {error: 'You can only add your friends.'}, cors);
        const n = await c.d.prepare('SELECT COUNT(*) AS n FROM group_members WHERE gid = ?').bind(gid).first();
        if (n.n >= GROUP_MAX) return json(400, {error: `Groups can have up to ${GROUP_MAX} people.`}, cors);
        await c.d.prepare('INSERT OR IGNORE INTO group_members (gid, login, joined) VALUES (?, ?, ?)').bind(gid, who, Date.now()).run();
        await notify(env, who, `group:${gid}`, `@${c.me} added you to the group "${g.name}"`, `friends.html?group=${gid}`);
        return json(200, {ok: true}, cors);
    }
    if (action === 'rename') {
        if (g.owner !== c.me) return json(403, {error: 'Only the person who made the group can rename it.'}, cors);
        const {text: name} = filterMessage(cleanText(body.name, 40));
        if (!name) return json(400, {error: 'Type a name.'}, cors);
        await c.d.prepare('UPDATE chat_groups SET name = ? WHERE id = ?').bind(name, gid).run();
        return json(200, {ok: true}, cors);
    }
    if (action === 'remove') {
        const who = lc(body.login);
        if (g.owner !== c.me || who === c.me) return json(403, {error: 'Only the person who made the group can remove people.'}, cors);
        await c.d.prepare('DELETE FROM group_members WHERE gid = ? AND login = ?').bind(gid, who).run();
        return json(200, {ok: true}, cors);
    }
    if (action === 'leave') {
        await c.d.prepare('DELETE FROM group_members WHERE gid = ? AND login = ?').bind(gid, c.me).run();
        const next = await c.d.prepare('SELECT login FROM group_members WHERE gid = ? ORDER BY joined LIMIT 1').bind(gid).first();
        if (!next) {
            await c.d.batch([c.d.prepare('DELETE FROM chat_groups WHERE id = ?').bind(gid), c.d.prepare('DELETE FROM group_messages WHERE gid = ?').bind(gid)]);
        } else if (g.owner === c.me) {
            await c.d.prepare('UPDATE chat_groups SET owner = ? WHERE id = ?').bind(next.login, gid).run();
        }
        return json(200, {ok: true}, cors);
    }
    if (action === 'report') {
        const msg = await c.d.prepare('SELECT id, sender, body FROM group_messages WHERE id = ? AND gid = ?').bind(parseInt(body.id, 10) || 0, gid).first();
        if (!msg || msg.sender === c.me) return json(404, {error: 'Message not found.'}, cors);
        const now = Date.now();
        await c.d.prepare('INSERT INTO reports (reporter, target, message_id, body, reason, created) VALUES (?, ?, ?, ?, ?, ?)')
            .bind(c.me, msg.sender, -msg.id, msg.body, ('group: ' + String(body.reason || '')).slice(0, 200), now).run();
        const reporters = await c.d.prepare('SELECT COUNT(DISTINCT reporter) AS n FROM reports WHERE target = ? AND created > ?').bind(msg.sender, now - (7 * 86400000)).first();
        if (reporters.n >= 3) await c.d.prepare('INSERT INTO mutes (login, until) VALUES (?, ?) ON CONFLICT(login) DO UPDATE SET until = excluded.until').bind(msg.sender, now + (3 * 86400000)).run();
        return json(200, {ok: true}, cors);
    }
    return json(404, {error: 'Not found'}, cors);
};

// ----- leaderboards
// Scores from the website can't be checked perfectly, so each game has a highest possible score.
const GAMES = {
    'zombie-survival': {name: 'Zombie Survival 2009', max: 100000, unit: 'points'},
    'worksheet-xp': {name: 'WorkSheet++ XP', unit: 'XP', fromProgress: true},
    'badges': {name: 'Most badges', unit: 'badges', fromBadges: true}
};
const handleScoreSubmit = async (request, env, cors) => {
    const c = await needSocial(request, env, cors);
    if (c.error) return c.error;
    const body = await readBody(request);
    const game = GAMES[body.game];
    if (!game || !game.max) return json(400, {error: 'Unknown game.'}, cors);
    const score = Math.floor(Number(body.score));
    if (!(score > 0) || score > game.max) return json(400, {error: 'That score doesn\'t look right.'}, cors);
    if (!(await bump(c.d, `score:${today()}:${c.me}:${body.game}`, 60))) return json(429, {error: 'That\'s a lot of games today! Scores will save again tomorrow.'}, cors);
    // fun extras sent with a Zombie Survival score
    if (body.game === 'zombie-survival') {
        if (body.won) await award(env, c.me, 'survivor');
        if ((Number(body.kills) || 0) >= 100) await award(env, c.me, 'zombie-slayer');
    }
    const old = await c.d.prepare('SELECT score FROM scores WHERE game = ? AND login = ?').bind(body.game, c.me).first();
    if (old && old.score >= score) return json(200, {ok: true, best: old.score, newBest: false}, cors);
    // who did I just pass in the top 10?
    const passed = ((await c.d.prepare('SELECT login FROM scores WHERE game = ? AND score < ? AND score >= ? AND login != ? ORDER BY score DESC LIMIT 10')
        .bind(body.game, score, old ? old.score : 0, c.me).all()).results || []).map(r => r.login);
    await c.d.prepare('INSERT INTO scores (game, login, score, created) VALUES (?, ?, ?, ?) ON CONFLICT(game, login) DO UPDATE SET score = excluded.score, created = excluded.created')
        .bind(body.game, c.me, score, Date.now()).run();
    const rank = (await c.d.prepare('SELECT COUNT(*) AS n FROM scores WHERE game = ? AND score > ?').bind(body.game, score).first()).n + 1;
    if (rank <= 10) await award(env, c.me, 'top-10');
    if (rank === 1) await award(env, c.me, 'champion');
    for (const p of passed.slice(0, 5)) {
        if (await areFriends(c.d, c.me, p)) await notify(env, p, `beat:${body.game}`, `@${c.me} beat your score in ${game.name}! Can you win it back?`, `leaderboards.html?game=${body.game}`, true);
    }
    return json(200, {ok: true, best: score, newBest: true, rank}, cors);
};
const handleScores = async (request, env, cors, base, gameId, url) => {
    const game = GAMES[gameId];
    if (!game) return json(404, {error: 'Unknown game.'}, cors);
    const d = await socialDb(env);
    if (!d) return json(503, {error: 'Not switched on yet.'}, cors);
    const friendsOnly = url.searchParams.get('friends') === '1';
    const user = await sessionUser(request, env);
    const me = user ? lc(user.login) : '';
    let rows;
    if (game.fromProgress) {
        await extraDb(env);
        rows = (await d.prepare("SELECT login, CAST(json_extract(data, '$.xp') AS INTEGER) AS score FROM ws_progress WHERE json_extract(data, '$.xp') > 0 ORDER BY score DESC LIMIT 200").all()).results || [];
    } else if (game.fromBadges) {
        rows = (await d.prepare('SELECT login, COUNT(*) AS score FROM badges GROUP BY login ORDER BY score DESC LIMIT 200').all()).results || [];
    } else {
        rows = (await d.prepare('SELECT login, score FROM scores WHERE game = ? ORDER BY score DESC, created ASC LIMIT 200').bind(gameId).all()).results || [];
    }
    if (friendsOnly && me) {
        const fr = new Set([me, ...(((await d.prepare('SELECT a, b FROM friends WHERE (a = ? OR b = ?) AND status = \'friends\'').bind(me, me).all()).results || []).map(r => (r.a === me ? r.b : r.a)))]);
        rows = rows.filter(r => fr.has(r.login));
    }
    const top = [];
    for (const [i, r] of rows.slice(0, 25).entries()) {
        const u = await userByLogin(env, r.login);
        top.push({rank: i + 1, score: r.score, ...(u ? friendCard(u, base) : {login: r.login, displayName: r.login})});
    }
    const mineAt = me ? rows.findIndex(r => r.login === me) : -1;
    return json(200, {game: gameId, name: game.name, unit: game.unit, top, me: mineAt >= 0 ? {rank: mineAt + 1, score: rows[mineAt].score} : null,
        games: Object.entries(GAMES).map(([id, g]) => ({id, name: g.name}))}, cors);
};

// ----- WorkSheet++

const handleWsLoad = async (request, env, cors) => {
    const a = await needAccount(request, env, cors);
    if (a.error) return a.error;
    const row = await a.d.prepare('SELECT data, updated FROM ws_progress WHERE login = ?').bind(a.me).first();
    return json(200, {data: row ? JSON.parse(row.data) : null, updated: row ? row.updated : 0}, cors);
};

const handleWsSave = async (request, env, cors) => {
    const a = await needAccount(request, env, cors);
    if (a.error) return a.error;
    const text = await request.text();
    if (text.length > WS_SAVE_MAX) return json(413, {error: 'Too much to save.'}, cors);
    let body;
    try { body = JSON.parse(text); } catch (e) { return json(400, {error: 'Bad request'}, cors); }
    if (!body || typeof body.data !== 'object') return json(400, {error: 'Bad request'}, cors);
    const now = Date.now();
    await a.d.prepare('INSERT INTO ws_progress (login, data, updated) VALUES (?, ?, ?) ON CONFLICT(login) DO UPDATE SET data = excluded.data, updated = excluded.updated')
        .bind(a.me, JSON.stringify(body.data), now).run();
    const xp = Number(body.data.xp) || 0, streak = Number(body.data.streak && body.data.streak.count) || 0;
    if (xp > 0) await award(env, a.me, 'worksheet-1');
    if (streak >= 7) await award(env, a.me, 'streak-7');
    if (xp >= 1000) await award(env, a.me, 'scholar');
    return json(200, {ok: true, updated: now}, cors);
};

const wsClean = (value, max) => {
    BAD_WORDS.lastIndex = 0;
    const s = cleanText(value, max);
    BAD_WORDS.lastIndex = 0;
    return BAD_WORDS.test(s) ? null : s;
};

// Turn what the AI wrote into safe, checked questions.
const wsQuestions = raw => {
    let text = String(raw || '');
    const start = text.indexOf('{'), end = text.lastIndexOf('}');
    if (start < 0 || end < start) return [];
    let parsed;
    try { parsed = JSON.parse(text.slice(start, end + 1)); } catch (e) { return []; }
    const list = Array.isArray(parsed.questions) ? parsed.questions : [];
    const out = [];
    for (const q of list.slice(0, 15)) {
        const prompt = wsClean(q && q.q, 300);
        if (!prompt) continue;
        const explain = wsClean(q.explain || '', 300) || '';
        if (Array.isArray(q.options) && q.options.length >= 2) {
            const options = q.options.slice(0, 4).map(o => wsClean(o, 120)).filter(o => o);
            const answer = typeof q.answer === 'number' ? q.answer : options.indexOf(wsClean(q.answer, 120));
            if (options.length >= 2 && answer >= 0 && answer < options.length && new Set(options).size === options.length) {
                // the AI likes to put the right answer first: mix the options up
                const right = options[answer];
                for (let i = options.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [options[i], options[j]] = [options[j], options[i]];
                }
                out.push({type: 'choice', q: prompt, options, answer: options.indexOf(right), explain});
            }
        } else if (q.answer !== undefined && q.answer !== null) {
            const answer = wsClean(q.answer, 80);
            if (answer) out.push({type: 'type', q: prompt, answer, explain});
        }
    }
    return out;
};

const handleWsGenerate = async (request, env, cors) => {
    const a = await needAccount(request, env, cors);
    if (a.error) return a.error;
    if (!env.AI) return json(503, {error: 'The AI isn\'t switched on yet. Built-in courses still work.', noAi: true}, cors);
    let body;
    try { body = await request.json(); } catch (e) { return json(400, {error: 'Bad request'}, cors); }
    const subject = wsClean(body.subject, 120);
    const goal = wsClean(body.goal || '', 300) || '';
    const level = Math.max(1, Math.min(10, parseInt(body.level, 10) || 1));
    const mistakes = (Array.isArray(body.mistakes) ? body.mistakes : []).slice(0, 5).map(m => wsClean(m, 150)).filter(Boolean);
    if (!subject) return json(400, {error: 'Write what you want to learn (and keep it friendly).'}, cors);
    if (!(await bump(a.d, `ai:${today()}:all`, WS_AI_DAILY_TOTAL))) {
        return json(429, {error: 'The AI has made all its free worksheets for today. Try again tomorrow, or practise a built-in course!', noAi: true}, cors);
    }
    if (!(await bump(a.d, `ai:${today()}:${a.me}`, WS_AI_DAILY_USER))) {
        return json(429, {error: 'That\'s all your AI worksheets for today. Come back tomorrow!'}, cors);
    }
    await a.d.prepare('DELETE FROM ws_rate WHERE k LIKE ? AND k NOT LIKE ?').bind('ai:%', `ai:${today()}:%`).run();
    const system = 'You write short, friendly practice worksheets for children and teenagers on a kids website. ' +
        'Only school-appropriate content. Reply with JSON only, no other text, in this shape: ' +
        '{"title":"...","questions":[{"q":"question","options":["a","b","c","d"],"answer":0,"explain":"one short sentence"},' +
        '{"q":"question with one short exact answer","answer":"word or number","explain":"..."}]}. ' +
        'Make 8 questions: mostly multiple choice with 4 different options (answer is the index of the right option), and 2 or 3 typed answers of one word or number. ' +
        'Every answer must be correct. Questions must not repeat.';
    const user = `Subject: ${subject}\nLevel: ${level} of 10 (1 = complete beginner, 10 = advanced)\n` +
        (goal ? `What the learner wants: ${goal}\n` : '') +
        (mistakes.length ? `Include practice on things they got wrong before: ${mistakes.join(' | ')}\n` : '') +
        `Worksheet for ${today()}. Make it different from other days.`;
    let result;
    try {
        result = await env.AI.run(WS_AI_MODEL, {messages: [{role: 'system', content: system}, {role: 'user', content: user}], max_tokens: 1800, temperature: 0.7});
    } catch (e) {
        return json(502, {error: 'The AI is busy right now. Try again in a minute.'}, cors);
    }
    const raw = aiText(result) || (result && result.response && typeof result.response === 'object' ? result.response : '');
    const questions = wsQuestions(typeof raw === 'object' ? JSON.stringify(raw) : raw);
    if (questions.length < 4) return json(502, {error: 'The AI made a messy worksheet. Press try again.'}, cors);
    let title = '';
    try { title = wsClean(JSON.parse(String(raw).slice(String(raw).indexOf('{'), String(raw).lastIndexOf('}') + 1)).title, 80) || ''; } catch (e) { /* no title */ }
    return json(200, {title: title || subject, questions}, cors);
};

const handleWsFeedback = async (request, env, cors) => {
    const a = await needAccount(request, env, cors);
    if (a.error) return a.error;
    let body;
    try { body = await request.json(); } catch (e) { return json(400, {error: 'Bad request'}, cors); }
    if (!(await bump(a.d, `fb:${today()}:${a.me}`, 30))) return json(429, {error: 'Thanks, that\'s enough for today!'}, cors);
    await a.d.prepare('INSERT INTO ws_feedback (login, course, question, note, created) VALUES (?, ?, ?, ?, ?)')
        .bind(a.me, cleanText(body.course, 120), cleanText(body.question, 400), cleanText(body.note, 300), Date.now()).run();
    return json(200, {ok: true}, cors);
};

// ----- Web Store

const storeUrl = value => {
    try {
        const u = new URL(String(value || '').trim());
        if (u.protocol !== 'https:' || u.username || u.password) return null;
        return u.toString().slice(0, 400);
    } catch (e) {
        return null;
    }
};

const storeImageOk = data => typeof data === 'string' && data.length <= STORE_IMG_MAX && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(data);

const storeCard = (row, base, ratings) => {
    const r = ratings && ratings[row.id];
    return {
        id: row.id, owner: row.owner, name: row.name, tagline: row.tagline || '', description: row.description || '',
        category: row.category, platforms: (row.platforms || '').split(',').filter(Boolean), url: row.url,
        status: row.status, note: row.note || '', updated: row.updated,
        icon: `${base}/store/img/${row.id}/0?v=${row.version}`,
        shots: Array.from({length: row.shots}, (x, i) => `${base}/store/img/${row.id}/${i + 1}?v=${row.version}`),
        stars: r ? Math.round(r.avg * 10) / 10 : 0, votes: r ? r.n : 0,
        files: storeFilesOut(row, base)
    };
};

const storeFiles = row => {
    try { return JSON.parse(row.files || '{}') || {}; } catch (e) { return {}; }
};
// what the website sees for each device: a file to download or a link
const storeFilesOut = (row, base) => {
    const out = {};
    const f = storeFiles(row);
    for (const p of STORE_PLATFORMS) {
        const x = f[p];
        if (!x) continue;
        out[p] = x.link ? {link: x.link} :
            {name: x.name, size: x.size, sha256: x.sha256, download: `${base}/store/dl/${row.id}/${p}?v=${row.version}`};
    }
    return out;
};
const fileKind = name => {
    const n = String(name || '').toLowerCase();
    return ['.tar.gz', '.tar.xz'].find(e => n.endsWith(e)) || (/\.[a-z0-9]{1,9}$/.exec(n) || [''])[0];
};
const safeFileName = name => String(name || 'app').replace(/[^A-Za-z0-9 ._()+-]+/g, '_').replace(/^[ .]+/, '').slice(-100) || 'app';
// a quick look at the first bytes, so a file is what its name says
const fileLooksRight = (kind, b) => {
    const at = (i, ...x) => x.every((v, k) => b[i + k] === v);
    if (kind === '.exe') return at(0, 0x4d, 0x5a); // MZ
    if (kind === '.msi') return at(0, 0xd0, 0xcf, 0x11, 0xe0);
    if (['.zip', '.apk', '.msix'].includes(kind)) return at(0, 0x50, 0x4b);
    if (kind === '.appimage') return at(0, 0x7f, 0x45, 0x4c, 0x46); // ELF
    if (kind === '.deb') return at(0, 0x21, 0x3c, 0x61, 0x72, 0x63, 0x68, 0x3e); // !<arch>
    if (kind === '.tar.gz') return at(0, 0x1f, 0x8b);
    if (kind === '.tar.xz') return at(0, 0xfd, 0x37, 0x7a, 0x58, 0x5a);
    if (kind === '.rpm') return at(0, 0xed, 0xab, 0xee, 0xdb);
    if (kind === '.pkg') return at(0, 0x78, 0x61, 0x72, 0x21); // xar!
    return true; // .dmg, .flatpak: no simple check
};

const storeRatings = async (d, ids) => {
    if (!ids.length) return {};
    const rows = (await d.prepare(`SELECT app, AVG(stars) AS avg, COUNT(*) AS n FROM store_ratings WHERE app IN (${ids.map(() => '?').join(',')}) GROUP BY app`).bind(...ids).all()).results || [];
    const out = {};
    for (const r of rows) out[r.app] = r;
    return out;
};

const handleStoreApps = async (request, env, cors, base, url) => {
    const d = await extraDb(env);
    if (!d) return json(200, {apps: [], off: true}, cors);
    const by = lc(url.searchParams.get('by') || '');
    let rows;
    if (url.searchParams.get('mine')) {
        const user = await sessionUser(request, env);
        if (!user) return json(401, {error: 'Sign in with GitHub first.'}, cors);
        rows = (await d.prepare('SELECT * FROM store_apps WHERE owner = ? ORDER BY updated DESC').bind(lc(user.login)).all()).results || [];
    } else if (by) {
        rows = (await d.prepare('SELECT * FROM store_apps WHERE owner = ? AND status = ? ORDER BY updated DESC LIMIT 50').bind(by, 'approved').all()).results || [];
    } else {
        rows = (await d.prepare('SELECT * FROM store_apps WHERE status = ? ORDER BY updated DESC LIMIT 200').bind('approved').all()).results || [];
    }
    const ratings = await storeRatings(d, rows.map(r => r.id));
    return json(200, {apps: rows.map(r => storeCard(r, base, ratings))}, {...cors, 'cache-control': 'no-store'});
};

const handleStoreImage = async (env, id, n) => {
    const d = await extraDb(env);
    if (!d) return new Response('Not found', {status: 404});
    const row = await d.prepare('SELECT data FROM store_images WHERE app = ? AND n = ?').bind(id, n).first();
    if (!row) return new Response('Not found', {status: 404});
    const m = /^data:(image\/[a-z]+);base64,(.*)$/.exec(row.data);
    const bytes = Uint8Array.from(atob(m[2]), c => c.charCodeAt(0));
    return new Response(bytes, {headers: {'content-type': m[1], 'cache-control': 'public, max-age=86400', 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff'}});
};

const handleStoreSubmit = async (request, env, cors, base) => {
    const a = await needAccount(request, env, cors);
    if (a.error) return a.error;
    const text = await request.text();
    if (text.length > STORE_IMG_MAX * 4 + 20000) return json(413, {error: 'The pictures are too big.'}, cors);
    let body;
    try { body = JSON.parse(text); } catch (e) { return json(400, {error: 'Bad request'}, cors); }
    const name = wsClean(body.name, 40), tagline = wsClean(body.tagline || '', 80), description = wsClean(body.description || '', 1500);
    if (!name) return json(400, {error: 'Give your app a friendly name.'}, cors);
    if (tagline === null || description === null) return json(400, {error: 'Please keep the words friendly.'}, cors);
    const url = body.url ? storeUrl(body.url) : '';
    if (url === null) return json(400, {error: 'The website link needs to start with https://'}, cors);
    // links for devices that use a link instead of a file (like the App Store, Google Play or a web page)
    const links = {};
    for (const [p, v] of Object.entries(body.links && typeof body.links === 'object' ? body.links : {})) {
        if (!STORE_PLATFORMS.includes(p) || !v) continue;
        const l = storeUrl(v);
        if (!l) return json(400, {error: `The ${p} link needs to start with https://`}, cors);
        links[p] = l;
    }
    const category = STORE_CATEGORIES.includes(body.category) ? body.category : 'other';
    const platforms = (Array.isArray(body.platforms) ? body.platforms : []).filter(p => STORE_PLATFORMS.includes(p));
    if (!platforms.length) return json(400, {error: 'Pick at least one device your app works on.'}, cors);
    const shots = (Array.isArray(body.shots) ? body.shots : []).slice(0, 3);
    if (shots.some(s => !storeImageOk(s))) return json(400, {error: 'One of the screenshots isn\'t a picture.'}, cors);
    const now = Date.now();
    let id = String(body.id || '');
    let existing = null;
    if (id) {
        existing = await a.d.prepare('SELECT * FROM store_apps WHERE id = ?').bind(id).first();
        if (!existing || existing.owner !== a.me) return json(403, {error: 'That isn\'t your app.'}, cors);
    } else {
        const count = await a.d.prepare('SELECT COUNT(*) AS n FROM store_apps WHERE owner = ?').bind(a.me).first();
        if (count.n >= STORE_PER_USER) return json(429, {error: `You can have up to ${STORE_PER_USER} apps.`}, cors);
        if (!(await bump(a.d, `st:${today()}:${a.me}`, 5))) return json(429, {error: 'That\'s enough new apps for today.'}, cors);
        id = Array.from(crypto.getRandomValues(new Uint8Array(6)), b => (b % 36).toString(36)).join('');
    }
    // keep uploaded files for devices that are still ticked, and set links
    const files = existing ? storeFiles(existing) : {};
    const gone = [];
    for (const p of Object.keys(files)) {
        if (!platforms.includes(p) || (files[p].link && !links[p]) || (links[p] && !files[p].link)) {
            if (!files[p].link) gone.push(p);
            delete files[p];
        }
    }
    for (const [p, l] of Object.entries(links)) if (platforms.includes(p)) files[p] = {link: l};
    const icon = body.icon;
    if (!existing && !storeImageOk(icon)) return json(400, {error: 'Add an icon for your app.'}, cors);
    if (icon && !storeImageOk(icon)) return json(400, {error: 'The icon isn\'t a picture.'}, cors);
    const stmts = [];
    if (existing) {
        const keepShots = body.keepShots && !shots.length;
        stmts.push(a.d.prepare('UPDATE store_apps SET name = ?, tagline = ?, description = ?, category = ?, platforms = ?, url = ?, files = ?, status = ?, note = NULL, shots = ?, version = version + 1, updated = ? WHERE id = ?')
            .bind(name, tagline, description, category, platforms.join(','), url, JSON.stringify(files), 'pending', keepShots ? existing.shots : shots.length, now, id));
        if (!keepShots) stmts.push(a.d.prepare('DELETE FROM store_images WHERE app = ? AND n > 0').bind(id));
    } else {
        stmts.push(a.d.prepare('INSERT INTO store_apps (id, owner, name, tagline, description, category, platforms, url, files, status, shots, created, updated) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
            .bind(id, a.me, name, tagline, description, category, platforms.join(','), url, JSON.stringify(files), 'pending', shots.length, now, now));
    }
    if (icon) stmts.push(a.d.prepare('INSERT OR REPLACE INTO store_images (app, n, data) VALUES (?, 0, ?)').bind(id, icon));
    shots.forEach((s, i) => stmts.push(a.d.prepare('INSERT OR REPLACE INTO store_images (app, n, data) VALUES (?, ?, ?)').bind(id, i + 1, s)));
    await a.d.batch(stmts);
    await Promise.all(gone.map(p => env.DUO_KV.delete(`storefile:${id}:${p}`)));
    return json(200, {ok: true, id, message: 'Sent! The owner will check your app, then it shows up in the Web Store.'}, cors);
};

// POST /store/file?id=&platform=&name=  body: the program file itself
const handleStoreFile = async (request, env, cors, url) => {
    const a = await needAccount(request, env, cors);
    if (a.error) return a.error;
    const id = url.searchParams.get('id') || '', p = url.searchParams.get('platform') || '';
    const name = safeFileName(url.searchParams.get('name'));
    const row = await a.d.prepare('SELECT * FROM store_apps WHERE id = ?').bind(id).first();
    if (!row || row.owner !== a.me) return json(403, {error: 'That isn\'t your app.'}, cors);
    const types = STORE_FILE_TYPES[p];
    if (!types) return json(400, {error: 'That device uses a link, not a file.'}, cors);
    const kind = fileKind(name);
    if (!types.includes(kind)) return json(400, {error: `For ${p}, send a ${types.join(', ')} file.`}, cors);
    if (+(request.headers.get('content-length') || 0) > STORE_FILE_MAX) return json(413, {error: 'That file is bigger than 25 MB. Put it on GitHub Releases or itch.io and add a link instead.'}, cors);
    if (!(await bump(a.d, `sf:${today()}:${a.me}`, 20))) return json(429, {error: 'That\'s enough uploads for today.'}, cors);
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (!bytes.length) return json(400, {error: 'That file is empty.'}, cors);
    if (bytes.length > STORE_FILE_MAX) return json(413, {error: 'That file is bigger than 25 MB. Put it on GitHub Releases or itch.io and add a link instead.'}, cors);
    if (!fileLooksRight(kind, bytes)) return json(400, {error: `That doesn't look like a real ${kind} file.`}, cors);
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b => b.toString(16).padStart(2, '0')).join('');
    await env.DUO_KV.put(`storefile:${id}:${p}`, bytes, {metadata: {name, size: bytes.length, sha256: hash}});
    const files = storeFiles(row);
    files[p] = {name, size: bytes.length, sha256: hash};
    const platforms = (row.platforms || '').split(',').filter(Boolean);
    if (!platforms.includes(p)) platforms.push(p);
    // a new file needs checking again
    await a.d.prepare('UPDATE store_apps SET files = ?, platforms = ?, status = ?, note = NULL, version = version + 1, updated = ? WHERE id = ?')
        .bind(JSON.stringify(files), platforms.join(','), 'pending', Date.now(), id).run();
    return json(200, {ok: true, name, size: bytes.length, sha256: hash}, cors);
};

// GET /store/dl/<id>/<platform>: anyone once approved; before that, only the maker and the owner
const handleStoreDownload = async (request, env, cors, id, p) => {
    const d = await extraDb(env);
    if (!d) return json(404, {error: 'Not found'}, cors);
    const row = await d.prepare('SELECT * FROM store_apps WHERE id = ?').bind(id).first();
    if (!row) return json(404, {error: 'Not found'}, cors);
    if (row.status !== 'approved' && !isOwner(request, env)) {
        const user = await sessionUser(request, env);
        if (!user || lc(user.login) !== row.owner) return json(403, {error: 'This app hasn\'t been checked yet.'}, cors);
    }
    const {value, metadata} = await env.DUO_KV.getWithMetadata(`storefile:${id}:${p}`, {type: 'arrayBuffer'});
    if (!value) return json(404, {error: 'That file isn\'t here any more.'}, cors);
    return new Response(value, {headers: {
        ...cors,
        'content-type': 'application/octet-stream',
        'content-disposition': `attachment; filename="${safeFileName(metadata && metadata.name)}"`,
        'x-content-type-options': 'nosniff',
        'cache-control': row.status === 'approved' ? 'public, max-age=3600' : 'no-store'
    }});
};

const handleStoreDelete = async (request, env, cors) => {
    const a = await needAccount(request, env, cors);
    if (a.error) return a.error;
    let body;
    try { body = await request.json(); } catch (e) { return json(400, {error: 'Bad request'}, cors); }
    const row = await a.d.prepare('SELECT owner FROM store_apps WHERE id = ?').bind(String(body.id || '')).first();
    if (!row || row.owner !== a.me) return json(403, {error: 'That isn\'t your app.'}, cors);
    await Promise.all(Object.keys(STORE_FILE_TYPES).map(p => env.DUO_KV.delete(`storefile:${String(body.id)}:${p}`)));
    await a.d.batch(['store_apps WHERE id', 'store_images WHERE app', 'store_ratings WHERE app', 'store_reports WHERE app']
        .map(t => a.d.prepare(`DELETE FROM ${t} = ?`).bind(String(body.id))));
    return json(200, {ok: true}, cors);
};

const handleStoreRate = async (request, env, cors) => {
    const a = await needAccount(request, env, cors);
    if (a.error) return a.error;
    let body;
    try { body = await request.json(); } catch (e) { return json(400, {error: 'Bad request'}, cors); }
    const stars = parseInt(body.stars, 10);
    if (!(stars >= 1 && stars <= 5)) return json(400, {error: 'Pick 1 to 5 stars.'}, cors);
    const row = await a.d.prepare('SELECT owner FROM store_apps WHERE id = ? AND status = ?').bind(String(body.id || ''), 'approved').first();
    if (!row) return json(404, {error: 'App not found.'}, cors);
    if (row.owner === a.me) return json(400, {error: 'You can\'t rate your own app.'}, cors);
    await a.d.prepare('INSERT INTO store_ratings (app, login, stars) VALUES (?, ?, ?) ON CONFLICT(app, login) DO UPDATE SET stars = excluded.stars').bind(String(body.id), a.me, stars).run();
    const r = (await storeRatings(a.d, [String(body.id)]))[String(body.id)];
    return json(200, {ok: true, stars: Math.round(r.avg * 10) / 10, votes: r.n}, cors);
};

const handleStoreReport = async (request, env, cors) => {
    const a = await needAccount(request, env, cors);
    if (a.error) return a.error;
    let body;
    try { body = await request.json(); } catch (e) { return json(400, {error: 'Bad request'}, cors); }
    if (!(await bump(a.d, `rp:${today()}:${a.me}`, 10))) return json(429, {error: 'Thanks, that\'s enough reports for today.'}, cors);
    await a.d.prepare('INSERT INTO store_reports (app, login, reason, created) VALUES (?, ?, ?, ?)').bind(String(body.id || '').slice(0, 20), a.me, cleanText(body.reason, 300), Date.now()).run();
    return json(200, {ok: true, message: 'Thanks for telling us. The owner will check it.'}, cors);
};

const handleStoreOwner = async (request, env, cors, base) => {
    if (!isOwner(request, env)) return json(403, {error: 'Owner only.'}, cors);
    const d = await extraDb(env);
    if (!d) return json(503, {error: 'No SH_DB database.'}, cors);
    let body = {};
    try { body = await request.json(); } catch (e) { /* list */ }
    const id = String(body.id || '');
    const appRow = id ? await d.prepare('SELECT owner, name FROM store_apps WHERE id = ?').bind(id).first() : null;
    if (body.action === 'approve' && id) {
        await d.prepare('UPDATE store_apps SET status = ?, note = NULL WHERE id = ?').bind('approved', id).run();
        if (appRow) {
            await notify(env, appRow.owner, `app:${id}`, `🎉 "${appRow.name}" is now in the Web Store!`, 'store.html#community');
            await award(env, appRow.owner, 'app-maker');
        }
    }
    if (body.action === 'reject' && id) {
        await d.prepare('UPDATE store_apps SET status = ?, note = ? WHERE id = ?').bind('rejected', cleanText(body.note, 300), id).run();
        if (appRow) await notify(env, appRow.owner, `app:${id}`, `The owner said no to "${appRow.name}" for now. Open Your apps to see why.`, 'store-submit.html');
    }
    if (body.action === 'remove' && id) {
        await Promise.all(Object.keys(STORE_FILE_TYPES).map(p => env.DUO_KV.delete(`storefile:${id}:${p}`)));
        await d.batch(['store_apps WHERE id', 'store_images WHERE app', 'store_ratings WHERE app', 'store_reports WHERE app'].map(t => d.prepare(`DELETE FROM ${t} = ?`).bind(id)));
    }
    if (body.action === 'dismiss' && body.report) await d.prepare('DELETE FROM store_reports WHERE id = ?').bind(parseInt(body.report, 10) || 0).run();
    const pending = (await d.prepare('SELECT * FROM store_apps WHERE status = ? ORDER BY updated LIMIT 100').bind('pending').all()).results || [];
    const reports = (await d.prepare('SELECT r.id, r.app, r.login, r.reason, r.created, a.name FROM store_reports r LEFT JOIN store_apps a ON a.id = r.app ORDER BY r.created DESC LIMIT 100').all()).results || [];
    const feedback = (await d.prepare('SELECT login, course, question, note, created FROM ws_feedback ORDER BY id DESC LIMIT 50').all()).results || [];
    return json(200, {pending: pending.map(r => storeCard(r, base)), reports, feedback}, cors);
};


// ---------------------------------------------------------------- who's online
// Each open Stick Hubs page sends a heartbeat about once a minute. Someone counts as online for 2.5 minutes after it.

const ONLINE_MS = 150000;
const ACTIVITIES = {
    'online': 'Online',
    'hub': 'Browsing the Game Hub',
    'forum': 'In the forum',
    'community': 'In the community',
    'youtube': 'Watching videos',
    'store': 'In the Web Store',
    'books': 'Reading books',
    'swiss': 'Searching with Swiss',
    'bluepixel': 'Making something in BluePixel',
    'iccup': 'Reading about DotA',
    'leaderboards': 'Checking the leaderboards',
    'profile': 'Looking at profiles',
    'stick-legions': 'Playing Stick Legions',
    'league': 'Playing League of Nations',
    'hollow': 'Playing Hollow Manor',
    'battle-chess': 'Playing Battle Chess',
    'sort-it': 'Playing Sort It!',
    'age-of-war': 'Playing Age of War',
    'zombie-survival': 'Playing Zombie Survival',
    'eagle-storm': 'Playing Eagle Storm',
    'physics': 'Playing with physics',
    'game': 'Playing a game'
};
let presenceReady = null;
const presenceDb = env => {
    if (!env.SH_DB) return null;
    if (!presenceReady) {
        presenceReady = db(env).then(() => env.SH_DB.batch([
            'CREATE TABLE IF NOT EXISTS presence (login TEXT PRIMARY KEY, at INTEGER NOT NULL, activity TEXT NOT NULL, hidden INTEGER NOT NULL DEFAULT 0, card TEXT NOT NULL)',
            'CREATE INDEX IF NOT EXISTS presence_at ON presence (at)'
        ].map(sql => env.SH_DB.prepare(sql)))).catch(e => {
            presenceReady = null;
            throw e;
        });
    }
    return presenceReady.then(() => env.SH_DB);
};

const handlePresence = async (request, env, cors, base) => {
    const user = await sessionUser(request, env);
    if (!user) return json(401, {error: 'Sign in with GitHub first.'}, cors);
    const d = await presenceDb(env);
    if (!d) return json(503, {error: 'This isn\'t switched on yet. The owner needs to add the SH_DB database.'}, cors);
    const body = await readBody(request);
    const me = lc(user.login);
    if (body.leave) {
        await d.prepare('UPDATE presence SET at = 0 WHERE login = ?').bind(me).run();
        return json(200, {ok: true}, cors);
    }
    const activity = Object.prototype.hasOwnProperty.call(ACTIVITIES, body.activity) ? body.activity : 'online';
    const hidden = body.hidden ? 1 : 0;
    const now = Date.now();
    const row = await d.prepare('SELECT at, activity, hidden FROM presence WHERE login = ?').bind(me).first();
    // skip the database write when nothing changed in the last 50 seconds
    if (!row || now - row.at > 50000 || row.activity !== activity || row.hidden !== hidden) {
        await d.prepare('INSERT INTO presence (login, at, activity, hidden, card) VALUES (?, ?, ?, ?, ?) ON CONFLICT(login) DO UPDATE SET at = excluded.at, activity = excluded.activity, hidden = excluded.hidden, card = excluded.card')
            .bind(me, now, activity, hidden, JSON.stringify(friendCard(user, base))).run();
    }
    return json(200, {ok: true}, cors);
};

const handleOnlineCount = async (env, cors) => {
    const d = await presenceDb(env);
    if (!d) return json(200, {count: 0}, cors);
    const r = await d.prepare('SELECT COUNT(*) AS n FROM presence WHERE at > ? AND hidden = 0').bind(Date.now() - ONLINE_MS).first();
    return json(200, {count: r.n}, cors);
};

const handleOnline = async (request, env, cors) => {
    const d = await presenceDb(env);
    if (!d) return json(200, {count: 0, people: []}, cors);
    const since = Date.now() - ONLINE_MS;
    const user = await sessionUser(request, env);
    const count = (await d.prepare('SELECT COUNT(*) AS n FROM presence WHERE at > ? AND hidden = 0').bind(since).first()).n;
    // only signed-in people see the names
    if (!user) return json(200, {count, people: null}, cors);
    const me = lc(user.login);
    const blocked = new Set(((await d.prepare('SELECT who, blocked FROM blocks WHERE who = ? OR blocked = ?').bind(me, me).all()).results || [])
        .map(r => (r.who === me ? r.blocked : r.who)));
    const friends = new Set(((await d.prepare('SELECT a, b FROM friends WHERE (a = ? OR b = ?) AND status = \'friends\'').bind(me, me).all()).results || [])
        .map(r => (r.a === me ? r.b : r.a)));
    const rows = (await d.prepare('SELECT login, at, activity, hidden, card FROM presence WHERE at > ? AND (hidden = 0 OR login = ?) ORDER BY at DESC LIMIT 200').bind(since, me).all()).results || [];
    const people = [];
    for (const r of rows) {
        if (blocked.has(r.login)) continue;
        let card = {};
        try { card = JSON.parse(r.card); } catch (e) { /* skip */ }
        people.push({...card, activity: ACTIVITIES[r.activity] || 'Online', at: r.at, friend: friends.has(r.login), me: r.login === me, hidden: !!r.hidden});
    }
    people.sort((a, b) => (b.me - a.me) || (b.friend - a.friend) || (b.at - a.at));
    return json(200, {count, people}, cors);
};

// ---------------------------------------------------------------- router

export default {
    async fetch (request, env) {
        try {
            return await route(request, env);
        } catch (e) {
            console.log('error', e && e.stack || e);
            return json(500, {error: 'Server error: ' + (e && e.message || e)}, corsHeaders(request.headers.get('Origin') || ''));
        }
    },

    // Cron Trigger (Settings > Triggers > Cron, for example every 2 minutes): SwissBot reads a few pages.
    async scheduled (event, env, ctx) {
        // only every 10 minutes, whatever the cron says, so the free database limit is never used up
        if (Math.floor((event.scheduledTime || Date.now()) / 60000) % 10 >= 2) return;
        ctx.waitUntil(swissCrawl(env).catch(e => console.log('SwissBot', e.message)));
    }
};


// ---------------------------------------------------------------- XP and the Catalog
// XP: 1 for signing in each day, 5 for winning a game (up to 10 wins a day). Spend it in the Catalog
// on looks for Stick Hubs and the Web Store, and add-ons (name colours, profile frames, MX Launcher colours).
const CATALOG = {
    'look-luna': {kind: 'look', name: 'Luna Blue', price: 30},
    'look-olive': {kind: 'look', name: 'Olive Green', price: 30},
    'look-silver': {kind: 'look', name: 'Silver', price: 30},
    'look-royale': {kind: 'look', name: 'Royale', price: 50},
    'look-classic': {kind: 'look', name: 'Classic', price: 50},
    'store-dark': {kind: 'storelook', name: 'Web Store: Dark glass', price: 25},
    'store-luna': {kind: 'storelook', name: 'Web Store: Luna Blue', price: 30},
    'store-classic': {kind: 'storelook', name: 'Web Store: Classic', price: 40},
    'name-gold': {kind: 'name', name: 'Gold name', price: 40},
    'name-rainbow': {kind: 'name', name: 'Rainbow name', price: 100},
    'frame-bronze': {kind: 'frame', name: 'Bronze frame', price: 25},
    'frame-silver': {kind: 'frame', name: 'Silver frame', price: 60},
    'frame-gold': {kind: 'frame', name: 'Gold frame', price: 120},
    'mx-blue': {kind: 'mx', name: 'MX Launcher: Blue', price: 35},
    'mx-black': {kind: 'mx', name: 'MX Launcher: Black', price: 35}
};
const WIN_XP = 5, DAILY_XP = 1, WINS_PER_DAY = 10;
// accounts with endless XP (the Stick Hubs owner): everything in the Catalog is free for them
const XP_UNLIMITED = new Set(['etikij']);
const INFINITE_XP = 999999;
let xpReady = null;
const xpDb = env => {
    if (!env.SH_DB) return null;
    if (!xpReady) {
        xpReady = socialDb(env).then(() => env.SH_DB.batch([
            'CREATE TABLE IF NOT EXISTS xp (login TEXT PRIMARY KEY, xp INTEGER NOT NULL DEFAULT 0, total INTEGER NOT NULL DEFAULT 0, last_daily TEXT, equipped TEXT NOT NULL DEFAULT \'{}\')',
            'CREATE TABLE IF NOT EXISTS xp_owned (login TEXT NOT NULL, item TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (login, item))',
            'CREATE TABLE IF NOT EXISTS xp_wins (login TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (login, day))'
        ].map(sql => env.SH_DB.prepare(sql)))).catch(e => {
            xpReady = null;
            throw e;
        });
    }
    return xpReady.then(() => env.SH_DB);
};
const xpDay = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10); // a new day starts at midnight in Jakarta
const needXp = async (request, env, cors) => {
    const user = await sessionUser(request, env);
    if (!user) return {error: json(401, {error: 'Sign in first.'}, cors)};
    const d = await xpDb(env);
    if (!d) return {error: json(503, {error: 'XP isn\'t switched on yet.'}, cors)};
    const me = lc(user.login);
    let row = await d.prepare('SELECT xp, total, last_daily, equipped FROM xp WHERE login = ?').bind(me).first();
    if (!row) {
        await d.prepare('INSERT OR IGNORE INTO xp (login) VALUES (?)').bind(me).run();
        row = {xp: 0, total: 0, last_daily: null, equipped: '{}'};
    }
    let equipped = {};
    try { equipped = JSON.parse(row.equipped || '{}'); } catch (e) { equipped = {}; }
    return {user, me, d, row, equipped};
};
const xpState = async c => {
    const owned = ((await c.d.prepare('SELECT item FROM xp_owned WHERE login = ?').bind(c.me).all()).results || []).map(r => r.item);
    const wins = await c.d.prepare('SELECT n FROM xp_wins WHERE login = ? AND day = ?').bind(c.me, xpDay()).first();
    const infinite = XP_UNLIMITED.has(c.me);
    return {xp: infinite ? INFINITE_XP : c.row.xp, infinite, total: c.row.total, owned, equipped: c.equipped, dailyClaimed: c.row.last_daily === xpDay(),
        winsToday: wins ? wins.n : 0, winsPerDay: WINS_PER_DAY, winXp: WIN_XP, dailyXp: DAILY_XP, catalog: CATALOG};
};
const handleXp = async (request, env, cors) => {
    const c = await needXp(request, env, cors);
    if (c.error) return c.error;
    return json(200, await xpState(c), cors);
};
const handleXpDaily = async (request, env, cors) => {
    const c = await needXp(request, env, cors);
    if (c.error) return c.error;
    const day = xpDay();
    let got = 0;
    if (c.row.last_daily !== day) {
        await c.d.prepare('UPDATE xp SET xp = xp + ?, total = total + ?, last_daily = ? WHERE login = ? AND (last_daily IS NULL OR last_daily != ?)')
            .bind(DAILY_XP, DAILY_XP, day, c.me, day).run();
        c.row.xp += DAILY_XP; c.row.total += DAILY_XP; c.row.last_daily = day; got = DAILY_XP;
        await c.d.prepare('CREATE TABLE IF NOT EXISTS xp_days (login TEXT NOT NULL, day TEXT NOT NULL, PRIMARY KEY (login, day))').run();
        await c.d.prepare('INSERT OR IGNORE INTO xp_days (login, day) VALUES (?, ?)').bind(c.me, day).run();
        const days = await c.d.prepare('SELECT COUNT(*) AS n FROM xp_days WHERE login = ?').bind(c.me).first();
        if (days.n >= 15) await award(env, c.me, 'regular');
    }
    return json(200, Object.assign({got}, await xpState(c)), cors);
};
const handleXpWin = async (request, env, cors) => {
    const c = await needXp(request, env, cors);
    if (c.error) return c.error;
    const body = await readBody(request);
    const game = cleanText(body.game, 40);
    if (!game) return json(400, {error: 'Which game?'}, cors);
    const day = xpDay();
    const w = await c.d.prepare('SELECT n FROM xp_wins WHERE login = ? AND day = ?').bind(c.me, day).first();
    if (w && w.n >= WINS_PER_DAY) return json(200, Object.assign({got: 0, message: 'You got all your win XP for today. Come back tomorrow!'}, await xpState(c)), cors);
    await c.d.batch([
        c.d.prepare('INSERT INTO xp_wins (login, day, n) VALUES (?, ?, 1) ON CONFLICT(login, day) DO UPDATE SET n = n + 1').bind(c.me, day),
        c.d.prepare('UPDATE xp SET xp = xp + ?, total = total + ? WHERE login = ?').bind(WIN_XP, WIN_XP, c.me)
    ]);
    c.row.xp += WIN_XP; c.row.total += WIN_XP;
    if (Math.random() < 0.05) await c.d.prepare('DELETE FROM xp_wins WHERE day < ?').bind(day).run();
    return json(200, Object.assign({got: WIN_XP}, await xpState(c)), cors);
};
const handleCatalogBuy = async (request, env, cors) => {
    const c = await needXp(request, env, cors);
    if (c.error) return c.error;
    const body = await readBody(request);
    const item = CATALOG[body.item] ? body.item : null;
    if (!item) return json(400, {error: 'That isn\'t in the Catalog.'}, cors);
    if (await c.d.prepare('SELECT 1 FROM xp_owned WHERE login = ? AND item = ?').bind(c.me, item).first()) return json(200, Object.assign({message: 'You already have it.'}, await xpState(c)), cors);
    const price = CATALOG[item].price;
    if (!XP_UNLIMITED.has(c.me)) {
        const r = await c.d.prepare('UPDATE xp SET xp = xp - ? WHERE login = ? AND xp >= ?').bind(price, c.me, price).run();
        if (!r.meta || !r.meta.changes) return json(400, {error: 'You need ' + price + ' XP for that.'}, cors);
        c.row.xp -= price;
    }
    await c.d.prepare('INSERT OR IGNORE INTO xp_owned (login, item, created) VALUES (?, ?, ?)').bind(c.me, item, Date.now()).run();
    c.equipped[CATALOG[item].kind] = item; // wear it straight away
    await c.d.prepare('UPDATE xp SET equipped = ? WHERE login = ?').bind(JSON.stringify(c.equipped), c.me).run();
    return json(200, Object.assign({message: 'You got ' + CATALOG[item].name + '!'}, await xpState(c)), cors);
};
const handleCatalogEquip = async (request, env, cors) => {
    const c = await needXp(request, env, cors);
    if (c.error) return c.error;
    const body = await readBody(request);
    const kinds = ['look', 'storelook', 'name', 'frame', 'mx'];
    const kind = kinds.indexOf(body.kind) >= 0 ? body.kind : null;
    if (!kind) return json(400, {error: 'Pick what to change.'}, cors);
    if (body.item) {
        if (!CATALOG[body.item] || CATALOG[body.item].kind !== kind) return json(400, {error: 'That doesn\'t go there.'}, cors);
        if (!await c.d.prepare('SELECT 1 FROM xp_owned WHERE login = ? AND item = ?').bind(c.me, body.item).first()) return json(400, {error: 'Get it in the Catalog first.'}, cors);
        c.equipped[kind] = body.item;
    } else delete c.equipped[kind];
    await c.d.prepare('UPDATE xp SET equipped = ? WHERE login = ?').bind(JSON.stringify(c.equipped), c.me).run();
    return json(200, await xpState(c), cors);
};
// what other people see: name colour and profile frame
const handleXpPublic = async (env, cors, url) => {
    const d = await xpDb(env);
    if (!d) return json(200, {people: {}}, cors);
    const logins = String(url.searchParams.get('logins') || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean).slice(0, 50);
    if (!logins.length) return json(200, {people: {}}, cors);
    const rows = (await d.prepare('SELECT login, total, equipped FROM xp WHERE login IN (' + logins.map(() => '?').join(',') + ')').bind(...logins).all()).results || [];
    const people = {};
    for (const r of rows) {
        let e = {};
        try { e = JSON.parse(r.equipped || '{}'); } catch (err) { e = {}; }
        people[r.login] = {name: e.name || null, frame: e.frame || null, total: r.total};
    }
    return json(200, {people}, cors);
};

// ---------------------------------------------------------------- sign in an app (MX Launcher) with a code
// The app shows a code; you approve it on Stick Hubs while signed in; the app gets its own sign-in.
const LINK_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const handleLinkStart = async (request, env, cors) => {
    let code = '';
    const bytes = crypto.getRandomValues(new Uint8Array(6));
    for (const b of bytes) code += LINK_LETTERS[b % LINK_LETTERS.length];
    const poll = randomId(32);
    const body = await readBody(request);
    const app = cleanText(body.app, 30) || 'an app';
    await env.DUO_KV.put(`link:${code}`, JSON.stringify({poll, app, created: Date.now()}), {expirationTtl: 600});
    return json(200, {code, poll, expires: 600}, cors);
};
const handleLinkInfo = async (env, cors, url) => {
    const code = String(url.searchParams.get('code') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    const v = code && await env.DUO_KV.get(`link:${code}`);
    if (!v) return json(404, {error: 'That code is old or wrong. Get a new one from the app.'}, cors);
    const o = JSON.parse(v);
    return json(200, {code, app: o.app}, cors);
};
const handleLinkApprove = async (request, env, cors) => {
    const user = await sessionUser(request, env);
    if (!user) return json(401, {error: 'Sign in first.'}, cors);
    const body = await readBody(request);
    const code = String(body.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    const v = code && await env.DUO_KV.get(`link:${code}`);
    if (!v) return json(404, {error: 'That code is old or wrong. Get a new one from the app.'}, cors);
    const o = JSON.parse(v);
    const token = randomId(40);
    await Promise.all([
        env.DUO_KV.put(`sess:${await sha256(token)}`, user.id, {expirationTtl: SESSION_DAYS * 24 * 60 * 60}),
        env.DUO_KV.put(`linkp:${o.poll}`, JSON.stringify({token, login: user.login, name: user.displayName || user.login, avatar: user.githubAvatar || ''}), {expirationTtl: 300}),
        env.DUO_KV.delete(`link:${code}`)
    ]);
    return json(200, {ok: true, app: o.app}, cors);
};
const handleLinkPoll = async (request, env, cors) => {
    const body = await readBody(request);
    const poll = String(body.poll || '');
    if (!/^[a-z0-9]{20,80}$/i.test(poll)) return json(400, {error: 'Bad request.'}, cors);
    const v = await env.DUO_KV.get(`linkp:${poll}`);
    if (!v) return json(200, {waiting: true}, cors);
    await env.DUO_KV.delete(`linkp:${poll}`);
    const o = JSON.parse(v);
    return json(200, {session: o.token, login: o.login, name: o.name, avatar: o.avatar}, cors);
};


// ------------------------------------------------------------ Age (asked once, the first time you sign in)
// Only the birth year and month are kept. Under 13 can't see Twitch (Twitch is 13+).
const ageInfo = user => {
    if (!user.bornYM) return {set: false};
    const [y, m] = user.bornYM.split('-').map(Number);
    const now = new Date(Date.now() + 7 * 3600 * 1000);
    let years = now.getUTCFullYear() - y;
    if (now.getUTCMonth() + 1 < m) years--;
    return {set: true, years, teen: years >= 13};
};
const handleMeAge = async (request, env, cors) => {
    const user = await sessionUser(request, env);
    if (!user) return json(401, {error: 'Please sign in again.'}, cors);
    if (user.bornYM && !isOwner(request, env)) return json(400, {error: 'Your age is already saved. Ask the Stick Hubs owner if it\'s wrong.'}, cors);
    const body = await readBody(request);
    const y = parseInt(body && body.year, 10), m = parseInt(body && body.month, 10);
    const thisYear = new Date().getUTCFullYear();
    if (!(y >= thisYear - 100 && y <= thisYear - 3) || !(m >= 1 && m <= 12)) return json(400, {error: 'Please pick the month and year you were born.'}, cors);
    const next = {...user, bornYM: `${y}-${String(m).padStart(2, '0')}`};
    await env.DUO_KV.put(`user:${user.id}`, JSON.stringify(next));
    return json(200, {age: ageInfo(next)}, cors);
};

// ------------------------------------------------------------ Schwätzli: the Stick Hubs social wall (like Pinterest)
// Pictures and videos are posted by link (nothing is uploaded). A robot (Workers AI) looks at every picture and
// video thumbnail first: only pictures it is sure are fine for kids get posted. Two reports hide a post or comment.
const SZ_POSTS_PER_DAY = 20, SZ_COMMENTS_PER_DAY = 80;
let szReady = null;
const szDb = env => {
    if (!env.SH_DB) return null;
    if (!szReady) {
        szReady = socialDb(env).then(() => env.SH_DB.batch([
            'CREATE TABLE IF NOT EXISTS sz_posts (id TEXT PRIMARY KEY, login TEXT NOT NULL, name TEXT, kind TEXT NOT NULL, url TEXT, thumb TEXT, title TEXT, body TEXT, created INTEGER NOT NULL, likes INTEGER NOT NULL DEFAULT 0, comments INTEGER NOT NULL DEFAULT 0, reports INTEGER NOT NULL DEFAULT 0, hidden INTEGER NOT NULL DEFAULT 0)',
            'CREATE INDEX IF NOT EXISTS sz_posts_new ON sz_posts (hidden, created)',
            'CREATE INDEX IF NOT EXISTS sz_posts_by ON sz_posts (login, created)',
            'CREATE TABLE IF NOT EXISTS sz_likes (post TEXT NOT NULL, login TEXT NOT NULL, PRIMARY KEY (post, login))',
            'CREATE TABLE IF NOT EXISTS sz_comments (id TEXT PRIMARY KEY, post TEXT NOT NULL, login TEXT NOT NULL, name TEXT, body TEXT NOT NULL, created INTEGER NOT NULL, reports INTEGER NOT NULL DEFAULT 0, hidden INTEGER NOT NULL DEFAULT 0)',
            'CREATE INDEX IF NOT EXISTS sz_comments_post ON sz_comments (post, created)',
            'CREATE TABLE IF NOT EXISTS sz_boards (id TEXT PRIMARY KEY, login TEXT NOT NULL, name TEXT NOT NULL, created INTEGER NOT NULL)',
            'CREATE TABLE IF NOT EXISTS sz_saves (board TEXT NOT NULL, post TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (board, post))',
            'CREATE TABLE IF NOT EXISTS sz_reports (target TEXT NOT NULL, login TEXT NOT NULL, PRIMARY KEY (target, login))'
        ].map(sql => env.SH_DB.prepare(sql))))
            // 13+ posts: added later, so older databases get the column here (it fails harmlessly once it exists)
            .then(() => env.SH_DB.prepare('ALTER TABLE sz_posts ADD COLUMN teen INTEGER NOT NULL DEFAULT 0').run().catch(() => null))
            .catch(e => {
                szReady = null;
                throw e;
            });
    }
    return szReady.then(() => env.SH_DB);
};
const szNeed = async (request, env, cors) => {
    const user = await sessionUser(request, env);
    if (!user) return {error: json(401, {error: 'Sign in to use Schwätzli.'}, cors)};
    const d = await szDb(env);
    if (!d) return {error: json(503, {error: 'Schwätzli isn\'t switched on yet.'}, cors)};
    return {user, d, me: lc(user.login)};
};
// Posts marked 13+ are only for signed-in people who are 13 or older
const szTeenOk = user => !!(user && ageInfo(user).teen);
const szCanSee = (post, user) => !post.teen || szTeenOk(user);
const szBad = text => {
    BAD_WORDS.lastIndex = 0;
    return BAD_WORDS.test(String(text || ''));
};
// In 13+ posts bad words don't stop the post: they're starred out (f***)
const szStars = text => String(text || '').replace(BAD_WORDS, w => w[0] + '*'.repeat(w.length - 1));

// Fetch a picture (https only, a real picture, at most 4 MB).
const szFetchImage = async url => {
    let u;
    try { u = new URL(url); } catch (e) { return {error: 'That isn\'t a link.'}; }
    if (u.protocol !== 'https:' || u.username || u.password) return {error: 'Use a link that starts with https://'};
    if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|\[)/i.test(u.hostname)) return {error: 'That link can\'t be used.'};
    let r;
    try {
        r = await fetch(u.toString(), {headers: {'user-agent': 'StickHubsSchwatzli/1.0 (+https://stick-hubs.github.io/schwatzli.html)', accept: 'image/*'}, redirect: 'follow', cf: {cacheTtl: 300}});
    } catch (e) {
        return {error: 'Schwätzli couldn\'t open that link.'};
    }
    if (!r.ok) return {error: 'Schwätzli couldn\'t open that picture (error ' + r.status + ').'};
    const type = (r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!/^image\/(jpeg|png|gif|webp)$/.test(type)) return {error: 'That link isn\'t a picture. Right-click the picture and pick "Copy image address".'};
    const buf = new Uint8Array(await r.arrayBuffer());
    if (buf.length > 4 * 1024 * 1024) return {error: 'That picture is too big (over 4 MB).'};
    if (buf.length < 500) return {error: 'That picture is too small.'};
    return {bytes: buf, type, url: r.url || u.toString()};
};

// The robot: a picture model says whether a picture is fine for kids. If it isn't sure, or isn't working, the answer is no.
// The robot's rules. Cartoons, stick figure animation and video games may show action (fights, swords, explosions)
// as long as there's no blood. 13+ posts may also be a bit scary. Nudity, sex, gore, drugs and hate are never allowed.
const SZ_ROBOT_KIDS = 'You check pictures for a website for children aged 8 to 14. Reply with exactly one word: SAFE or UNSAFE. ' +
    'Cartoons, animation, stick figure animation and video game pictures are SAFE even when they show action like fighting, ' +
    'swords, cartoon guns or explosions, as long as there is no blood or injuries. ' +
    'Reply UNSAFE if it shows: nudity or underwear, sexual content, kissing, blood, injuries or gore, real weapons or real violence, ' +
    'drugs, alcohol, smoking or vaping, gambling, horror or disturbing things, hateful or extremist symbols, rude gestures, bad words, ' +
    'or personal information such as a phone number, an address or a school name. Otherwise reply SAFE.';
const SZ_ROBOT_TEEN = 'You check pictures for a website for teenagers aged 13 and older. Reply with exactly one word: SAFE or UNSAFE. ' +
    'Cartoons, animation, stick figure animation, video games, action, fighting, cartoon or toy weapons and mildly scary things are SAFE. ' +
    'Reply UNSAFE if it shows: nudity or underwear, sexual content, gore, real blood or real injuries, real weapons pointed at people, ' +
    'drugs, alcohol, smoking or vaping, gambling, hateful or extremist symbols, rude gestures, bad words, ' +
    'or personal information such as a phone number, an address or a school name. Otherwise reply SAFE.';
const SZ_VISION = ['@cf/meta/llama-4-scout-17b-16e-instruct', '@cf/mistralai/mistral-small-3.1-24b-instruct'];
const szRobot = async (env, bytes, teen) => {
    const SZ_ROBOT_ASK = teen ? SZ_ROBOT_TEEN : SZ_ROBOT_KIDS;
    if (!env.AI) return {ok: false, why: 'The picture-checking robot isn\'t switched on yet.'};
    // The picture goes to the model as a data link. Llama 4 Scout looks first; Mistral Small checks if Scout can't.
    // (LLaVA and the old Llama 3.2 Vision way of sending pictures were retired by Cloudflare.)
    const a = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const mime = a[0] === 0x89 ? 'image/png' : a[0] === 0x47 ? 'image/gif' : a[0] === 0x52 ? 'image/webp' : 'image/jpeg';
    let bin = '';
    for (let i = 0; i < a.length; i += 0x8000) bin += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
    const picture = `data:${mime};base64,${btoa(bin)}`;
    const answer = async () => {
        for (const model of SZ_VISION) {
            try {
                const r = await env.AI.run(model, {messages: [{role: 'user', content: [{type: 'text', text: SZ_ROBOT_ASK}, {type: 'image_url', image_url: {url: picture}}]}], max_tokens: 8});
                const t = aiText(r).trim();
                if (t) return t;
            } catch (e) { /* try the next model */ }
        }
        return '';
    };
    const said = (await answer()).trim().toUpperCase();
    if (!said) return {ok: false, why: 'The picture-checking robot couldn\'t look at that picture. Try another one.'};
    const ok = /^\W*SAFE\b/.test(said) && !/UNSAFE|NOT SAFE/.test(said);
    return {ok, why: ok ? '' : 'Schwätzli\'s robot thinks this picture isn\'t right for Stick Hubs. Try another one.'};
};

const szPostOut = (p, liked) => ({id: p.id, login: p.login, name: p.name || p.login, kind: p.kind, url: p.url, thumb: p.thumb, title: p.title || '', body: p.body || '',
    created: p.created, likes: p.likes, comments: p.comments, liked: !!liked, teen: !!p.teen});

const handleSzFeed = async (request, env, cors, url) => {
    const d = await szDb(env);
    if (!d) return json(503, {error: 'Schwätzli isn\'t switched on yet.'}, cors);
    const user = await sessionUser(request, env);
    const me = user ? lc(user.login) : '';
    const before = parseInt(url.searchParams.get('before') || '0', 10) || 9e15;
    const by = lc(url.searchParams.get('login') || '');
    const board = (url.searchParams.get('board') || '').slice(0, 20);
    const q = cleanText(url.searchParams.get('q') || '', 60);
    // kids (and people who aren't signed in) don't get 13+ posts at all
    const kids = szTeenOk(user) ? '' : ' AND p.teen = 0';
    let rows;
    if (board) {
        rows = (await d.prepare(`SELECT p.* FROM sz_saves s JOIN sz_posts p ON p.id = s.post WHERE s.board = ? AND p.hidden = 0${kids} AND s.created < ? ORDER BY s.created DESC LIMIT 40`).bind(board, before).all()).results || [];
    } else if (by) {
        rows = (await d.prepare(`SELECT p.* FROM sz_posts p WHERE p.login = ? AND p.hidden = 0${kids} AND p.created < ? ORDER BY p.created DESC LIMIT 40`).bind(by, before).all()).results || [];
    } else if (q) {
        const like = '%' + q.replace(/[%_]/g, '') + '%';
        rows = (await d.prepare(`SELECT p.* FROM sz_posts p WHERE p.hidden = 0${kids} AND p.created < ? AND (p.title LIKE ? OR p.body LIKE ? OR p.name LIKE ?) ORDER BY p.created DESC LIMIT 40`).bind(before, like, like, like).all()).results || [];
    } else {
        rows = (await d.prepare(`SELECT p.* FROM sz_posts p WHERE p.hidden = 0${kids} AND p.created < ? ORDER BY p.created DESC LIMIT 40`).bind(before).all()).results || [];
    }
    let liked = new Set();
    if (me && rows.length) {
        const ids = rows.map(r => r.id);
        const got = (await d.prepare(`SELECT post FROM sz_likes WHERE login = ? AND post IN (${ids.map(() => '?').join(',')})`).bind(me, ...ids).all()).results || [];
        liked = new Set(got.map(g => g.post));
    }
    let boardInfo = null;
    if (board) boardInfo = await d.prepare('SELECT id, login, name FROM sz_boards WHERE id = ?').bind(board).first();
    return json(200, {posts: rows.map(p => szPostOut(p, liked.has(p.id))), more: rows.length === 40, board: boardInfo}, cors);
};

const handleSzPost = async (request, env, cors) => {
    const c = await szNeed(request, env, cors);
    if (c.error) return c.error;
    const body = await readBody(request) || {};
    const kind = ['image', 'video', 'text'].includes(body.kind) ? body.kind : null;
    if (!kind) return json(400, {error: 'Pick a picture, a video or words.'}, cors);
    const teen = body.teen ? 1 : 0;
    if (teen && !szTeenOk(c.user)) return json(403, {error: 'Only people 13 and older can make 13+ posts.'}, cors);
    let title = cleanText(body.title, 100), text = String(body.body || '').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').slice(0, 500).trim();
    if (teen) { title = szStars(title); text = szStars(text); }
    else if (szBad(`${title} ${text}`)) return json(400, {error: 'That has a word that isn\'t allowed on Stick Hubs.'}, cors);
    if (kind === 'text' && !text && !title) return json(400, {error: 'Write something first.'}, cors);
    const today = Date.now() - 864e5;
    const n = await c.d.prepare('SELECT COUNT(*) AS n FROM sz_posts WHERE login = ? AND created > ?').bind(c.me, today).first();
    if (n && n.n >= SZ_POSTS_PER_DAY) return json(429, {error: 'That\'s ' + SZ_POSTS_PER_DAY + ' posts today. Come back tomorrow!'}, cors);
    let link = null, thumb = null, finalTitle = title;
    if (kind === 'image') {
        const img = await szFetchImage(String(body.url || ''));
        if (img.error) return json(400, {error: img.error}, cors);
        const robot = await szRobot(env, img.bytes, teen);
        if (!robot.ok) return json(400, {error: robot.why + (!teen && szTeenOk(c.user) ? ' If it\'s fine for older kids, tick "For 13+" and try again.' : ''), robot: true}, cors);
        link = img.url; thumb = img.url;
    } else if (kind === 'video') {
        const id = swissYouTube(String(body.url || '').trim());
        if (!id) return json(400, {error: 'Paste a YouTube video link, like https://www.youtube.com/watch?v=...'}, cors);
        let info = null;
        try {
            const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id));
            if (r.ok) info = await r.json();
        } catch (e) { info = null; }
        if (!info) return json(400, {error: 'That YouTube video can\'t be found, or it can\'t be shown on other websites.'}, cors);
        if (!teen && szBad(`${info.title} ${info.author_name}`)) return json(400, {error: 'That video\'s title has a word that isn\'t allowed on Stick Hubs.' + (szTeenOk(c.user) ? ' If it\'s fine for older kids, tick "For 13+" and try again.' : '')}, cors);
        thumb = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
        const img = await szFetchImage(thumb);
        if (img.error) return json(400, {error: 'Schwätzli couldn\'t check that video\'s picture.'}, cors);
        const robot = await szRobot(env, img.bytes, teen);
        if (!robot.ok) {
            const tip = !teen && szTeenOk(c.user) ? ' If it\'s fine for older kids, tick "For 13+" and try again.' : ' Try another one.';
            return json(400, {error: 'Schwätzli\'s robot thinks this video isn\'t right for Stick Hubs.' + tip, robot: true}, cors);
        }
        link = `https://www.youtube.com/watch?v=${id}`;
        if (!finalTitle) finalTitle = szStars(cleanText(info.title, 100));
    }
    const post = {id: randomId(12), login: c.me, name: c.user.displayName || c.user.login, kind, url: link, thumb, title: finalTitle, body: text, created: Date.now(), teen};
    await c.d.prepare('INSERT INTO sz_posts (id, login, name, kind, url, thumb, title, body, created, teen) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(post.id, post.login, post.name, post.kind, post.url, post.thumb, post.title, post.body, post.created, teen).run();
    const mine = await c.d.prepare('SELECT COUNT(*) AS n FROM sz_posts WHERE login = ?').bind(c.me).first();
    if (mine.n >= 10) await award(env, c.me, 'poster');
    return json(200, {post: szPostOut({...post, likes: 0, comments: 0}, false)}, cors);
};

const handleSzLike = async (request, env, cors) => {
    const c = await szNeed(request, env, cors);
    if (c.error) return c.error;
    const body = await readBody(request) || {};
    const id = String(body.post || '').slice(0, 20);
    const p = await c.d.prepare('SELECT id, teen FROM sz_posts WHERE id = ? AND hidden = 0').bind(id).first();
    if (!p || !szCanSee(p, c.user)) return json(404, {error: 'That post is gone.'}, cors);
    const had = await c.d.prepare('SELECT 1 AS x FROM sz_likes WHERE post = ? AND login = ?').bind(id, c.me).first();
    if (had) await c.d.batch([c.d.prepare('DELETE FROM sz_likes WHERE post = ? AND login = ?').bind(id, c.me), c.d.prepare('UPDATE sz_posts SET likes = MAX(0, likes - 1) WHERE id = ?').bind(id)]);
    else await c.d.batch([c.d.prepare('INSERT OR IGNORE INTO sz_likes (post, login) VALUES (?, ?)').bind(id, c.me), c.d.prepare('UPDATE sz_posts SET likes = likes + 1 WHERE id = ?').bind(id)]);
    const now = await c.d.prepare('SELECT likes FROM sz_posts WHERE id = ?').bind(id).first();
    return json(200, {liked: !had, likes: now ? now.likes : 0}, cors);
};

const handleSzComments = async (request, env, cors, url) => {
    const d = await szDb(env);
    if (!d) return json(503, {error: 'Schwätzli isn\'t switched on yet.'}, cors);
    const id = (url.searchParams.get('post') || '').slice(0, 20);
    const post = await d.prepare('SELECT teen FROM sz_posts WHERE id = ?').bind(id).first();
    if (post && post.teen && !szTeenOk(await sessionUser(request, env))) return json(200, {comments: []}, cors);
    const rows = (await d.prepare('SELECT id, login, name, body, created FROM sz_comments WHERE post = ? AND hidden = 0 ORDER BY created LIMIT 200').bind(id).all()).results || [];
    return json(200, {comments: rows}, cors);
};
const handleSzComment = async (request, env, cors) => {
    const c = await szNeed(request, env, cors);
    if (c.error) return c.error;
    const body = await readBody(request) || {};
    const id = String(body.post || '').slice(0, 20);
    const text = cleanText(body.body, 300);
    if (!text) return json(400, {error: 'Write a comment first.'}, cors);
    if (szBad(text)) return json(400, {error: 'That has a word that isn\'t allowed on Stick Hubs.'}, cors);
    const p = await c.d.prepare('SELECT id, teen FROM sz_posts WHERE id = ? AND hidden = 0').bind(id).first();
    if (!p || !szCanSee(p, c.user)) return json(404, {error: 'That post is gone.'}, cors);
    const n = await c.d.prepare('SELECT COUNT(*) AS n FROM sz_comments WHERE login = ? AND created > ?').bind(c.me, Date.now() - 864e5).first();
    if (n && n.n >= SZ_COMMENTS_PER_DAY) return json(429, {error: 'That\'s a lot of comments today. Come back tomorrow!'}, cors);
    const cm = {id: randomId(12), post: id, login: c.me, name: c.user.displayName || c.user.login, body: text, created: Date.now()};
    await c.d.batch([
        c.d.prepare('INSERT INTO sz_comments (id, post, login, name, body, created) VALUES (?, ?, ?, ?, ?, ?)').bind(cm.id, cm.post, cm.login, cm.name, cm.body, cm.created),
        c.d.prepare('UPDATE sz_posts SET comments = comments + 1 WHERE id = ?').bind(id)
    ]);
    return json(200, {comment: cm}, cors);
};
// Two reports from different people hide a post or comment until the owner looks.
const handleSzReport = async (request, env, cors) => {
    const c = await szNeed(request, env, cors);
    if (c.error) return c.error;
    const body = await readBody(request) || {};
    const isComment = !!body.comment;
    const id = String(body.comment || body.post || '').slice(0, 20);
    const table = isComment ? 'sz_comments' : 'sz_posts';
    const row = await c.d.prepare(`SELECT id, login FROM ${table} WHERE id = ?`).bind(id).first();
    if (!row) return json(404, {error: 'That\'s gone already.'}, cors);
    const r = await c.d.prepare('INSERT OR IGNORE INTO sz_reports (target, login) VALUES (?, ?)').bind(id, c.me).run();
    if (r.meta && r.meta.changes) await c.d.prepare(`UPDATE ${table} SET reports = reports + 1, hidden = CASE WHEN reports + 1 >= 2 THEN 1 ELSE hidden END WHERE id = ?`).bind(id).run();
    return json(200, {ok: true, message: 'Thanks! If two people report it, it gets hidden.'}, cors);
};
const handleSzDelete = async (request, env, cors) => {
    const c = await szNeed(request, env, cors);
    if (c.error) return c.error;
    const body = await readBody(request) || {};
    const id = String(body.post || body.comment || '').slice(0, 20);
    const owner = isOwner(request, env);
    if (body.comment) {
        const cm = await c.d.prepare('SELECT post, login FROM sz_comments WHERE id = ?').bind(id).first();
        if (!cm || (cm.login !== c.me && !owner)) return json(403, {error: 'You can only delete your own comments.'}, cors);
        await c.d.batch([c.d.prepare('DELETE FROM sz_comments WHERE id = ?').bind(id), c.d.prepare('UPDATE sz_posts SET comments = MAX(0, comments - 1) WHERE id = ?').bind(cm.post)]);
        return json(200, {ok: true}, cors);
    }
    const p = await c.d.prepare('SELECT login FROM sz_posts WHERE id = ?').bind(id).first();
    if (!p || (p.login !== c.me && !owner)) return json(403, {error: 'You can only delete your own posts.'}, cors);
    await c.d.batch([
        c.d.prepare('DELETE FROM sz_posts WHERE id = ?').bind(id), c.d.prepare('DELETE FROM sz_likes WHERE post = ?').bind(id),
        c.d.prepare('DELETE FROM sz_comments WHERE post = ?').bind(id), c.d.prepare('DELETE FROM sz_saves WHERE post = ?').bind(id)
    ]);
    return json(200, {ok: true}, cors);
};
// Boards: your own collections of posts (yours or other people's).
const handleSzBoards = async (request, env, cors, url) => {
    const d = await szDb(env);
    if (!d) return json(503, {error: 'Schwätzli isn\'t switched on yet.'}, cors);
    const viewer = await sessionUser(request, env);
    let who = lc(url.searchParams.get('login') || '');
    if (!who) who = viewer ? lc(viewer.login) : '';
    if (!who) return json(200, {boards: []}, cors);
    const kids = szTeenOk(viewer) ? '' : ' AND p.teen = 0';
    const rows = (await d.prepare(`SELECT b.id, b.name, b.login, (SELECT COUNT(*) FROM sz_saves s WHERE s.board = b.id) AS n,
        (SELECT p.thumb FROM sz_saves s JOIN sz_posts p ON p.id = s.post WHERE s.board = b.id AND p.hidden = 0${kids} AND p.thumb IS NOT NULL ORDER BY s.created DESC LIMIT 1) AS cover
        FROM sz_boards b WHERE b.login = ? ORDER BY b.created`).bind(who).all()).results || [];
    return json(200, {boards: rows}, cors);
};
const handleSzBoard = async (request, env, cors) => {
    const c = await szNeed(request, env, cors);
    if (c.error) return c.error;
    const body = await readBody(request) || {};
    if (body.delete) {
        const b = await c.d.prepare('SELECT login FROM sz_boards WHERE id = ?').bind(String(body.delete).slice(0, 20)).first();
        if (!b || b.login !== c.me) return json(403, {error: 'That isn\'t your board.'}, cors);
        await c.d.batch([c.d.prepare('DELETE FROM sz_boards WHERE id = ?').bind(String(body.delete)), c.d.prepare('DELETE FROM sz_saves WHERE board = ?').bind(String(body.delete))]);
        return json(200, {ok: true}, cors);
    }
    const name = cleanText(body.name, 40);
    if (!name) return json(400, {error: 'Give your board a name.'}, cors);
    if (szBad(name)) return json(400, {error: 'That name has a word that isn\'t allowed on Stick Hubs.'}, cors);
    const n = await c.d.prepare('SELECT COUNT(*) AS n FROM sz_boards WHERE login = ?').bind(c.me).first();
    if (n && n.n >= 30) return json(400, {error: 'You have 30 boards already.'}, cors);
    const id = randomId(10);
    await c.d.prepare('INSERT INTO sz_boards (id, login, name, created) VALUES (?, ?, ?, ?)').bind(id, c.me, name, Date.now()).run();
    return json(200, {board: {id, name, login: c.me, n: 0}}, cors);
};
const handleSzSave = async (request, env, cors) => {
    const c = await szNeed(request, env, cors);
    if (c.error) return c.error;
    const body = await readBody(request) || {};
    const board = String(body.board || '').slice(0, 20), post = String(body.post || '').slice(0, 20);
    const b = await c.d.prepare('SELECT login FROM sz_boards WHERE id = ?').bind(board).first();
    if (!b || b.login !== c.me) return json(403, {error: 'That isn\'t your board.'}, cors);
    const sp = await c.d.prepare('SELECT teen FROM sz_posts WHERE id = ?').bind(post).first();
    if (!sp || !szCanSee(sp, c.user)) return json(404, {error: 'That post is gone.'}, cors);
    const had = await c.d.prepare('SELECT 1 AS x FROM sz_saves WHERE board = ? AND post = ?').bind(board, post).first();
    if (had) await c.d.prepare('DELETE FROM sz_saves WHERE board = ? AND post = ?').bind(board, post).run();
    else await c.d.prepare('INSERT OR IGNORE INTO sz_saves (board, post, created) VALUES (?, ?, ?)').bind(board, post, Date.now()).run();
    return json(200, {saved: !had}, cors);
};

// ------------------------------------------------------------ Twitch (13+): live streams, through Twitch's free API
// Needs a free Twitch app: TWITCH_CLIENT_ID (variable) and TWITCH_CLIENT_SECRET (secret) in Cloudflare.
const twitchToken = async env => {
    const cached = await env.DUO_KV.get('twitch:token');
    if (cached) return cached;
    const r = await fetch('https://id.twitch.tv/oauth2/token', {method: 'POST', headers: {'content-type': 'application/x-www-form-urlencoded'},
        body: `client_id=${encodeURIComponent(env.TWITCH_CLIENT_ID)}&client_secret=${encodeURIComponent(env.TWITCH_CLIENT_SECRET)}&grant_type=client_credentials`});
    if (!r.ok) throw new Error('twitch token ' + r.status);
    const t = await r.json();
    await env.DUO_KV.put('twitch:token', t.access_token, {expirationTtl: Math.max(600, Math.min(86400 * 30, (t.expires_in || 3600) - 300))});
    return t.access_token;
};
const twitchApi = async (env, path) => {
    const go = async () => fetch('https://api.twitch.tv/helix/' + path, {headers: {'client-id': env.TWITCH_CLIENT_ID, authorization: 'Bearer ' + await twitchToken(env)}});
    let r = await go();
    if (r.status === 401) { await env.DUO_KV.delete('twitch:token'); r = await go(); }
    if (!r.ok) throw new Error('twitch ' + r.status);
    return r.json();
};
const handleTwitch = async (request, env, cors, url) => {
    const user = await sessionUser(request, env);
    if (!user) return json(401, {error: 'Sign in to watch Twitch.'}, cors);
    const age = ageInfo(user);
    if (!age.set) return json(403, {error: 'Tell Stick Hubs your age first.', needAge: true}, cors);
    if (!age.teen) return json(403, {error: 'Twitch is for people 13 and older.', tooYoung: true}, cors);
    if (!env.TWITCH_CLIENT_ID || !env.TWITCH_CLIENT_SECRET) return json(200, {ready: false, streams: []}, cors);
    const q = cleanText(url.searchParams.get('q') || '', 50);
    if (q && szBad(q)) return json(200, {ready: true, streams: []}, cors);
    // Only streams Twitch hasn't marked mature or given content warnings to, and without bad words in the title.
    const keep = s => !s.is_mature && !(s.content_classification_labels || []).length && !szBad(`${s.title} ${s.user_name} ${s.game_name}`);
    try {
        let streams;
        if (q) {
            const found = await twitchApi(env, 'search/channels?live_only=true&first=40&query=' + encodeURIComponent(q));
            const ids = (found.data || []).slice(0, 40).map(ch => ch.id);
            streams = ids.length ? ((await twitchApi(env, 'streams?first=40&' + ids.map(id => 'user_id=' + id).join('&'))).data || []) : [];
        } else {
            streams = (await twitchApi(env, 'streams?first=60')).data || [];
        }
        const out = streams.filter(keep).slice(0, 36).map(s => ({login: s.user_login, name: s.user_name, title: s.title, game: s.game_name, viewers: s.viewer_count,
            thumb: String(s.thumbnail_url || '').replace('{width}', '440').replace('{height}', '248'), lang: s.language}));
        return json(200, {ready: true, streams: out}, {...cors, 'cache-control': 'private, max-age=60'});
    } catch (e) {
        return json(502, {error: 'Couldn\'t reach Twitch. Try again in a minute.'}, cors);
    }
};

// ---------------------------------------------------------------- Skycloud mail (skyclouds.bitbucket.io)
//
// Email between Stick Hubs accounts: name@skyclouds.bitbucket.io. It can't send to or get mail from Gmail
// or Outlook (that needs a paid domain). To keep it safe for kids:
//   - you can mail your Stick Hubs friends; people 13+ can also mail other people 13+
//   - blocked people can't mail each other, and muted people can't send
//   - links, phone numbers, other apps and bad words are hidden like in chat (13+ to 13+ mail gets f*** instead)
//   - pictures are checked by the robot before they're sent
//   - every send needs the Cloudflare "I am human" check (Turnstile), and there's a speed and daily limit
// Everyone's address starts as their Stick Hubs name. They can change it: the first time is free, then 5 XP.
// Mail is stored by Stick Hubs name (login); addresses are only for showing and for typing in "To".

const MAIL_DOMAIN = 'skyclouds.bitbucket.io';
const MAIL_MAX = 5000;
const MAIL_SUBJECT = 120;
const MAIL_DAILY = 60;
const MAIL_GAP_MS = 8000;
const MAIL_TO_MAX = 30;
const MAIL_FOLDERS = ['inbox', 'sent', 'drafts', 'trash', 'starred'];
const MAIL_SYSTEM = 'Stick Hubs'; // the sender of Stick Hubs news. It has a space, so no account can ever have this name.
const MAIL_RENAME_XP = 5;
const MAIL_PIC_MAX = 400 * 1024; // bytes, after the page shrinks the picture
const MAIL_PICS_DAILY = 20;
let mailReady = null;

const mailDb = env => {
    if (!env.SH_DB) return null;
    if (!mailReady) {
        mailReady = socialDb(env).then(() => env.SH_DB.batch([
            'CREATE TABLE IF NOT EXISTS mail (id TEXT PRIMARY KEY, owner TEXT NOT NULL, folder TEXT NOT NULL, thread TEXT NOT NULL, sender TEXT NOT NULL, rcpt TEXT NOT NULL, subject TEXT NOT NULL, body TEXT NOT NULL, created INTEGER NOT NULL, unread INTEGER NOT NULL DEFAULT 0, starred INTEGER NOT NULL DEFAULT 0, teen INTEGER NOT NULL DEFAULT 0)',
            'CREATE INDEX IF NOT EXISTS mail_box ON mail (owner, folder, created)',
            'CREATE INDEX IF NOT EXISTS mail_thread ON mail (owner, thread)',
            'CREATE INDEX IF NOT EXISTS mail_sent_by ON mail (sender, folder, created)',
            'CREATE TABLE IF NOT EXISTS mail_reports (id TEXT NOT NULL, login TEXT NOT NULL, sender TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (id, login))',
            'CREATE TABLE IF NOT EXISTS mail_alias (login TEXT PRIMARY KEY, alias TEXT NOT NULL UNIQUE, changes INTEGER NOT NULL DEFAULT 0, changed INTEGER NOT NULL)',
            'CREATE TABLE IF NOT EXISTS mail_days (login TEXT NOT NULL, day TEXT NOT NULL, PRIMARY KEY (login, day))',
            'CREATE TABLE IF NOT EXISTS mail_pics (id TEXT PRIMARY KEY, login TEXT NOT NULL, type TEXT NOT NULL, data TEXT NOT NULL, created INTEGER NOT NULL)'
        ].map(sql => env.SH_DB.prepare(sql))))
            // columns added later: older databases get them here (each fails harmlessly once it exists)
            .then(() => Promise.all(['ALTER TABLE mail ADD COLUMN seen INTEGER NOT NULL DEFAULT 0', 'ALTER TABLE mail ADD COLUMN pic TEXT']
                .map(sql => env.SH_DB.prepare(sql).run().catch(() => null))))
            .catch(e => {
                mailReady = null;
                throw e;
            });
    }
    return mailReady.then(() => env.SH_DB);
};

const needMail = async (request, env, cors) => {
    const user = await sessionUser(request, env);
    if (!user) return {error: json(401, {error: 'Sign in with your Stick Hubs account first.'}, cors)};
    const d = await mailDb(env);
    if (!d) return {error: json(503, {error: 'Skycloud isn\'t switched on yet.'}, cors)};
    return {user, me: lc(user.login), d};
};

// "Alex@skyclouds.bitbucket.io, sam; @kai" -> ['alex', 'sam', 'kai']
const mailNames = value => {
    const list = Array.isArray(value) ? value : String(value || '').split(/[\s,;]+/);
    const out = [];
    for (const raw of list) {
        const name = lc(String(raw).trim().replace(/^@/, '').replace(/@skyclouds?(\.bitbucket\.io)?$/i, ''));
        if (name && !out.includes(name)) out.push(name);
    }
    return out;
};

// An address -> the account behind it. A changed address works; the old one stops working.
const mailResolve = async (env, d, name) => {
    name = lc(name);
    if (!/^[a-z0-9-]{1,39}$/.test(name)) return null;
    const a = await d.prepare('SELECT login FROM mail_alias WHERE alias = ?').bind(name).first();
    if (a) {
        const u = await userByLogin(env, a.login);
        return u ? {login: lc(a.login), user: u} : null;
    }
    if (await d.prepare('SELECT 1 FROM mail_alias WHERE login = ?').bind(name).first()) return null; // they changed it
    const u = await userByLogin(env, name);
    return u ? {login: name, user: u} : null;
};

// Stick Hubs names -> their addresses (without @skyclouds.bitbucket.io)
const mailAddrs = async (d, logins) => {
    const list = [...new Set(logins.filter(l => l && l !== MAIL_SYSTEM))].slice(0, 200);
    const out = {};
    for (const l of list) out[l] = l;
    for (let i = 0; i < list.length; i += 50) {
        const part = list.slice(i, i + 50);
        const rows = (await d.prepare(`SELECT login, alias FROM mail_alias WHERE login IN (${part.map(() => '?').join(',')})`).bind(...part).all()).results || [];
        for (const r of rows) out[r.login] = r.alias;
    }
    return out;
};

const mailOkLink = m => /^(https?:\/\/)?(stick-hubs\.github\.io|skyclouds\.bitbucket\.io)(\/|$)/i.test(m);

// Like chat's filter, but keeps line breaks and lets Skycloud addresses and Stick Hubs links through.
const mailFilter = (text, max, teen) => {
    let hidden = false;
    const hide = m => {
        hidden = true;
        return '#'.repeat(Math.max(4, Math.min(m.length, 12)));
    };
    const lines = String(text || '').replace(/\r/g, '').slice(0, max).split('\n').map(line => {
        let out = line.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ' ').replace(/[ \t]+/g, ' ').trimEnd();
        out = out.replace(LINKS, m => (mailOkLink(m) || /@skyclouds\.bitbucket\.io[.,!?;:)]*$/i.test(m) ? m : hide(m)));
        out = out.replace(EMAILS, m => (/@skyclouds\.bitbucket\.io[.,!?;:)]*$/i.test(m) ? m : hide(m)));
        out = out.replace(NUMBERS, hide).replace(OFF_SITE, hide);
        out = teen ? szStars(out) : out.replace(BAD_WORDS, hide);
        return out;
    });
    return {text: lines.join('\n').replace(/\n{4,}/g, '\n\n\n').trim(), hidden};
};

// Can `me` send mail to `other`? Returns null if yes, or the reason why not.
const mailWhyNot = async (d, meUser, me, other, otherUser, typed) => {
    if (!otherUser) return `There's no Skycloud address ${typed || other}@${MAIL_DOMAIN}.`;
    if (other === me) return null;
    if (await blockedEither(d, me, other)) return `You can't mail ${typed || other}.`;
    if (await areFriends(d, me, other)) return null;
    if (szTeenOk(meUser) && szTeenOk(otherUser)) return null;
    return `You can mail your Stick Hubs friends. Add ${other} as a friend first.`;
};

const turnstileOk = async (env, token, ip) => {
    if (!env.TURNSTILE_SECRET) return true;
    if (!token || typeof token !== 'string') return false;
    const form = new FormData();
    form.append('secret', env.TURNSTILE_SECRET);
    form.append('response', token.slice(0, 2048));
    if (ip) form.append('remoteip', ip);
    try {
        const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {method: 'POST', body: form});
        const j = await r.json();
        return !!j.success;
    } catch (e) {
        return false;
    }
};

// Stick Hubs news (badges, XP, friend requests) arrives in the inbox as email from "Stick Hubs"
const mailSystem = async (env, login, subject, body) => {
    try {
        const d = await mailDb(env);
        if (!d || !login) return;
        await d.prepare('INSERT INTO mail (id, owner, folder, thread, sender, rcpt, subject, body, created, unread) VALUES (?, ?, \'inbox\', ?, ?, ?, ?, ?, ?, 1)')
            .bind(randomId(12), lc(login), randomId(12), MAIL_SYSTEM, lc(login), String(subject).slice(0, MAIL_SUBJECT), String(body).slice(0, MAIL_MAX), Date.now()).run();
    } catch (e) {
        console.log('mailSystem', e.message);
    }
};

// the mail as the page sees it: addresses instead of Stick Hubs names
const mailRow = (r, addrs) => {
    const a = x => (x === MAIL_SYSTEM ? x : (addrs && addrs[x]) || x);
    const to = r.rcpt ? r.rcpt.split(',') : [];
    return {id: r.id, folder: r.folder, thread: r.thread, from: a(r.sender), fromLogin: r.sender, to: to.map(a), toLogins: to,
        system: r.sender === MAIL_SYSTEM, subject: r.subject, created: r.created, unread: !!r.unread, starred: !!r.starred,
        seen: r.seen || 0, pic: r.pic || null,
        ...(r.body != null ? {body: r.body} : {}), ...(r.snippet != null ? {snippet: r.snippet} : {})};
};
const mailRows = async (d, rows) => {
    const addrs = await mailAddrs(d, rows.flatMap(r => [r.sender].concat(r.rcpt ? r.rcpt.split(',') : [])));
    return rows.map(r => mailRow(r, addrs));
};

const mailMe = async (d, request, user, me) => {
    const al = await d.prepare('SELECT alias, changes FROM mail_alias WHERE login = ?').bind(me).first();
    const name = al ? al.alias : me;
    const xpRow = await d.prepare('SELECT xp FROM xp WHERE login = ?').bind(me).first().catch(() => null);
    return {login: user.login, name: user.displayName || user.login, address: `${name}@${MAIL_DOMAIN}`, addr: name, teen: szTeenOk(user),
        changes: al ? al.changes : 0, renameXp: al && al.changes > 0 ? MAIL_RENAME_XP : 0, xp: XP_UNLIMITED.has(me) ? INFINITE_XP : (xpRow ? xpRow.xp : 0),
        avatar: imageUrl(new URL(request.url).origin, 'avatar', user) || user.githubAvatar || null};
};

const handleMailList = async (request, env, cors, url) => {
    const ctx = await needMail(request, env, cors);
    if (ctx.error) return ctx.error;
    const {user, me, d} = ctx;
    await xpDb(env);
    // count the days Skycloud is used (for the "Skycloud regular" badge), and say welcome the first time
    const day = xpDay();
    const fresh = await d.prepare('INSERT OR IGNORE INTO mail_days (login, day) VALUES (?, ?)').bind(me, day).run();
    if (fresh.meta && fresh.meta.changes) {
        const days = await d.prepare('SELECT COUNT(*) AS n FROM mail_days WHERE login = ?').bind(me).first();
        if (days.n === 1) {
            await mailSystem(env, me, 'Welcome to Skycloud Mail!', `Hi ${user.displayName || user.login}!\n\nYour address is ${me}@${MAIL_DOMAIN}. You can change it once for free: click your address at the top.\n\n` +
                'Tips:\n- Mail your Stick Hubs friends. People 13+ can also mail other people 13+.\n- You can add a picture to an email. The robot checks it first.\n' +
                '- Pressed Send too soon? You have 10 seconds to press Undo.\n- Use Skycloud on 10 different days to earn the "Skycloud regular" badge and 10 XP.\n\nHave fun!');
        }
        if (days.n >= 10) await award(env, me, 'skycloud-user');
    }
    const folder = MAIL_FOLDERS.includes(url.searchParams.get('folder')) ? url.searchParams.get('folder') : 'inbox';
    const q = cleanText(url.searchParams.get('q'), 60);
    const before = parseInt(url.searchParams.get('before') || '0', 10) || 0;
    let sql = 'SELECT id, folder, thread, sender, rcpt, subject, substr(body, 1, 160) AS snippet, created, unread, starred, seen, pic FROM mail WHERE owner = ? AND ';
    const args = [me];
    if (folder === 'starred') sql += 'starred = 1 AND folder != \'trash\'';
    else {
        sql += 'folder = ?';
        args.push(folder);
    }
    if (q) {
        sql += ' AND (subject LIKE ? OR body LIKE ? OR sender LIKE ? OR rcpt LIKE ?)';
        const like = `%${q.replace(/[%_]/g, '')}%`;
        args.push(like, like, like, like);
    }
    if (before) {
        sql += ' AND created < ?';
        args.push(before);
    }
    sql += ' ORDER BY created DESC LIMIT 50';
    const [rows, counts] = await Promise.all([
        d.prepare(sql).bind(...args).all(),
        d.prepare('SELECT folder, COUNT(*) AS n, SUM(unread) AS u FROM mail WHERE owner = ? GROUP BY folder').bind(me).all()
    ]);
    const boxes = {};
    for (const c of counts.results || []) boxes[c.folder] = {total: c.n, unread: c.u || 0};
    return json(200, {me: await mailMe(d, request, user, me), folder, boxes, mail: await mailRows(d, rows.results || [])}, cors);
};

const handleMailRead = async (request, env, cors, url) => {
    const ctx = await needMail(request, env, cors);
    if (ctx.error) return ctx.error;
    const {me, d} = ctx;
    const id = cleanText(url.searchParams.get('id'), 20);
    const row = await d.prepare('SELECT * FROM mail WHERE id = ? AND owner = ?').bind(id, me).first();
    if (!row) return json(404, {error: 'That email is gone.'}, cors);
    // opening mail tells the sender it was seen (their Sent copy gets a tick)
    const opened = (await d.prepare('SELECT sender, created FROM mail WHERE owner = ? AND thread = ? AND unread = 1 AND sender != ?').bind(me, row.thread, me).all()).results || [];
    if (opened.length) {
        await d.prepare('UPDATE mail SET unread = 0 WHERE owner = ? AND thread = ? AND unread = 1').bind(me, row.thread).run();
        const ticks = opened.filter(o => o.sender !== MAIL_SYSTEM).map(o =>
            d.prepare('UPDATE mail SET seen = seen + 1 WHERE owner = ? AND sender = ? AND thread = ? AND created = ? AND folder IN (\'sent\', \'trash\')').bind(o.sender, o.sender, row.thread, o.created));
        if (ticks.length) await d.batch(ticks);
    }
    const thread = (await d.prepare('SELECT * FROM mail WHERE owner = ? AND thread = ? AND folder != \'drafts\' AND (folder != \'trash\' OR id = ?) ORDER BY created LIMIT 50')
        .bind(me, row.thread, id).all()).results || [];
    const list = await mailRows(d, [row].concat(thread).map(r => ({...r, unread: 0})));
    return json(200, {mail: list[0], thread: list.slice(1)}, cors);
};

const handleMailUnread = async (request, env, cors) => {
    const ctx = await needMail(request, env, cors);
    if (ctx.error) return ctx.error;
    const r = await ctx.d.prepare('SELECT COUNT(*) AS n FROM mail WHERE owner = ? AND folder = \'inbox\' AND unread = 1').bind(ctx.me).first();
    return json(200, {unread: r.n}, cors);
};

// Who you can mail: your friends (for the address book, "To" suggestions and "All my friends").
const handleMailContacts = async (request, env, cors) => {
    const ctx = await needMail(request, env, cors);
    if (ctx.error) return ctx.error;
    const {me, d} = ctx;
    const rows = (await d.prepare('SELECT a, b FROM friends WHERE (a = ? OR b = ?) AND status = \'friends\' LIMIT 200').bind(me, me).all()).results || [];
    const base = new URL(request.url).origin;
    const logins = rows.map(r => (r.a === me ? r.b : r.a)).slice(0, 100);
    const addrs = await mailAddrs(d, logins);
    const people = await Promise.all(logins.map(async login => {
        const u = await userByLogin(env, login);
        return u ? {login, addr: addrs[login], name: u.displayName || u.login, address: `${addrs[login]}@${MAIL_DOMAIN}`, avatar: imageUrl(base, 'avatar', u) || u.githubAvatar || null} : null;
    }));
    return json(200, {contacts: people.filter(Boolean).sort((x, y) => x.name.localeCompare(y.name))}, cors);
};

// Is this address real and may I mail it? (checked while typing "To")
const handleMailCheck = async (request, env, cors, url) => {
    const ctx = await needMail(request, env, cors);
    if (ctx.error) return ctx.error;
    const {user, me, d} = ctx;
    const typed = mailNames(url.searchParams.get('to'))[0] || '';
    if (!/^[a-z0-9-]{1,39}$/.test(typed)) return json(200, {ok: false, error: 'That isn\'t a Skycloud address.'}, cors);
    const who = await mailResolve(env, d, typed);
    const why = await mailWhyNot(d, user, me, who ? who.login : typed, who && who.user, typed);
    return json(200, why ? {ok: false, error: why} : {ok: true, address: `${typed}@${MAIL_DOMAIN}`}, cors);
};

// Change my address: the first time is free, after that it costs 5 XP.
const handleMailAddress = async (request, env, cors) => {
    const ctx = await needMail(request, env, cors);
    if (ctx.error) return ctx.error;
    const {user, me, d} = ctx;
    const xd = await xpDb(env);
    const body = await readBody(request);
    const name = lc(String(body.name || '').trim().replace(/@.*$/, ''));
    if (!/^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/.test(name)) return json(400, {error: 'Use 3 to 30 letters, numbers or dashes (not at the start or end).'}, cors);
    BAD_WORDS.lastIndex = 0;
    if (BAD_WORDS.test(name) || /^(admin|support|help|news|stick-?hubs|skycloud|owner|mod|moderator|noreply|no-reply|postmaster|abuse|root|system)$/.test(name)) {
        BAD_WORDS.lastIndex = 0;
        return json(400, {error: 'You can\'t use that address. Try another one.'}, cors);
    }
    const al = await d.prepare('SELECT alias, changes FROM mail_alias WHERE login = ?').bind(me).first();
    const current = al ? al.alias : me;
    if (name === current) return json(400, {error: 'That\'s already your address.'}, cors);
    // taken by someone's address, or someone's Stick Hubs name?
    const taken = await d.prepare('SELECT login FROM mail_alias WHERE alias = ?').bind(name).first();
    if (taken && taken.login !== me) return json(409, {error: `${name}@${MAIL_DOMAIN} is taken. Try another one.`}, cors);
    if (name !== me && await userByLogin(env, name)) return json(409, {error: `${name}@${MAIL_DOMAIN} is taken. Try another one.`}, cors);
    const changes = al ? al.changes : 0;
    const cost = changes > 0 ? MAIL_RENAME_XP : 0;
    if (cost && !XP_UNLIMITED.has(me)) {
        await xd.prepare('INSERT OR IGNORE INTO xp (login) VALUES (?)').bind(me).run();
        const r = await xd.prepare('UPDATE xp SET xp = xp - ? WHERE login = ? AND xp >= ?').bind(cost, me, cost).run();
        if (!r.meta || !r.meta.changes) return json(400, {error: `Changing your address again costs ${cost} XP, and you don't have enough yet.`}, cors);
    }
    try {
        await d.prepare('INSERT INTO mail_alias (login, alias, changes, changed) VALUES (?, ?, 1, ?) ON CONFLICT(login) DO UPDATE SET alias = excluded.alias, changes = changes + 1, changed = excluded.changed')
            .bind(me, name, Date.now()).run();
    } catch (e) {
        if (cost && !XP_UNLIMITED.has(me)) await xd.prepare('UPDATE xp SET xp = xp + ? WHERE login = ?').bind(cost, me).run();
        return json(409, {error: `${name}@${MAIL_DOMAIN} is taken. Try another one.`}, cors);
    }
    return json(200, {ok: true, cost, me: await mailMe(d, request, user, me)}, cors);
};

// a picture for an email: checked by the robot, kept by Skycloud, shown only to people who have the email
const handleMailPicture = async (request, env, cors) => {
    const ctx = await needMail(request, env, cors);
    if (ctx.error) return ctx.error;
    const {me, d} = ctx;
    const body = await readBody(request);
    const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(body.image || ''));
    if (!m) return json(400, {error: 'That isn\'t a picture.'}, cors);
    const bin = atob(m[2]);
    if (bin.length > MAIL_PIC_MAX) return json(400, {error: 'That picture is too big.'}, cors);
    const today = await d.prepare('SELECT COUNT(*) AS n FROM mail_pics WHERE login = ? AND created > ?').bind(me, Date.now() - 86400000).first();
    if (today.n >= MAIL_PICS_DAILY) return json(429, {error: 'You\'ve sent a lot of pictures today. Try again tomorrow.'}, cors);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const check = await szRobot(env, bytes, false);
    if (!check.ok) return json(400, {error: check.why.replace('Schwätzli\'s robot', 'Skycloud\'s robot')}, cors);
    const id = randomId(14);
    await d.prepare('INSERT INTO mail_pics (id, login, type, data, created) VALUES (?, ?, ?, ?, ?)').bind(id, me, `image/${m[1]}`, m[2], Date.now()).run();
    return json(200, {pic: id}, cors);
};

const handleMailPic = async (request, env, cors, url) => {
    const ctx = await needMail(request, env, cors);
    if (ctx.error) return ctx.error;
    const {me, d} = ctx;
    const id = cleanText(url.searchParams.get('id'), 20);
    const mine = await d.prepare('SELECT 1 FROM mail WHERE owner = ? AND pic = ? LIMIT 1').bind(me, id).first();
    const p = await d.prepare('SELECT login, type, data FROM mail_pics WHERE id = ?').bind(id).first();
    if (!p || (!mine && p.login !== me)) return json(404, {error: 'Picture not found.'}, cors);
    const bin = atob(p.data);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Response(bytes, {headers: {...cors, 'content-type': p.type, 'cache-control': 'private, max-age=86400'}});
};

const handleMailSend = async (request, env, cors) => {
    const ctx = await needMail(request, env, cors);
    if (ctx.error) return ctx.error;
    const {user, me, d} = ctx;
    const body = await readBody(request);
    const names = mailNames(body.to);
    if (!names.length) return json(400, {error: 'Who is it for? Type an address in "To".'}, cors);
    if (names.length > MAIL_TO_MAX) return json(400, {error: `You can send to ${MAIL_TO_MAX} people at most.`}, cors);
    if (names.some(n => !/^[a-z0-9-]{1,39}$/.test(n))) return json(400, {error: 'One of the addresses isn\'t a Skycloud address.'}, cors);
    const now = Date.now();
    const mute = await d.prepare('SELECT until FROM mutes WHERE login = ?').bind(me).first();
    if (mute && mute.until > now) return json(403, {error: 'You can\'t send mail until ' + new Date(mute.until).toISOString().slice(0, 10) + ' because of reports.'}, cors);
    const last = await d.prepare('SELECT created FROM mail WHERE sender = ? AND folder != \'drafts\' ORDER BY created DESC LIMIT 1').bind(me).first();
    if (last && now - last.created < MAIL_GAP_MS) return json(429, {error: 'Slow down a little! Wait a few seconds.'}, cors);
    const today = await d.prepare('SELECT COUNT(*) AS n FROM mail WHERE owner = ? AND sender = ? AND folder IN (\'sent\', \'trash\') AND created > ?').bind(me, me, now - 86400000).first();
    if (today.n >= MAIL_DAILY) return json(429, {error: 'You\'ve sent a lot of mail today. Try again tomorrow.'}, cors);
    const people = [];
    for (const n of names) {
        const who = await mailResolve(env, d, n);
        const why = await mailWhyNot(d, user, me, who ? who.login : n, who && who.user, n);
        if (why) return json(403, {error: why}, cors);
        if (!people.some(p => p.login === who.login)) people.push(who);
    }
    let pic = null;
    if (body.pic) {
        const p = await d.prepare('SELECT id FROM mail_pics WHERE id = ? AND login = ?').bind(cleanText(body.pic, 20), me).first();
        if (!p) return json(400, {error: 'The picture is gone. Add it again.'}, cors);
        pic = p.id;
    }
    if (!(await turnstileOk(env, body.token, request.headers.get('cf-connecting-ip')))) {
        return json(403, {error: 'Click the "I am human" box first.', captcha: true}, cors);
    }
    const teen = szTeenOk(user) && people.every(p => szTeenOk(p.user)) ? 1 : 0;
    const subj = mailFilter(cleanText(body.subject, MAIL_SUBJECT), MAIL_SUBJECT, teen);
    const text = mailFilter(body.body, MAIL_MAX, teen);
    if (!text.text && !subj.text && !pic) return json(400, {error: 'Write something first.'}, cors);
    let thread = randomId(12);
    if (body.reply) {
        const parent = await d.prepare('SELECT thread FROM mail WHERE id = ? AND owner = ?').bind(cleanText(body.reply, 20), me).first();
        if (parent) thread = parent.thread;
    }
    const rcpt = people.map(p => p.login).join(',');
    const subject = subj.text || '(no subject)';
    const sentId = randomId(12);
    const insert = 'INSERT INTO mail (id, owner, folder, thread, sender, rcpt, subject, body, created, unread, teen, pic) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)';
    const statements = [d.prepare(insert).bind(sentId, me, 'sent', thread, me, rcpt, subject, text.text, now, 0, teen, pic)];
    for (const p of people) {
        // the other person's copy joins their own thread if they already have one with this id
        statements.push(d.prepare(insert).bind(randomId(12), p.login, 'inbox', thread, me, rcpt, subject, text.text, now, 1, teen, pic));
    }
    if (body.draft) statements.push(d.prepare('DELETE FROM mail WHERE id = ? AND owner = ? AND folder = \'drafts\'').bind(cleanText(body.draft, 20), me));
    await d.batch(statements);
    const myAddr = (await mailAddrs(d, [me]))[me];
    for (const p of people) {
        if (p.login !== me) await notify(env, p.login, `mail:${me}`, `${myAddr}@${MAIL_DOMAIN} sent you an email on Skycloud`, `https://${MAIL_DOMAIN}/`, true);
    }
    await award(env, me, 'first-mail');
    return json(200, {ok: true, id: sentId, hidden: subj.hidden || text.hidden}, cors);
};

const handleMailDraft = async (request, env, cors) => {
    const ctx = await needMail(request, env, cors);
    if (ctx.error) return ctx.error;
    const {me, d} = ctx;
    const body = await readBody(request);
    const rcpt = mailNames(body.to).filter(n => /^[a-z0-9-]{1,39}$/.test(n)).slice(0, MAIL_TO_MAX).join(',');
    const subject = cleanText(body.subject, MAIL_SUBJECT);
    const text = String(body.body || '').replace(/\r/g, '').slice(0, MAIL_MAX);
    const now = Date.now();
    const id = cleanText(body.id, 20);
    if (id && await d.prepare('SELECT 1 FROM mail WHERE id = ? AND owner = ? AND folder = \'drafts\'').bind(id, me).first()) {
        await d.prepare('UPDATE mail SET rcpt = ?, subject = ?, body = ?, created = ? WHERE id = ? AND owner = ?').bind(rcpt, subject, text, now, id, me).run();
        return json(200, {ok: true, id}, cors);
    }
    const count = await d.prepare('SELECT COUNT(*) AS n FROM mail WHERE owner = ? AND folder = \'drafts\'').bind(me).first();
    if (count.n >= 50) return json(400, {error: 'You have 50 drafts. Delete some first.'}, cors);
    const newId = randomId(12);
    await d.prepare('INSERT INTO mail (id, owner, folder, thread, sender, rcpt, subject, body, created) VALUES (?, ?, \'drafts\', ?, ?, ?, ?, ?, ?)')
        .bind(newId, me, randomId(12), me, rcpt, subject, text, now).run();
    return json(200, {ok: true, id: newId}, cors);
};

// read, unread, star, unstar, trash, restore, delete (forever, from Trash or Drafts), report, block
const handleMailAction = async (request, env, cors) => {
    const ctx = await needMail(request, env, cors);
    if (ctx.error) return ctx.error;
    const {me, d} = ctx;
    const body = await readBody(request);
    const action = String(body.action || '');
    const ids = (Array.isArray(body.ids) ? body.ids : [body.id]).map(x => cleanText(x, 20)).filter(Boolean).slice(0, 100);
    const now = Date.now();
    if (action === 'block') {
        const typed = mailNames(body.login)[0] || '';
        const who = await mailResolve(env, d, typed);
        const other = who ? who.login : (/^[a-z0-9-]{1,39}$/.test(typed) ? typed : '');
        if (!other || other === me) return json(400, {error: 'Who do you want to block?'}, cors);
        await d.prepare('INSERT OR IGNORE INTO blocks (who, blocked, created) VALUES (?, ?, ?)').bind(me, other, now).run();
        await d.prepare('UPDATE mail SET folder = \'trash\' WHERE owner = ? AND sender = ? AND folder = \'inbox\'').bind(me, other).run();
        return json(200, {ok: true}, cors);
    }
    if (!ids.length) return json(400, {error: 'Pick an email first.'}, cors);
    const marks = ids.map(() => '?').join(',');
    const where = `owner = ? AND id IN (${marks})`;
    const run = (set, extra) => d.prepare(`UPDATE mail SET ${set} WHERE ${where}${extra || ''}`).bind(me, ...ids).run();
    if (action === 'read') await run('unread = 0');
    else if (action === 'unread') await run('unread = 1', ' AND folder = \'inbox\'');
    else if (action === 'star') await run('starred = 1');
    else if (action === 'unstar') await run('starred = 0');
    else if (action === 'trash') await run('folder = \'trash\', starred = 0', ' AND folder != \'drafts\'');
    else if (action === 'restore') await run('folder = CASE WHEN sender = owner THEN \'sent\' ELSE \'inbox\' END', ' AND folder = \'trash\'');
    else if (action === 'delete') await d.prepare(`DELETE FROM mail WHERE ${where} AND folder IN ('trash', 'drafts')`).bind(me, ...ids).run();
    else if (action === 'report') {
        const row = await d.prepare('SELECT id, sender, subject, body FROM mail WHERE id = ? AND owner = ? AND sender != owner AND sender != ?').bind(ids[0], me, MAIL_SYSTEM).first();
        if (!row) return json(404, {error: 'You can only report mail someone sent you.'}, cors);
        await d.batch([
            d.prepare('INSERT OR IGNORE INTO mail_reports (id, login, sender, created) VALUES (?, ?, ?, ?)').bind(row.id, me, row.sender, now),
            d.prepare('INSERT INTO reports (reporter, target, message_id, body, reason, created) VALUES (?, ?, NULL, ?, ?, ?)')
                .bind(me, row.sender, `[Skycloud] ${row.subject}\n${row.body}`.slice(0, 1000), 'skycloud mail', now),
            d.prepare('UPDATE mail SET folder = \'trash\' WHERE id = ? AND owner = ?').bind(row.id, me)
        ]);
        // three different people reporting the same sender in a week pauses their mail for 3 days
        const n = await d.prepare('SELECT COUNT(DISTINCT login) AS n FROM mail_reports WHERE sender = ? AND created > ?').bind(row.sender, now - 7 * 86400000).first();
        if (n.n >= 3) {
            await d.prepare('INSERT INTO mutes (login, until) VALUES (?, ?) ON CONFLICT(login) DO UPDATE SET until = MAX(until, excluded.until)')
                .bind(row.sender, now + 3 * 86400000).run();
        }
    } else return json(400, {error: 'Unknown action'}, cors);
    return json(200, {ok: true}, cors);
};

// ---------------------------------------------------------------- Schwätzli Live (screen streaming)
//
// People 13+ can stream their screen or a game window (no camera) to Schwätzli. Video goes through Cloudflare Realtime
// (an SFU): the streamer sends one copy, Cloudflare sends it to each viewer. The app secret stays here on the server.
//   - only 13+ can go live; anyone signed in can watch; nothing is recorded
//   - the robot looks at a small picture of the stream now and then and ends it if it isn't right for kids
//   - 3 reports end a stream and pause that person's streaming for 3 days
//   - free tier: Cloudflare gives 1,000 GB a month to viewers for free. We count watch time with a high guess of the
//     bitrate and stop new streams and new viewers at LIVE_GB_CAP, so it never goes over.

const RTC_API = 'https://rtc.live.cloudflare.com/v1';
const LIVE_GB_CAP = 700;            // stop well before the 1,000 GB free allowance
const LIVE_GB_PER_MIN = 0.016;      // a high guess: 2 Mbps video + audio for one viewer for a minute
const LIVE_MAX_VIEWERS = 40;        // per stream
const LIVE_MAX_STREAMS = 6;         // at the same time
const LIVE_STALE_MS = 45000;        // a streamer who stops pinging for this long has ended
const LIVE_VIEW_STALE_MS = 75000;   // a viewer who stops pinging is cut off (stops the video being sent)
const LIVE_SNAP_GAP_MS = 90000;     // the robot looks at most this often per stream
const LIVE_CHAT_GAP_MS = 2000;
let liveReady = null;

const liveDb = env => {
    if (!env.SH_DB) return null;
    if (!liveReady) {
        liveReady = szDb(env).then(() => env.SH_DB.batch([
            'CREATE TABLE IF NOT EXISTS live_streams (id TEXT PRIMARY KEY, login TEXT NOT NULL, name TEXT, title TEXT NOT NULL, session TEXT NOT NULL, tracks TEXT NOT NULL, started INTEGER NOT NULL, ping INTEGER NOT NULL, ended INTEGER, why TEXT, snap INTEGER NOT NULL DEFAULT 0)',
            'CREATE INDEX IF NOT EXISTS live_streams_on ON live_streams (ended, ping)',
            'CREATE TABLE IF NOT EXISTS live_viewers (session TEXT PRIMARY KEY, stream TEXT NOT NULL, login TEXT NOT NULL, mids TEXT NOT NULL, started INTEGER NOT NULL, ping INTEGER NOT NULL, closed INTEGER NOT NULL DEFAULT 0)',
            'CREATE INDEX IF NOT EXISTS live_viewers_stream ON live_viewers (stream, closed)',
            'CREATE TABLE IF NOT EXISTS live_chat (id INTEGER PRIMARY KEY AUTOINCREMENT, stream TEXT NOT NULL, login TEXT NOT NULL, body TEXT NOT NULL, created INTEGER NOT NULL)',
            'CREATE INDEX IF NOT EXISTS live_chat_stream ON live_chat (stream, id)',
            'CREATE TABLE IF NOT EXISTS live_reports (stream TEXT NOT NULL, login TEXT NOT NULL, owner TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (stream, login))'
        ].map(sql => env.SH_DB.prepare(sql)))).catch(e => {
            liveReady = null;
            throw e;
        });
    }
    return liveReady.then(() => env.SH_DB);
};

const needLive = async (request, env, cors) => {
    const user = await sessionUser(request, env);
    if (!user) return {error: json(401, {error: 'Sign in to watch or stream.'}, cors)};
    const d = await liveDb(env);
    if (!d) return {error: json(503, {error: 'Live isn\'t switched on yet.'}, cors)};
    if (!env.REALTIME_APP || !env.REALTIME_SECRET) return {error: json(503, {error: 'Live isn\'t switched on yet.'}, cors)};
    return {user, me: lc(user.login), d};
};

const rtc = async (env, method, path, body) => {
    const r = await fetch(`${RTC_API}/apps/${env.REALTIME_APP}${path}`, {
        method, headers: {authorization: `Bearer ${env.REALTIME_SECRET}`, 'content-type': 'application/json'},
        body: body ? JSON.stringify(body) : undefined
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.errorCode) throw new Error(j.errorDescription || j.errorCode || `Realtime ${r.status}`);
    return j;
};

// this month's free allowance, counted in KV
const liveMonth = () => new Date().toISOString().slice(0, 7);
const liveGbUsed = async env => parseFloat(await env.DUO_KV.get(`live:gb:${liveMonth()}`) || '0') || 0;
const liveAddGb = async (env, gb) => {
    const key = `live:gb:${liveMonth()}`;
    const now = (parseFloat(await env.DUO_KV.get(key) || '0') || 0) + gb;
    await env.DUO_KV.put(key, now.toFixed(4), {expirationTtl: 40 * 86400});
    return now;
};

const liveSdp = s => (s && typeof s.sdp === 'string' && /^(offer|answer)$/.test(s.type) && s.sdp.length < 20000 ? {sdp: s.sdp, type: s.type} : null);

// end a stream: stop the video for everyone watching
const liveEnd = async (env, d, stream, why) => {
    const now = Date.now();
    await d.prepare('UPDATE live_streams SET ended = ?, why = ? WHERE id = ? AND ended IS NULL').bind(now, why, stream.id).run();
    const viewers = (await d.prepare('SELECT session, mids FROM live_viewers WHERE stream = ? AND closed = 0').bind(stream.id).all()).results || [];
    await d.prepare('UPDATE live_viewers SET closed = 1 WHERE stream = ?').bind(stream.id).run();
    const closes = viewers.map(v => rtc(env, 'PUT', `/sessions/${v.session}/tracks/close`, {tracks: JSON.parse(v.mids).map(mid => ({mid})), force: true}).catch(() => null));
    const tracks = JSON.parse(stream.tracks || '[]');
    if (tracks.length) closes.push(rtc(env, 'PUT', `/sessions/${stream.session}/tracks/close`, {tracks: tracks.map(t => ({mid: t.mid})), force: true}).catch(() => null));
    await Promise.all(closes);
};

// tidy up: streams whose streamer went away, and viewers who left without saying so
const liveSweep = async (env, d) => {
    const now = Date.now();
    const gone = (await d.prepare('SELECT * FROM live_streams WHERE ended IS NULL AND ping < ? LIMIT 10').bind(now - LIVE_STALE_MS).all()).results || [];
    for (const s of gone) await liveEnd(env, d, s, 'left');
    const quiet = (await d.prepare('SELECT session, mids FROM live_viewers WHERE closed = 0 AND ping < ? LIMIT 20').bind(now - LIVE_VIEW_STALE_MS).all()).results || [];
    for (const v of quiet) {
        await d.prepare('UPDATE live_viewers SET closed = 1 WHERE session = ?').bind(v.session).run();
        await rtc(env, 'PUT', `/sessions/${v.session}/tracks/close`, {tracks: JSON.parse(v.mids).map(mid => ({mid})), force: true}).catch(() => null);
    }
};

const liveOut = (s, viewers) => ({id: s.id, login: s.login, name: s.name || s.login, title: s.title, started: s.started, viewers: viewers || 0});

const handleLiveList = async (request, env, cors) => {
    const d = await liveDb(env);
    if (!d) return json(200, {streams: []}, cors);
    await liveSweep(env, d);
    const rows = (await d.prepare('SELECT * FROM live_streams WHERE ended IS NULL ORDER BY started DESC LIMIT 20').all()).results || [];
    const counts = (await d.prepare('SELECT stream, COUNT(*) AS n FROM live_viewers WHERE closed = 0 GROUP BY stream').all()).results || [];
    const by = Object.fromEntries(counts.map(c => [c.stream, c.n]));
    const used = await liveGbUsed(env);
    return json(200, {streams: rows.map(s => liveOut(s, by[s.id])), full: used >= LIVE_GB_CAP}, {...cors, 'cache-control': 'no-store'});
};

const handleLiveStart = async (request, env, cors) => {
    const ctx = await needLive(request, env, cors);
    if (ctx.error) return ctx.error;
    const {user, me, d} = ctx;
    if (!szTeenOk(user)) return json(403, {error: 'Going live is for people 13 and older. You can still watch!'}, cors);
    const now = Date.now();
    const mute = await d.prepare('SELECT until FROM mutes WHERE login = ?').bind(me).first();
    if (mute && mute.until > now) return json(403, {error: 'You can\'t go live until ' + new Date(mute.until).toISOString().slice(0, 10) + ' because of reports.'}, cors);
    const paused = await env.DUO_KV.get(`live:pause:${me}`);
    if (paused && parseInt(paused, 10) > now) return json(403, {error: 'You can\'t go live until ' + new Date(parseInt(paused, 10)).toISOString().slice(0, 10) + ' because your last stream was stopped for safety.'}, cors);
    if (await liveGbUsed(env) >= LIVE_GB_CAP) return json(429, {error: 'Live is resting until next month (the free video allowance is used up).'}, cors);
    await liveSweep(env, d);
    const mine = await d.prepare('SELECT * FROM live_streams WHERE login = ? AND ended IS NULL').bind(me).first();
    if (mine) await liveEnd(env, d, mine, 'restarted');
    const on = await d.prepare('SELECT COUNT(*) AS n FROM live_streams WHERE ended IS NULL').first();
    if (on.n >= LIVE_MAX_STREAMS) return json(429, {error: 'Lots of people are live right now. Try again in a few minutes.'}, cors);
    const body = await readBody(request);
    const offer = liveSdp(body.offer);
    const tracks = (Array.isArray(body.tracks) ? body.tracks : []).slice(0, 2)
        .filter(t => t && /^(video|audio)$/.test(t.kind) && typeof t.mid === 'string' && t.mid.length < 10);
    if (!offer || offer.type !== 'offer' || !tracks.some(t => t.kind === 'video')) return json(400, {error: 'Pick a screen or window to share first.'}, cors);
    const title = filterMessage(cleanText(body.title, 80)).text || `${user.displayName || user.login} is live`;
    const id = randomId(10);
    try {
        const s = await rtc(env, 'POST', '/sessions/new');
        const named = tracks.map(t => ({location: 'local', mid: t.mid, trackName: `${id}-${t.kind}`}));
        const r = await rtc(env, 'POST', `/sessions/${s.sessionId}/tracks/new`, {sessionDescription: offer, tracks: named});
        await d.prepare('INSERT INTO live_streams (id, login, name, title, session, tracks, started, ping) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
            .bind(id, me, user.displayName || user.login, title, s.sessionId, JSON.stringify(named.map(t => ({mid: t.mid, name: t.trackName}))), now, now).run();
        await award(env, me, 'streamer');
        return json(200, {id, title, answer: r.sessionDescription}, cors);
    } catch (e) {
        return json(502, {error: 'Couldn\'t start the stream. Try again in a minute.'}, cors);
    }
};

const liveMine = async (d, me, id) => d.prepare('SELECT * FROM live_streams WHERE id = ? AND login = ?').bind(cleanText(id, 20), me).first();

const handleLivePing = async (request, env, cors) => {
    const ctx = await needLive(request, env, cors);
    if (ctx.error) return ctx.error;
    const {me, d} = ctx;
    const body = await readBody(request);
    const s = await liveMine(d, me, body.id);
    if (!s) return json(404, {error: 'Stream not found.'}, cors);
    if (s.ended) return json(200, {ended: true, why: s.why}, cors);
    await d.prepare('UPDATE live_streams SET ping = ? WHERE id = ?').bind(Date.now(), s.id).run();
    const v = await d.prepare('SELECT COUNT(*) AS n FROM live_viewers WHERE stream = ? AND closed = 0').bind(s.id).first();
    return json(200, {ok: true, viewers: v.n, snap: Date.now() - (s.snap || 0) > LIVE_SNAP_GAP_MS}, cors);
};

const handleLiveStop = async (request, env, cors) => {
    const ctx = await needLive(request, env, cors);
    if (ctx.error) return ctx.error;
    const {me, d} = ctx;
    const body = await readBody(request);
    const s = await liveMine(d, me, body.id);
    if (s && !s.ended) await liveEnd(env, d, s, 'stopped');
    return json(200, {ok: true}, cors);
};

const handleLiveWatch = async (request, env, cors) => {
    const ctx = await needLive(request, env, cors);
    if (ctx.error) return ctx.error;
    const {me, d} = ctx;
    const body = await readBody(request);
    const s = await d.prepare('SELECT * FROM live_streams WHERE id = ? AND ended IS NULL').bind(cleanText(body.id, 20)).first();
    if (!s || Date.now() - s.ping > LIVE_STALE_MS) return json(404, {error: 'This stream has ended.'}, cors);
    if (s.login !== me && await blockedEither(d, me, s.login)) return json(403, {error: 'You can\'t watch this stream.'}, cors);
    if (await liveGbUsed(env) >= LIVE_GB_CAP) return json(429, {error: 'Live is resting until next month (the free video allowance is used up).'}, cors);
    // one viewer place per person per stream
    const old = (await d.prepare('SELECT session, mids FROM live_viewers WHERE stream = ? AND login = ? AND closed = 0').bind(s.id, me).all()).results || [];
    for (const v of old) {
        await d.prepare('UPDATE live_viewers SET closed = 1 WHERE session = ?').bind(v.session).run();
        await rtc(env, 'PUT', `/sessions/${v.session}/tracks/close`, {tracks: JSON.parse(v.mids).map(mid => ({mid})), force: true}).catch(() => null);
    }
    const n = await d.prepare('SELECT COUNT(*) AS n FROM live_viewers WHERE stream = ? AND closed = 0').bind(s.id).first();
    if (n.n >= LIVE_MAX_VIEWERS) return json(429, {error: 'This stream is full. Try again soon.'}, cors);
    try {
        const v = await rtc(env, 'POST', '/sessions/new');
        const pull = JSON.parse(s.tracks).map(t => ({location: 'remote', sessionId: s.session, trackName: t.name}));
        const r = await rtc(env, 'POST', `/sessions/${v.sessionId}/tracks/new`, {tracks: pull});
        const mids = (r.tracks || []).map(t => t.mid).filter(Boolean);
        const now = Date.now();
        await d.prepare('INSERT INTO live_viewers (session, stream, login, mids, started, ping) VALUES (?, ?, ?, ?, ?, ?)').bind(v.sessionId, s.id, me, JSON.stringify(mids), now, now).run();
        await liveAddGb(env, LIVE_GB_PER_MIN); // count the first minute straight away
        if (s.login !== me) {
            const seen = await d.prepare('SELECT COUNT(DISTINCT stream) AS n FROM live_viewers v JOIN live_streams l ON l.id = v.stream WHERE v.login = ? AND l.login != ?').bind(me, me).first();
            if (seen.n >= 5) await award(env, me, 'watcher');
        }
        return json(200, {session: v.sessionId, offer: r.sessionDescription, stream: liveOut(s, n.n + 1)}, cors);
    } catch (e) {
        return json(502, {error: 'Couldn\'t connect to the stream. Try again.'}, cors);
    }
};

const handleLiveAnswer = async (request, env, cors) => {
    const ctx = await needLive(request, env, cors);
    if (ctx.error) return ctx.error;
    const {me, d} = ctx;
    const body = await readBody(request);
    const answer = liveSdp(body.answer);
    const v = await d.prepare('SELECT session FROM live_viewers WHERE session = ? AND login = ? AND closed = 0').bind(cleanText(body.session, 64), me).first();
    if (!v || !answer || answer.type !== 'answer') return json(400, {error: 'Bad request'}, cors);
    try {
        await rtc(env, 'PUT', `/sessions/${v.session}/renegotiate`, {sessionDescription: answer});
        return json(200, {ok: true}, cors);
    } catch (e) {
        return json(502, {error: 'Couldn\'t connect to the stream. Try again.'}, cors);
    }
};

// viewers say they're still watching every 30 seconds; this is how watch time is counted
const handleLiveViewPing = async (request, env, cors) => {
    const ctx = await needLive(request, env, cors);
    if (ctx.error) return ctx.error;
    const {me, d} = ctx;
    const body = await readBody(request);
    const v = await d.prepare('SELECT * FROM live_viewers WHERE session = ? AND login = ?').bind(cleanText(body.session, 64), me).first();
    if (!v || v.closed) return json(200, {ended: true}, cors);
    const s = await d.prepare('SELECT * FROM live_streams WHERE id = ?').bind(v.stream).first();
    if (!s || s.ended) return json(200, {ended: true, why: s && s.why}, cors);
    const now = Date.now();
    const mins = Math.min(2, Math.max(0, (now - v.ping) / 60000));
    await d.prepare('UPDATE live_viewers SET ping = ? WHERE session = ?').bind(now, v.session).run();
    const used = await liveAddGb(env, mins * LIVE_GB_PER_MIN);
    if (used >= LIVE_GB_CAP) {
        await d.prepare('UPDATE live_viewers SET closed = 1 WHERE session = ?').bind(v.session).run();
        await rtc(env, 'PUT', `/sessions/${v.session}/tracks/close`, {tracks: JSON.parse(v.mids).map(mid => ({mid})), force: true}).catch(() => null);
        return json(200, {ended: true, why: 'full'}, cors);
    }
    const n = await d.prepare('SELECT COUNT(*) AS n FROM live_viewers WHERE stream = ? AND closed = 0').bind(s.id).first();
    return json(200, {ok: true, viewers: n.n, snap: now - (s.snap || 0) > LIVE_SNAP_GAP_MS * 2}, cors);
};

const handleLiveLeave = async (request, env, cors) => {
    const ctx = await needLive(request, env, cors);
    if (ctx.error) return ctx.error;
    const {me, d} = ctx;
    const body = await readBody(request);
    const v = await d.prepare('SELECT * FROM live_viewers WHERE session = ? AND login = ? AND closed = 0').bind(cleanText(body.session, 64), me).first();
    if (v) {
        await d.prepare('UPDATE live_viewers SET closed = 1 WHERE session = ?').bind(v.session).run();
        await rtc(env, 'PUT', `/sessions/${v.session}/tracks/close`, {tracks: JSON.parse(v.mids).map(mid => ({mid})), force: true}).catch(() => null);
    }
    return json(200, {ok: true}, cors);
};

// a small picture of the stream for the robot. The streamer sends one, and viewers sometimes send one too,
// so a stream can't hide what viewers really see.
const handleLiveSnap = async (request, env, cors) => {
    const ctx = await needLive(request, env, cors);
    if (ctx.error) return ctx.error;
    const {d} = ctx;
    const body = await readBody(request);
    const s = await d.prepare('SELECT * FROM live_streams WHERE id = ? AND ended IS NULL').bind(cleanText(body.id, 20)).first();
    if (!s) return json(200, {ended: true}, cors);
    const now = Date.now();
    if (ctx.me !== s.login && !(await d.prepare('SELECT 1 FROM live_viewers WHERE stream = ? AND login = ? AND closed = 0').bind(s.id, ctx.me).first())) {
        return json(403, {error: 'Not watching'}, cors);
    }
    if (now - (s.snap || 0) < LIVE_SNAP_GAP_MS) return json(200, {ok: true, skipped: true}, cors);
    const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]{100,200000})$/.exec(String(body.image || ''));
    if (!m) return json(400, {error: 'Bad picture'}, cors);
    // claim this check first so two pictures don't both go to the robot
    const claim = await d.prepare('UPDATE live_streams SET snap = ? WHERE id = ? AND snap = ?').bind(now, s.id, s.snap || 0).run();
    if (!claim.meta || !claim.meta.changes) return json(200, {ok: true, skipped: true}, cors);
    const bin = atob(m[1]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const r = await szRobot(env, bytes, false);
    // if the robot can't look (busy or out of free checks), the stream goes on; reports still work
    if (!r.ok && /isn't right/.test(r.why)) {
        if (ctx.me === s.login) {
            await liveEnd(env, d, s, 'robot');
            await env.DUO_KV.put(`live:pause:${s.login}`, String(now + 86400000), {expirationTtl: 2 * 86400});
            return json(200, {ended: true, why: 'robot'}, cors);
        }
        // a viewer's picture counts like a report (so one person can't end a stream with a fake picture)
        await d.prepare('INSERT OR IGNORE INTO live_reports (stream, login, owner, created) VALUES (?, ?, ?, ?)').bind(s.id, ctx.me, s.login, now).run();
        const n = await d.prepare('SELECT COUNT(*) AS n FROM live_reports WHERE stream = ?').bind(s.id).first();
        if (n.n >= 3) {
            await liveEnd(env, d, s, 'reported');
            await env.DUO_KV.put(`live:pause:${s.login}`, String(now + 3 * 86400000), {expirationTtl: 4 * 86400});
            return json(200, {ended: true, why: 'reported'}, cors);
        }
    }
    return json(200, {ok: true}, cors);
};

const handleLiveReport = async (request, env, cors) => {
    const ctx = await needLive(request, env, cors);
    if (ctx.error) return ctx.error;
    const {me, d} = ctx;
    const body = await readBody(request);
    const s = await d.prepare('SELECT * FROM live_streams WHERE id = ?').bind(cleanText(body.id, 20)).first();
    if (!s || s.login === me) return json(400, {error: 'You can\'t report this stream.'}, cors);
    const now = Date.now();
    await d.prepare('INSERT OR IGNORE INTO live_reports (stream, login, owner, created) VALUES (?, ?, ?, ?)').bind(s.id, me, s.login, now).run();
    const n = await d.prepare('SELECT COUNT(*) AS n FROM live_reports WHERE stream = ?').bind(s.id).first();
    if (n.n >= 3 && !s.ended) {
        await liveEnd(env, d, s, 'reported');
        await env.DUO_KV.put(`live:pause:${s.login}`, String(now + 3 * 86400000), {expirationTtl: 4 * 86400});
    }
    return json(200, {ok: true}, cors);
};

const handleLiveChat = async (request, env, cors, url) => {
    const d = await liveDb(env);
    if (!d) return json(200, {messages: []}, cors);
    const id = cleanText(url.searchParams.get('id'), 20);
    const after = parseInt(url.searchParams.get('after') || '0', 10) || 0;
    const rows = (await d.prepare('SELECT id, login, body, created FROM live_chat WHERE stream = ? AND id > ? ORDER BY id DESC LIMIT 60').bind(id, after).all()).results || [];
    return json(200, {messages: rows.reverse()}, {...cors, 'cache-control': 'no-store'});
};

const handleLiveChatSend = async (request, env, cors) => {
    const ctx = await needLive(request, env, cors);
    if (ctx.error) return ctx.error;
    const {me, d} = ctx;
    const body = await readBody(request);
    const s = await d.prepare('SELECT * FROM live_streams WHERE id = ? AND ended IS NULL').bind(cleanText(body.id, 20)).first();
    if (!s) return json(404, {error: 'This stream has ended.'}, cors);
    const now = Date.now();
    const mute = await d.prepare('SELECT until FROM mutes WHERE login = ?').bind(me).first();
    if (mute && mute.until > now) return json(403, {error: 'Your chat is paused because of reports.'}, cors);
    if (s.login !== me && await blockedEither(d, me, s.login)) return json(403, {error: 'You can\'t chat here.'}, cors);
    const last = await d.prepare('SELECT created FROM live_chat WHERE login = ? ORDER BY id DESC LIMIT 1').bind(me).first();
    if (last && now - last.created < LIVE_CHAT_GAP_MS) return json(429, {error: 'Slow down a little!'}, cors);
    const {text, hidden} = filterMessage(String(body.text || '').slice(0, 200));
    if (!text) return json(400, {error: 'Type a message first.'}, cors);
    const r = await d.prepare('INSERT INTO live_chat (stream, login, body, created) VALUES (?, ?, ?, ?)').bind(s.id, me, text, now).run();
    if (Math.random() < 0.05) await d.prepare('DELETE FROM live_chat WHERE created < ?').bind(now - 2 * 86400000).run();
    return json(200, {message: {id: r.meta.last_row_id, login: me, body: text, created: now}, hidden}, cors);
};

async function route (request, env) {
    {
        const origin = request.headers.get('Origin') || '';
        const cors = corsHeaders(origin);
        if (request.method === 'OPTIONS') return new Response(null, {status: 204, headers: cors});
        const url = new URL(request.url);
        const path = url.pathname.replace(/\/+$/, '');

        const base = url.origin;
        // Signing in with GitHub (the browser goes here directly).
        if (request.method === 'GET' && path === '/auth/login') return handleLogin(request, env, url);
        if (request.method === 'GET' && path === '/auth/callback') return handleCallback(request, env, url);

        // Reading the Game Hub and profiles is open to everyone.
        if (request.method === 'GET') {
            if (path === '/auth/status') return json(200, {accounts: !!(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET)}, cors);
            if (path === '/me') return handleMe(request, env, cors, base);
            const u = /^\/u\/([A-Za-z0-9-]{1,39})$/.exec(path);
            if (u) return handleProfile(env, cors, base, u[1]);
            const im = /^\/img\/(avatar|banner)\/([0-9]{1,20})$/.exec(path);
            if (im) return handleImage(env, cors, im[1], im[2]);
            if (path === '/friends') return handleFriends(request, env, cors, base);
            if (path === '/chat/unread') return handleUnread(request, env, cors);
            if (path === '/notes') return handleNotes(request, env, cors);
            if (path === '/groups') return handleGroups(request, env, cors, base);
            const gm = /^\/groups\/([a-z0-9]{6,16})\/messages$/.exec(path);
            if (gm) return handleGroupMessages(request, env, cors, gm[1], url);
            if (path === '/badges') return handleBadges(request, env, cors, url);
            if (path === '/xp') return handleXp(request, env, cors);
            if (path === '/xp/public') return handleXpPublic(env, cors, url);
            if (path === '/link/info') return handleLinkInfo(env, cors, url);
            const sc = /^\/scores\/([a-z0-9-]{2,30})$/.exec(path);
            if (sc) return handleScores(request, env, cors, base, sc[1], url);
            const cw = /^\/chat\/with\/([A-Za-z0-9-]{1,39})$/.exec(path);
            if (cw) return handleChatRead(request, env, cors, cw[1], url);
            if (path === '/swiss/search') return handleSwissSearch(env, cors, url);
            if (path === '/svizra/get') return handleSvizraGet(request, env, cors, url);
            if (path === '/swiss/stats') return handleSwissStats(env, cors);
            if (path === '/swiss/media') return handleSwissMedia(env, cors, url);
            if (path === '/sz/feed') return handleSzFeed(request, env, cors, url);
            if (path === '/sz/comments') return handleSzComments(request, env, cors, url);
            if (path === '/sz/boards') return handleSzBoards(request, env, cors, url);
            if (path === '/twitch/streams') return handleTwitch(request, env, cors, url);
            if (path === '/live/list') return handleLiveList(request, env, cors);
            if (path === '/live/chat') return handleLiveChat(request, env, cors, url);
            if (path === '/mail/list') return handleMailList(request, env, cors, url);
            if (path === '/mail/read') return handleMailRead(request, env, cors, url);
            if (path === '/mail/unread') return handleMailUnread(request, env, cors);
            if (path === '/mail/contacts') return handleMailContacts(request, env, cors);
            if (path === '/mail/check') return handleMailCheck(request, env, cors, url);
            if (path === '/mail/pic') return handleMailPic(request, env, cors, url);
            if (path === '/ws/load') return handleWsLoad(request, env, cors);
            if (path === '/store/apps') return handleStoreApps(request, env, cors, base, url);
            const si = /^\/store\/img\/([a-z0-9]{4,20})\/([0-3])$/.exec(path);
            if (si) return handleStoreImage(env, si[1], +si[2]);
            const sd = /^\/store\/dl\/([a-z0-9]{4,20})\/(windows|mac|linux|android)$/.exec(path);
            if (sd) return handleStoreDownload(request, env, cors, sd[1], sd[2]);
            if (path === '/online') return handleOnline(request, env, cors);
            if (path === '/online/count') return handleOnlineCount(env, cors);
            if (path === '/hub/list') return handleList(env, cors);
            const m = /^\/hub\/(info|file|thumb)\/([a-z0-9]{4,20})$/.exec(path);
            if (m) return m[1] === 'info' ? handleInfo(env, cors, m[2]) : handleFile(env, cors, m[2], m[1]);
            return json(404, {error: 'Not found'}, cors);
        }
        if (request.method !== 'POST') return json(404, {error: 'Not found'}, cors);

        // Everything that changes something only works from BluePixel and the Stick Hubs website.
        if (!ALLOWED_ORIGINS.includes(origin)) {
            return json(403, {error: 'This only works inside BluePixel and on Stick Hubs.'}, cors);
        }
        if (path === '/presence') return handlePresence(request, env, cors, base);
        if (path === '/chat') return handleChat(request, env, cors);
        if (path === '/hub/publish') return handlePublish(request, env, cors);
        if (path === '/hub/report') return handleReport(request, env, cors);
        if (path === '/hub/delete') return handleDelete(request, env, cors);
        if (path === '/auth/logout') return handleLogout(request, env, cors);
        if (path === '/me') return handleMe(request, env, cors, base);
        if (path === '/me/avatar') return handleMeImage(request, env, cors, base, 'avatar');
        if (path === '/me/banner') return handleMeImage(request, env, cors, base, 'banner');
        if (path === '/u/report') return handleProfileReport(request, env, cors);
        const fa = /^\/friends\/(request|accept|decline|remove|block|unblock)$/.exec(path);
        if (fa) return handleFriendAction(request, env, cors, fa[1]);
        if (path === '/chat/send') return handleChatSend(request, env, cors);
        if (path === '/notes/read') return handleNotesRead(request, env, cors);
        if (path === '/notes/clear') return handleNotesClear(request, env, cors);
        if (path === '/groups/create') return handleGroupCreate(request, env, cors);
        if (path === '/groups/send') return handleGroupSend(request, env, cors);
        const ga = /^\/groups\/(add|rename|remove|leave|report)$/.exec(path);
        if (ga) return handleGroupAction(request, env, cors, ga[1]);
        if (path === '/badges/claim') return handleBadgeClaim(request, env, cors);
        if (path === '/xp/daily') return handleXpDaily(request, env, cors);
        if (path === '/xp/win') return handleXpWin(request, env, cors);
        if (path === '/catalog/buy') return handleCatalogBuy(request, env, cors);
        if (path === '/me/age') return handleMeAge(request, env, cors);
        if (path === '/sz/post') return handleSzPost(request, env, cors);
        if (path === '/live/start') return handleLiveStart(request, env, cors);
        if (path === '/live/ping') return handleLivePing(request, env, cors);
        if (path === '/live/stop') return handleLiveStop(request, env, cors);
        if (path === '/live/watch') return handleLiveWatch(request, env, cors);
        if (path === '/live/answer') return handleLiveAnswer(request, env, cors);
        if (path === '/live/vping') return handleLiveViewPing(request, env, cors);
        if (path === '/live/leave') return handleLiveLeave(request, env, cors);
        if (path === '/live/snap') return handleLiveSnap(request, env, cors);
        if (path === '/live/report') return handleLiveReport(request, env, cors);
        if (path === '/live/chat') return handleLiveChatSend(request, env, cors);
        if (path === '/mail/send') return handleMailSend(request, env, cors);
        if (path === '/mail/draft') return handleMailDraft(request, env, cors);
        if (path === '/mail/action') return handleMailAction(request, env, cors);
        if (path === '/mail/address') return handleMailAddress(request, env, cors);
        if (path === '/mail/picture') return handleMailPicture(request, env, cors);
        if (path === '/sz/like') return handleSzLike(request, env, cors);
        if (path === '/sz/comment') return handleSzComment(request, env, cors);
        if (path === '/sz/report') return handleSzReport(request, env, cors);
        if (path === '/sz/delete') return handleSzDelete(request, env, cors);
        if (path === '/sz/board') return handleSzBoard(request, env, cors);
        if (path === '/sz/save') return handleSzSave(request, env, cors);
        if (path === '/catalog/equip') return handleCatalogEquip(request, env, cors);
        if (path === '/link/start') return handleLinkStart(request, env, cors);
        if (path === '/link/approve') return handleLinkApprove(request, env, cors);
        if (path === '/link/poll') return handleLinkPoll(request, env, cors);
        if (path === '/scores') return handleScoreSubmit(request, env, cors);
        if (path === '/chat/report') return handleChatReport(request, env, cors);
        if (path === '/owner/reports') return handleOwnerReports(request, env, cors);
        if (path === '/swiss/suggest') return handleSwissSuggest(request, env, cors);
        if (path === '/hanover/ask') return handleHanoverAsk(request, env, cors);
        if (path === '/owner/swiss') return handleSwissOwner(request, env, cors);
        if (path === '/ws/save') return handleWsSave(request, env, cors);
        if (path === '/ws/generate') return handleWsGenerate(request, env, cors);
        if (path === '/ws/feedback') return handleWsFeedback(request, env, cors);
        if (path === '/store/submit') return handleStoreSubmit(request, env, cors, base);
        if (path === '/store/delete') return handleStoreDelete(request, env, cors);
        if (path === '/store/file') return handleStoreFile(request, env, cors, url);
        if (path === '/store/rate') return handleStoreRate(request, env, cors);
        if (path === '/store/report') return handleStoreReport(request, env, cors);
        if (path === '/owner/store') return handleStoreOwner(request, env, cors, base);
        return json(404, {error: 'Not found'}, cors);
    }
}
