// Builds dist/bundle.js, then (with "exe") dist/helvetic.exe: Windows Node with the bundle inside (Node single executable app).
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const SITE = '/home/claude/stick-hubs.github.io/run32/';
const src = (f) => fs.readFileSync(path.join(__dirname, 'src', f));
fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });

const embed = {
  run32: fs.readFileSync(SITE + 'run32.js', 'utf8'),
  runtime: fs.readFileSync(SITE + 'runtime.js', 'utf8'),
  examples: fs.readFileSync(SITE + 'examples.js', 'utf8'),
  editor: src('editor.html').toString('utf8'),
  icon: src('helvetic.ico').toString('base64'),
  iconPng: src('icon.png').toString('base64')
};
const bundle = 'global.__HELVETIC_EMBED = ' + JSON.stringify(embed) + ';\n' + src('main.js').toString('utf8');
fs.writeFileSync(path.join(__dirname, 'dist', 'bundle.js'), bundle);
console.log('bundle.js', bundle.length);

if (process.argv[2] !== 'exe') return;

// 1. The blob (made with this Node, which must be the same version as the Windows Node).
fs.writeFileSync(path.join(__dirname, 'dist', 'sea-config.json'), JSON.stringify({
  main: 'dist/bundle.js', output: 'dist/sea-prep.blob', disableExperimentalSEAWarning: true, useSnapshot: false, useCodeCache: false
}));
execFileSync(process.execPath, ['--experimental-sea-config', 'dist/sea-config.json'], { cwd: __dirname, stdio: 'inherit' });

// 2. Put the program inside a copy of Windows Node.
const winNode = path.join(__dirname, 'winnode', 'package', 'bin', 'node.exe');
const out = path.join(__dirname, 'dist', 'helvetic.exe');
fs.copyFileSync(winNode, out);
execFileSync(process.execPath, [require.resolve('postject/dist/cli.js'), out, 'NODE_SEA_BLOB', 'dist/sea-prep.blob',
  '--sentinel-fuse', 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2', '--overwrite'], { cwd: __dirname, stdio: 'inherit' });

// 3. The Helvetic icon and name. This drops Node's signature, which the injection already broke.
const ResEdit = require('resedit');
const exeObj = ResEdit.NtExecutable.from(fs.readFileSync(out), { ignoreCert: true });
const res = ResEdit.NtExecutableResource.from(exeObj);
const ico = ResEdit.Data.IconFile.from(src('helvetic.ico'));
const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
const gid = groups.length ? groups[0].id : 1, lang = groups.length ? groups[0].lang : 1033;
ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, gid, lang, ico.icons.map((i) => i.data));
const vi = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0];
const L = { lang: 1033, codepage: 1200 };
vi.setStringValues(L, {
  FileDescription: 'Helvetic Script', ProductName: 'Helvetic Script', CompanyName: 'Helvetic Software',
  OriginalFilename: 'helvetic.exe', InternalName: 'helvetic', LegalCopyright: '(c) 2026 Helvetic Software. Built on Node.js (MIT licence).'
});
vi.setFileVersion(1, 0, 0, 0, 1033); vi.setProductVersion(1, 0, 0, 0, 1033);
vi.outputToResourceEntries(res.entries);
res.outputResource(exeObj);
fs.writeFileSync(out, Buffer.from(exeObj.generate()));
console.log('helvetic.exe', fs.statSync(out).size);
