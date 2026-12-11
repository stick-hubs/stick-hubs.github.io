/* Helvetic Script for Windows: the "helvetic" command and the Helvetic editor.
   helvetic                 open the editor
   helvetic game.hel        run a program in this window (like "python game.py")
   helvetic edit game.hel   open a file in the editor
   helvetic check game.hel  look for mistakes without running
   helvetic --install       add Helvetic Script to this computer (Start menu, PATH, .hel files)
   The editor runs only on this computer (127.0.0.1). It is not a website. */
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const os = require('os');
const crypto = require('crypto');
const { spawn, execFileSync } = require('child_process');

const VERSION = '2.0.0';
const EMBED = global.__HELVETIC_EMBED; // filled in by build.js: { run32, runtime, editor, examples, icon }

// ------------------------------------------------------------------ language
function loadRun32() {
  const m1 = { exports: {} };
  new Function('module', 'exports', 'require', EMBED.run32)(m1, m1.exports, () => null);
  const Run32 = m1.exports;
  const m2 = { exports: {} };
  new Function('module', 'exports', 'require', EMBED.runtime)(m2, m2.exports, (p) => (/run32/.test(p) ? Run32 : require(p)));
  return m2.exports;
}

process.stdout.on('error', (e) => { if (e.code === 'EPIPE') process.exit(0); });
function say(s) { process.stdout.write(s + '\n'); }
function sayErr(s) { process.stderr.write(s + '\n'); }

function readSource(file) {
  if (!fs.existsSync(file)) { sayErr('Helvetic: can\'t find the file "' + file + '"'); process.exit(2); }
  return fs.readFileSync(file, 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
}

function showProblems(file, list, word) {
  const name = path.basename(file);
  list.forEach((e) => {
    sayErr(name + ', line ' + e.line + (e.col ? ':' + e.col : '') + ': ' + word + e.message);
    if (e.hint) sayErr('    ' + e.hint);
  });
}

function checkFile(file) {
  const Run32 = loadRun32();
  const res = Run32.compile(readSource(file), {});
  if (res.warnings && res.warnings.length) showProblems(file, res.warnings, 'warning: ');
  if (!res.ok) { showProblems(file, res.errors, ''); process.exit(1); }
  say(path.basename(file) + ': no mistakes found');
}

function runFile(file) {
  const Run32 = loadRun32();
  const src = readSource(file);
  let rl = null, failed = false;
  const ask = (q) => new Promise((ok) => {
    if (!rl) rl = require('readline').createInterface({ input: process.stdin, output: process.stdout });
    rl.question(q && !/\s$/.test(q) ? q + ' ' : (q || ''), (a) => { rl.close(); rl = null; ok(a); });
  });
  // /color and /cls (Helvetic Script 2) use the colours of the Windows terminal
  const ANSI = { white: 97, black: 90, red: 91, green: 92, blue: 94, yellow: 93, cyan: 96, magenta: 95, gray: 37, orange: 33, pink: 95, purple: 35 };
  let colour = null;
  const r = Run32.run(src, {
    print: (s) => say(colour ? '\x1b[' + colour + 'm' + s + '\x1b[0m' : s),
    cls: () => process.stdout.write('\x1b[2J\x1b[3J\x1b[H'),
    color: (c) => { colour = ANSI[c] || null; },
    ask,
    onError: (e) => { failed = true; sayErr(path.basename(file) + (e.line ? ', line ' + e.line : '') + ': ' + e.message); }
  });
  if (r.warnings && r.warnings.length) showProblems(file, r.warnings, 'warning: ');
  if (!r.ok) { showProblems(file, r.errors, ''); process.exit(1); }
  r.done.then(() => r.rt.fire('start')).then(() => { if (failed) process.exitCode = 1; });
}

// ------------------------------------------------------------------ Windows helpers
const isWin = process.platform === 'win32';
const ps = (script) => execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-STA', '-ExecutionPolicy', 'Bypass', '-Command', script],
  { encoding: 'utf8', windowsHide: true }).trim();
const psq = (s) => "'" + String(s).replace(/'/g, "''") + "'";

function fileDialog(kind, current) {
  if (!isWin) return null;
  const dir = current ? path.dirname(current) : path.join(os.homedir(), 'Documents');
  const name = current ? path.basename(current) : 'my program.hel';
  const script = 'Add-Type -AssemblyName System.Windows.Forms; ' +
    '$d = New-Object System.Windows.Forms.' + (kind === 'open' ? 'OpenFileDialog' : 'SaveFileDialog') + '; ' +
    "$d.Filter = 'Helvetic Script (*.hel)|*.hel|All files (*.*)|*.*'; " +
    '$d.InitialDirectory = ' + psq(dir) + '; ' + (kind === 'open' ? '' : '$d.FileName = ' + psq(name) + '; $d.DefaultExt = \'hel\'; ') +
    '$f = New-Object System.Windows.Forms.Form; $f.TopMost = $true; ' +
    "if ($d.ShowDialog($f) -eq 'OK') { [Console]::OutputEncoding = [Text.Encoding]::UTF8; Write-Output $d.FileName }";
  try { return ps(script) || null; } catch (e) { return null; }
}

function findBrowser() {
  if (!isWin) return null;
  const roots = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean);
  const rel = [['Microsoft', 'Edge', 'Application', 'msedge.exe'], ['Google', 'Chrome', 'Application', 'chrome.exe']];
  for (const r of rel) for (const root of roots) { const p = path.join(root, ...r); if (fs.existsSync(p)) return p; }
  return null;
}

function dataDir() {
  const base = isWin ? (process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local')) : path.join(os.homedir(), '.local', 'share');
  const d = path.join(base, 'Helvetic');
  fs.mkdirSync(d, { recursive: true });
  return d;
}

// ------------------------------------------------------------------ install
function install() {
  if (!isWin) { say('Installing only works on Windows.'); return; }
  const dir = path.join(process.env.LOCALAPPDATA, 'Programs', 'Helvetic');
  const exe = path.join(dir, 'helvetic.exe');
  fs.mkdirSync(dir, { recursive: true });
  if (path.resolve(process.execPath).toLowerCase() !== exe.toLowerCase()) fs.copyFileSync(process.execPath, exe);
  const ico = path.join(dir, 'helvetic.ico');
  fs.writeFileSync(ico, Buffer.from(EMBED.icon, 'base64'));
  const script = [
    '$dir = ' + psq(dir), '$exe = ' + psq(exe),
    // PATH for this user only
    "$p = [Environment]::GetEnvironmentVariable('Path', 'User'); if (-not $p) { $p = '' }",
    "if (($p -split ';') -notcontains $dir) { [Environment]::SetEnvironmentVariable('Path', ($p.TrimEnd(';') + ';' + $dir).TrimStart(';'), 'User') }",
    // .hel files open in the editor (this user only)
    "New-Item -Path 'HKCU:\\Software\\Classes\\.hel' -Force | Out-Null",
    "Set-ItemProperty -Path 'HKCU:\\Software\\Classes\\.hel' -Name '(default)' -Value 'Helvetic.Script'",
    "New-Item -Path 'HKCU:\\Software\\Classes\\Helvetic.Script\\shell\\open\\command' -Force | Out-Null",
    "Set-ItemProperty -Path 'HKCU:\\Software\\Classes\\Helvetic.Script' -Name '(default)' -Value 'Helvetic Script'",
    "New-Item -Path 'HKCU:\\Software\\Classes\\Helvetic.Script\\DefaultIcon' -Force | Out-Null",
    "Set-ItemProperty -Path 'HKCU:\\Software\\Classes\\Helvetic.Script\\DefaultIcon' -Name '(default)' -Value ($dir + '\\helvetic.ico')",
    "Set-ItemProperty -Path 'HKCU:\\Software\\Classes\\Helvetic.Script\\shell\\open\\command' -Name '(default)' -Value ('\"' + $exe + '\" edit \"%1\"')",
    // Start menu shortcut
    "$lnk = Join-Path ([Environment]::GetFolderPath('Programs')) 'Helvetic Script.lnk'",
    "$s = (New-Object -ComObject WScript.Shell).CreateShortcut($lnk); $s.TargetPath = $exe; $s.Arguments = 'edit'; $s.IconLocation = ($dir + '\\helvetic.ico'); $s.Description = 'Helvetic Script editor'; $s.Save()"
  ].join('; ');
  try { ps(script); } catch (e) { sayErr('Helvetic: something went wrong while installing: ' + e.message); return false; }
  say('Helvetic Script ' + VERSION + ' is installed.');
  say('  Start menu: Helvetic Script');
  say('  Command:    open a NEW Command Prompt and type  helvetic game.hel');
  say('  .hel files now open in the Helvetic editor.');
  return true;
}

function uninstall() {
  if (!isWin) return;
  const dir = path.join(process.env.LOCALAPPDATA, 'Programs', 'Helvetic');
  ps([
    '$dir = ' + psq(dir),
    "$p = [Environment]::GetEnvironmentVariable('Path', 'User'); if ($p) { [Environment]::SetEnvironmentVariable('Path', ((($p -split ';') | Where-Object { $_ -and $_ -ne $dir }) -join ';'), 'User') }",
    "Remove-Item -Path 'HKCU:\\Software\\Classes\\.hel' -Recurse -Force -ErrorAction SilentlyContinue",
    "Remove-Item -Path 'HKCU:\\Software\\Classes\\Helvetic.Script' -Recurse -Force -ErrorAction SilentlyContinue",
    "Remove-Item -Path (Join-Path ([Environment]::GetFolderPath('Programs')) 'Helvetic Script.lnk') -Force -ErrorAction SilentlyContinue"
  ].join('; '));
  say('Helvetic Script was removed from the Start menu, PATH and .hel files.');
  say('You can now delete the folder: ' + dir);
}

function isInstalled() {
  if (!isWin) return true;
  return fs.existsSync(path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Helvetic', 'helvetic.exe'));
}

// ------------------------------------------------------------------ editor
function editor(file, opts) {
  opts = opts || {};
  const token = crypto.randomBytes(18).toString('hex');
  let lastPing = Date.now(), browser = null, current = file ? path.resolve(file) : null;
  const page = EMBED.editor.replace('__HELVETIC_VERSION__', VERSION);
  const types = { '.js': 'text/javascript; charset=utf-8', '.html': 'text/html; charset=utf-8', '.png': 'image/png' };
  const send = (res, code, body, type) => {
    res.writeHead(code, { 'Content-Type': type || 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
    res.end(body);
  };
  const json = (res, obj) => send(res, 200, JSON.stringify(obj));
  const readBody = (req) => new Promise((ok, bad) => {
    let size = 0; const parts = [];
    req.on('data', (c) => { size += c.length; if (size > 5e6) { bad(new Error('too big')); req.destroy(); } else parts.push(c); });
    req.on('end', () => { try { ok(JSON.parse(Buffer.concat(parts).toString('utf8') || '{}')); } catch (e) { bad(e); } });
  });
  const load = (p) => ({ path: p, name: path.basename(p), text: fs.readFileSync(p, 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n') });

  const server = http.createServer(async (req, res) => {
    // Only this computer, and only the page that knows the secret token.
    const host = req.headers.host || '';
    if (!/^(127\.0\.0\.1|localhost):\d+$/.test(host)) return send(res, 403, '{}');
    const u = new URL(req.url, 'http://' + host);
    const prefix = '/' + token + '/';
    if (!u.pathname.startsWith(prefix)) return send(res, 404, 'Not here', 'text/plain');
    const route = u.pathname.slice(prefix.length);
    if (req.method === 'POST') {
      const origin = req.headers.origin;
      if (origin && origin !== 'http://' + host) return send(res, 403, '{}');
      if (!/application\/json/.test(req.headers['content-type'] || '')) return send(res, 415, '{}');
    }
    try {
      if (route === '' && req.method === 'GET') return send(res, 200, page, types['.html']);
      if (route === 'run32.js') return send(res, 200, EMBED.run32, types['.js']);
      if (route === 'runtime.js') return send(res, 200, EMBED.runtime, types['.js']);
      if (route === 'examples.js') return send(res, 200, EMBED.examples, types['.js']);
      if (route === 'icon.png') return send(res, 200, Buffer.from(EMBED.iconPng, 'base64'), types['.png']);
      if (route === 'ping') { lastPing = Date.now(); return json(res, { ok: true }); }
      if (route === 'bye' && req.method === 'POST') { json(res, { ok: true }); setTimeout(() => process.exit(0), 300); return; }
      if (route === 'start' && req.method === 'GET') {
        lastPing = Date.now();
        return json(res, { version: VERSION, file: current && fs.existsSync(current) ? load(current) : null, installed: isInstalled(), windows: isWin });
      }
      if (route === 'open' && req.method === 'POST') {
        const b = await readBody(req);
        const p = b.path ? path.resolve(b.path) : fileDialog('open', current);
        if (!p) return json(res, { cancelled: true });
        if (!fs.existsSync(p)) return json(res, { error: 'Can\'t find ' + p });
        current = p; return json(res, load(p));
      }
      if (route === 'save' && req.method === 'POST') {
        const b = await readBody(req);
        let p = b.path && !b.saveAs ? b.path : (b.typedPath || fileDialog('save', b.path || current));
        if (!p) return json(res, { cancelled: true });
        p = path.resolve(p); if (!/\.[a-z0-9]+$/i.test(p)) p += '.hel';
        fs.writeFileSync(p, String(b.text || '').replace(/\r?\n/g, isWin ? '\r\n' : '\n'), 'utf8');
        current = p; return json(res, { path: p, name: path.basename(p) });
      }
      if (route === 'install' && req.method === 'POST') {
        const out = [];
        const ok = installQuiet(out);
        return json(res, { ok: ok !== false, text: out.join('\n') });
      }
      return send(res, 404, '{}');
    } catch (e) { return send(res, 500, JSON.stringify({ error: e.message })); }
  });

  server.listen(opts.port || 0, '127.0.0.1', () => {
    const url = 'http://127.0.0.1:' + server.address().port + '/' + token + '/';
    if (opts.print) say(url);
    if (opts.noBrowser) return;
    const b = findBrowser();
    if (b) {
      const prof = path.join(dataDir(), 'window');
      browser = spawn(b, ['--app=' + url, '--user-data-dir=' + prof, '--window-size=1180,780', '--no-first-run', '--no-default-browser-check', '--disable-features=Translate'],
        { detached: false, stdio: 'ignore', windowsHide: false });
      browser.on('exit', () => setTimeout(() => process.exit(0), 1500));
      browser.on('error', () => openDefault(url));
    } else openDefault(url);
  });
  // Close when the editor window has been gone for a while.
  setInterval(() => { if (Date.now() - lastPing > (opts.idle || 20000)) process.exit(0); }, 3000).unref();
}

function installQuiet(out) {
  const keep = process.stdout.write.bind(process.stdout);
  process.stdout.write = (s) => { out.push(String(s).replace(/\n$/, '')); return true; };
  try { return install(); } finally { process.stdout.write = keep; }
}

function openDefault(url) {
  if (isWin) spawn('cmd.exe', ['/c', 'start', '', url], { stdio: 'ignore', windowsHide: true });
  else if (process.platform === 'darwin') spawn('open', [url], { stdio: 'ignore' });
  else spawn('xdg-open', [url], { stdio: 'ignore' }).on('error', () => say('Open this in your browser: ' + url));
}

// When opened by double-click, hide the black window and keep only the editor.
function editorDetached(file) {
  if (isWin && !process.env.HELVETIC_CHILD) {
    const args = ['edit'].concat(file ? [file] : []);
    const child = spawn(process.execPath, args, { detached: true, stdio: 'ignore', windowsHide: true, env: Object.assign({}, process.env, { HELVETIC_CHILD: '1' }) });
    child.unref();
    return;
  }
  editor(file);
}

// ------------------------------------------------------------------ command line
function help() {
  say('Helvetic Script ' + VERSION + ' - the Stick Hubs language');
  say('');
  say('  helvetic                  open the Helvetic editor');
  say('  helvetic game.hel         run a program');
  say('  helvetic edit game.hel    open a program in the editor');
  say('  helvetic check game.hel   look for mistakes without running');
  say('  helvetic --install        add Helvetic Script to the Start menu, PATH and .hel files');
  say('  helvetic --uninstall      take it away again');
  say('  helvetic --version        show the version');
  say('');
  say('Learn the language: https://stick-hubs.github.io/helvetic-docs.html');
}

function main(argv) {
  const a = argv[0];
  if (!a) return editorDetached(null);
  if (a === '-h' || a === '--help' || a === '/?' || a === 'help') return help();
  if (a === '-v' || a === '--version' || a === 'version') return say('Helvetic Script ' + VERSION);
  if (a === '--install' || a === 'install') return install();
  if (a === '--uninstall' || a === 'uninstall') return uninstall();
  if (a === 'edit') return process.env.HELVETIC_CHILD || !isWin ? editor(argv[1] || null) : editorDetached(argv[1] || null);
  if (a === '--serve') return editor(argv[1] || null, { noBrowser: true, print: true, port: +(process.env.HELVETIC_PORT || 0), idle: 1e9 }); // for testing
  if (a === 'check') { if (!argv[1]) { sayErr('Helvetic: which file? Try: helvetic check game.hel'); process.exit(2); } return checkFile(argv[1]); }
  if (a === 'run') { if (!argv[1]) { sayErr('Helvetic: which file? Try: helvetic run game.hel'); process.exit(2); } return runFile(argv[1]); }
  if (a.startsWith('-')) { sayErr('Helvetic: I don\'t know "' + a + '". Try: helvetic --help'); process.exit(2); }
  return runFile(a);
}

main(process.argv.slice(2));
