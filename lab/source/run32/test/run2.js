// Helvetic Script 2 tests
const Run32 = require('../runtime.js');
let pass = 0, fail = 0;
async function out(src, opts = {}) {
  const lines = [], ev = [];
  let err = null;
  const r = Run32.run(src, { print: s => lines.push(s), cls: () => ev.push('cls'), color: c => ev.push('color:' + c), onError: e => { err = e; }, ...opts });
  if (!r.ok) return { compile: r.errors.map(e => `${e.line}:${e.col} ${e.message}${e.hint ? ' | ' + e.hint : ''}`), version: r.version };
  await r.done; await new Promise(ok => setTimeout(ok, opts.wait || 30)); if (r.rt) r.rt.stop();
  return { lines, err: err && err.message, ev, version: r.version };
}
async function expect(name, src, want, opts) {
  const r = await out(src, opts);
  const ok = typeof want === 'function' ? want(r) : r.lines && JSON.stringify(r.lines) === JSON.stringify(want) && !r.err;
  if (ok) pass++; else { fail++; console.log('FAIL', name, JSON.stringify(r)); }
}
const cerr = re => r => r.compile && r.compile.some(m => re.test(m));
const H = '#helvetic 2\n';
(async () => {
  await expect('member', H + 'let p = {x: 1, name: "Ruprecht"}\np/x += 5\nprint(p/x)\nprint("Hi {p/name}!")', ['6', 'Hi Ruprecht!']);
  await expect('version reported', H + 'print(1)', r => r.version === 2);
  await expect('div', H + 'print(10 div 4)\nlet a = 9.0\na div= 3\nprint(a)\nprint(7 % 3)', ['2.5', '3', '1']);
  await expect('slash commands', H + '/print "Hello", 5\n/cls\n/color yellow\n/color "RED"\n/wait 0.01\n/print "after"', r => JSON.stringify(r.lines) === '["Hello 5","after"]' && r.ev.join() === 'cls,color:yellow,color:red');
  await expect('bad color', H + '/color sparkly', r => /doesn't know "sparkly"/.test(r.err || ''));
  await expect('command in block', H + 'if true { /print "in" }\nfor i in 1..=2 {\n  /print i\n}', ['in', '1', '2']);
  await expect('list chain', H + 'let big = [5, 12, 8]/filter(n => n > 10)\nprint(big)\nprint([1, 2, 3]/map(n => n * 2)/length)', ['[12]', '3']);
  await expect('chain over lines', H + 'let x = [1, 2, 3]/\n  map(n => n * 2)\nprint(x)', ['[2, 4, 6]']);
  await expect('text methods', H + 'print("hi"/upper())\nprint("Stick Hubs"/length)', ['HI', '10']);
  await expect('optional', H + 'let m = fromJson("null")\nprint(m?/x)', ['null']);
  await expect('class self', H + 'class Hero {\n  hp: int = 10\n  fn hit() { self/hp -= 1 }\n}\nlet h = Hero()\nh/hit()\nprint(h/hp)', ['9']);
  await expect('std math', H + 'use /std/math\nprint(math/round(2.6))\nprint(math/max(3, 9))', ['3', '9']);
  await expect('std random as', H + 'use /std/random as r\nprint(typeOf(r/int(1, 3)))\nprint(r/pick(["a"]))', ['int', 'a']);
  await expect('std text', H + 'use /std/text\nprint(text/reverse("abc"))\nprint(text/has("hello", "ell"))', ['cba', 'true']);
  await expect('comments still work', H + '// a comment\n/* block */ print(1) // end', ['1']);
  await expect('interp with div', H + 'let s = 9\nprint("half {s div 2}")', ['half 4.5']);
  await expect('header after comments', '// my game\n#helvetic 2\nlet p = {x: 2}\nprint(p/x)', ['2']);
  await expect('version option', 'let p = {x: 3}\nprint(p/x)', ['3'], { version: 2 });
  // friendly errors
  await expect('dot error', H + 'let p = {x: 1}\nprint(p.x)', cerr(/use \/ instead of \. \| Write p\/x instead of p\.x/));
  await expect('slash divide error', H + 'print(10 / 2)', cerr(/divides with div.*Write: 10 div 2/));
  await expect('/= error', H + 'let a = 4.0\na /= 2', cerr(/divides with div/));
  await expect('number member hint', H + 'let score = 10\nlet x = 2\nprint(score/x)', cerr(/int values have no "x" \| To divide, use div/));
  await expect('unknown command', H + '/jump 3', cerr(/no command \/jump.*Commands: \/print/));
  await expect('bad module', H + 'use /std/magic', cerr(/no module \/std\/magic.*Modules: \/std\/math/));
  await expect('div as name', H + 'let div = 3', cerr(/"div" means divide/));
  await expect('?. error', H + 'let m = fromJson("null")\nprint(m?.x)', cerr(/use \?\/ instead of \?\./));
  await expect('null hint uses ?/', H + 'let n: str? = null\nprint(n/length)', cerr(/\?\//));
  await expect('helvetic 3', '#helvetic 3\nprint(1)', cerr(/no Helvetic Script 3/));
  await expect('hash in v1', 'print(1)\n#helvetic 2', cerr(/very first line/));
  // version 1 is unchanged
  await expect('v1 divide', 'print(10 / 4)\nlet p = {x: 1}\nprint(p.x)', ['2.5', '1']);
  await expect('v1 explicit', '#helvetic 1\nlet div = 2\nprint(div)', ['2']);
  console.log(pass + ' passed, ' + fail + ' failed');
})();
