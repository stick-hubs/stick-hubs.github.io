// Builds Svizra: turns its Helvetic Script files (src/*.hel) into svizra.js.
// Run with:  node svizra/build.js
const fs = require('fs');
const path = require('path');
const Run32 = require('../run32/run32.js');

const here = __dirname;
const ENGINE = ['html.hel', 'css.hel', 'style.hel', 'layout.hel', 'boxes.hel'];
const SHELL = ['shell.hel'];

function build(files, before) {
  const parts = files.map(f => ({f, text: fs.readFileSync(path.join(here, 'src', f), 'utf8')}));
  if (before) parts.unshift({f: '(build)', text: before.trimEnd()});
  const src = parts.map(p => p.text).join('\n');
  const res = Run32.compile(src);
  if (!res.ok) {
    let off = 0;
    const where = line => {
      let o = 0;
      for (const p of parts) {
        const n = p.text.split('\n').length;
        if (line <= o + n) return `${p.f}:${line - o}`;
        o += n;
      }
      return String(line);
    };
    for (const e of res.errors) console.error(`${where(e.line)}:${e.col}  ${e.message}${e.hint ? '  (' + e.hint + ')' : ''}`);
    process.exit(1);
  }
  return res.js;
}

const engine = build(ENGINE);
// the script box's helper (bridge.js) gets a version number too, so browsers fetch the new one
const bridgeV = require('crypto').createHash('sha256').update(fs.readFileSync(path.join(here, 'bridge.js'))).digest('hex').slice(0, 10);
const shell = build(SHELL, `let BRIDGE_V = "${bridgeV}"\n`);
const out = `/* Svizra ${new Date().toISOString().slice(0, 10)}: the web engine by Helvetic Software.
   Made from Helvetic Script (svizra/src/*.hel) by svizra/build.js. Don't edit this file: edit the .hel files and build again. */
(function () {
  'use strict';
  var rt = Run32.makeRuntime({ print: function (t) { console.log(t); }, onError: function (e) { console.error(e); } });
  rt.guard = function () {};   // Svizra's loops are meant to run long on big pages
  var engine = (function () {
${engine}
  })();
  var shell = (function () {
${shell}
  })();
  engine(rt).then(function () { return shell(rt); }).catch(function (e) {
    console.error(e);
    var p = document.getElementById('sv-note');
    if (p) { p.textContent = 'Svizra couldn\\'t start: ' + (e && e.message); p.hidden = false; }
  });
})();
`;
fs.writeFileSync(path.join(here, 'svizra.js'), out);
// a new version number in the page, so browsers fetch the new svizra.js instead of an old saved copy
const v = require('crypto').createHash('sha256').update(out).digest('hex').slice(0, 10);
const page = path.join(here, 'index.html');
fs.writeFileSync(page, fs.readFileSync(page, 'utf8').replace(/src="svizra\.js(\?v=[0-9a-f]+)?"/, `src="svizra.js?v=${v}"`));
console.log('svizra.js:', out.length, 'bytes');
