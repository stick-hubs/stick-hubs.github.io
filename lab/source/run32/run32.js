/* Helvetic Script: a better JavaScript, made for Stick Hubs.
   Run32.compile(source, options) -> { js, errors: [{line, col, message, hint}], ok }
   The output is plain JavaScript: an async function that takes the runtime (`__rt`). */
(function (root) {
  'use strict';

  // ================================================================ errors
  function R32Error(message, tok, hint) { this.message = message; this.line = tok ? tok.line : 0; this.col = tok ? tok.col : 0; this.hint = hint || ''; }

  function closest(word, list) {
    var best = null, bd = 3;
    list.forEach(function (w) {
      var d = dist(word.toLowerCase(), w.toLowerCase());
      if (d < bd) { bd = d; best = w; }
    });
    return best;
  }
  function dist(a, b) {
    if (Math.abs(a.length - b.length) > 3) return 9;
    var m = [], i, j;
    for (i = 0; i <= a.length; i++) m[i] = [i];
    for (j = 0; j <= b.length; j++) m[0][j] = j;
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return m[a.length][b.length];
  }

  // ================================================================ lexer
  var KEYWORDS = ['let', 'const', 'fn', 'return', 'if', 'else', 'while', 'for', 'in', 'break', 'continue', 'match', 'class', 'extends', 'self', 'super',
    'true', 'false', 'null', 'and', 'or', 'not', 'on', 'every', 'after', 'extern', 'use', 'as', 'is', 'try', 'catch', 'throw', 'await'];
  var PUNCT = ['..=', '...', '**=', '->', '=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '..', '+=', '-=', '*=', '/=', '%=', '**',
    '+', '-', '*', '/', '%', '<', '>', '=', '!', '?', ':', '.', ',', ';', '(', ')', '[', ']', '{', '}', '|', '&'];
  var CONTINUE_AFTER = { '+': 1, '-': 1, '*': 1, '/': 1, '%': 1, '**': 1, '==': 1, '!=': 1, '<': 1, '<=': 1, '>': 1, '>=': 1, '&&': 1, '||': 1, '??': 1,
    '=': 1, '+=': 1, '-=': 1, '*=': 1, '/=': 1, '%=': 1, '=>': 1, '->': 1, ',': 1, '.': 1, '?.': 1, ':': 1, '?': 1, '..': 1, '..=': 1, '|': 1, and: 1, or: 1, not: 1, '(': 1, '[': 1, '{': 1 };

  function lex(src) {
    var toks = [], i = 0, line = 1, col = 1, depth = [], seen = 0;
    function push(type, value, l, c, extra) { var t = { type: type, value: value, line: l, col: c }; if (extra) for (var k in extra) t[k] = extra[k]; toks.push(t); return t; }
    function adv(n) { for (var k = 0; k < n; k++) { if (src[i] === '\n') { line++; col = 1; } else col++; i++; } }
    while (i < src.length) {
      if (toks.length > seen) { toks[toks.length - 1].end = i; seen = toks.length; }
      var ch = src[i], l = line, c = col;
      if (ch === '\n') {
        adv(1);
        var last = toks[toks.length - 1];
        var inside = depth.length && depth[depth.length - 1] !== '{';
        // a line that starts with "." continues the line before (method chains)
        var rest = src.slice(i).match(/^[ \t\r]*(\.|\?\.)(?!\.)/);
        if (!inside && last && last.type !== 'nl' && !(last.type === 'op' && CONTINUE_AFTER[last.value] && last.value !== '}' ) && !(last.type === 'kw' && CONTINUE_AFTER[last.value]) && !rest) push('nl', '\n', l, c);
        continue;
      }
      if (ch === ' ' || ch === '\t' || ch === '\r') { adv(1); continue; }
      if (ch === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') adv(1); continue; }
      if (ch === '/' && src[i + 1] === '*') {
        var end = src.indexOf('*/', i + 2);
        if (end < 0) throw new R32Error('This comment never ends', { line: l, col: c }, 'Close it with */');
        adv(end + 2 - i); continue;
      }
      if (/[0-9]/.test(ch)) {
        var m = /^(0x[0-9a-fA-F_]+|[0-9][0-9_]*(\.[0-9][0-9_]*)?([eE][+-]?[0-9]+)?)/.exec(src.slice(i));
        var txt = m[0];
        // "1..5" is a range, not the number 1.
        if (/\.$/.test(txt)) txt = txt.slice(0, -1);
        if (src.slice(i + txt.length, i + txt.length + 2) === '..' && txt.indexOf('.') > 0) txt = txt.split('.')[0];
        var isFloat = /[.eE]/.test(txt) && !/^0x/.test(txt);
        push('num', txt.replace(/_/g, ''), l, c, { float: isFloat });
        adv(txt.length); continue;
      }
      if (/[A-Za-z_]/.test(ch)) {
        var w = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i))[0];
        push(KEYWORDS.indexOf(w) >= 0 ? 'kw' : 'id', w, l, c);
        adv(w.length); continue;
      }
      if (ch === '"' || ch === "'") {
        // strings: "Hi {name}" puts values inside; {{ and }} write real braces; '…' has no {…}
        var q = ch, parts = [], buf = '', interp = q === '"';
        adv(1);
        while (true) {
          if (i >= src.length || src[i] === '\n') throw new R32Error('This text never ends', { line: l, col: c }, 'Add a closing ' + q + ' on the same line');
          var d = src[i];
          if (d === q) { adv(1); break; }
          if (d === '\\') {
            var e = src[i + 1], map = { n: '\n', t: '\t', r: '\r', '\\': '\\', '"': '"', "'": "'", '{': '{', '}': '}', '0': '\0' };
            if (e === 'u' && /^[0-9a-fA-F]{4}/.test(src.slice(i + 2))) { buf += String.fromCharCode(parseInt(src.substr(i + 2, 4), 16)); adv(6); continue; }
            if (!(e in map)) throw new R32Error('Unknown escape \\' + e, { line: line, col: col }, 'Use \\n, \\t, \\\\, \\" or \\{');
            buf += map[e]; adv(2); continue;
          }
          if (interp && d === '{' && src[i + 1] === '{') { buf += '{'; adv(2); continue; }
          if (interp && d === '}' && src[i + 1] === '}') { buf += '}'; adv(2); continue; }
          if (interp && d === '{') {
            parts.push(buf); buf = '';
            var start = i + 1, nest = 0, sl = line, sc = col + 1;
            adv(1);
            while (i < src.length && !(src[i] === '}' && nest === 0)) {
              if (src[i] === '{') nest++;
              if (src[i] === '}') nest--;
              if (src[i] === '\n') throw new R32Error('A {…} inside text must end on the same line', { line: sl, col: sc });
              adv(1);
            }
            parts.push({ code: src.slice(start, i), line: sl, col: sc });
            adv(1); continue;
          }
          buf += d; adv(1);
        }
        parts.push(buf);
        push('str', parts, l, c);
        continue;
      }
      var p = null;
      for (var k = 0; k < PUNCT.length; k++) if (src.substr(i, PUNCT[k].length) === PUNCT[k]) { p = PUNCT[k]; break; }
      if (!p) throw new R32Error('Helvetic Script doesn\'t know the character "' + ch + '"', { line: l, col: c });
      if (p === '(' || p === '[' || p === '{') depth.push(p);
      if (p === ')' || p === ']' || p === '}') depth.pop();
      push('op', p, l, c);
      adv(p.length);
    }
    if (toks.length > seen) toks[toks.length - 1].end = i;
    push('nl', '\n', line, col);
    push('eof', '', line, col);
    return toks;
  }

  // ================================================================ Helvetic Script 2
  // Version 2 is written differently but means the same things, so it is turned into version 1 tokens here:
  //   player/x  -> player.x        a div b  -> a / b        x div= 2 -> x /= 2       a?/b -> a?.b
  //   /print "hi"  -> print("hi")   (a / at the start of a line is a command)
  //   use /std/math  -> use "hs:std/math" as math
  var V2_COMMANDS = { print: 'print', wait: 'wait', cls: '__cls', color: '__color' };
  var V2_MODULES = ['std/math', 'std/random', 'std/text', 'std/time'];
  function isValueEnd(t) {
    if (!t) return false;
    if (t.type === 'id' || t.type === 'num' || t.type === 'str') return true;
    if (t.type === 'kw') return ['self', 'super', 'true', 'false', 'null'].indexOf(t.value) >= 0;
    return t.type === 'op' && (t.value === ')' || t.value === ']');
  }
  function v2err(msg, tok, hint) { var e = new R32Error(msg, tok, hint); e.v2 = true; return e; }
  function toV2(toks, mode) {
    var out = [], i, t;
    function mk(type, value, at) { return { type: type, value: value, line: at.line, col: at.col }; }
    function lineStart(prev) { return !prev || prev.type === 'nl' || (prev.type === 'op' && (prev.value === '{' || prev.value === ';')); }
    for (i = 0; i < toks.length; i++) {
      t = toks[i];
      var prev = out[out.length - 1], nx = toks[i + 1];
      if (t.type === 'op' && t.value === '.') {
        var a = prev && prev.type !== 'op' ? prev.value : 'thing', b = nx && (nx.type === 'id' || nx.type === 'kw') ? nx.value : 'name';
        throw v2err('In Helvetic Script 2, use / instead of .', t, 'Write ' + a + '/' + b + ' instead of ' + a + '.' + b);
      }
      if (t.type === 'op' && t.value === '?.') throw v2err('In Helvetic Script 2, use ?/ instead of ?.', t);
      if (t.type === 'op' && t.value === '/=') throw v2err('Helvetic Script 2 divides with div', t, 'Write: x div= 2   (or x = x div 2)');
      if (t.type === 'id' && t.value === 'div') {
        if (prev && prev.type === 'kw' && (prev.value === 'let' || prev.value === 'const' || prev.value === 'fn' || prev.value === 'for')) throw v2err('"div" means divide in Helvetic Script 2, so it can\'t be a name', t, 'Pick another name, like "parts"');
        if (nx && nx.type === 'op' && nx.value === '=') { out.push(mk('op', '/=', t)); i++; continue; }
        out.push(mk('op', '/', t)); continue;
      }
      if (t.type === 'op' && t.value === '?' && nx && nx.type === 'op' && nx.value === '/' && nx.line === t.line && nx.col === t.col + 1 && isValueEnd(prev)) {
        var nm = toks[i + 2];
        if (!nm || (nm.type !== 'id' && nm.type !== 'kw')) throw v2err('Expected a field or method name after "?/"', nm || t);
        out.push(mk('op', '?.', t)); i++; continue;
      }
      if (t.type === 'op' && t.value === '/') {
        if (isValueEnd(prev)) {
          if (nx && (nx.type === 'id' || nx.type === 'kw') && nx.value !== 'div') { out.push(mk('op', '.', t)); continue; }
          throw v2err('Helvetic Script 2 divides with div, because / means "inside"', t, 'Write: ' + (prev.type === 'op' ? 'a' : prev.value) + ' div ' + (nx && nx.type !== 'op' && nx.type !== 'nl' ? (nx.type === 'str' ? '…' : nx.value) : 'b'));
        }
        if (prev && prev.type === 'kw' && prev.value === 'use' && mode !== 'expr') {
          // use /std/math [as name]
          var path = [], j = i, last = null;
          while (toks[j] && toks[j].type === 'op' && toks[j].value === '/') {
            var seg = toks[j + 1];
            if (!seg || seg.type !== 'id') throw v2err('Expected a module name after /', seg || toks[j], 'Example: use /std/math');
            path.push(seg.value); last = seg; j += 2;
          }
          var p = path.join('/');
          if (V2_MODULES.indexOf(p) < 0) throw v2err('There is no module /' + p, t, 'Modules: ' + V2_MODULES.map(function (m) { return '/' + m; }).join(', '));
          out.push(mk('str', ['hs:' + p], t));
          if (!(toks[j] && toks[j].type === 'kw' && toks[j].value === 'as')) { out.push(mk('kw', 'as', last)); out.push(mk('id', path[path.length - 1], last)); }
          i = j - 1; continue;
        }
        if (mode !== 'expr' && lineStart(prev)) {
          var cmd = nx;
          if (!cmd || cmd.type !== 'id' || !V2_COMMANDS[cmd.value]) {
            throw v2err(cmd && (cmd.type === 'id' || cmd.type === 'kw') ? 'Helvetic Script 2 has no command /' + cmd.value : 'A / at the start of a line is a command, like /print', t,
              'Commands: /print, /cls, /wait, /color. To carry on from the line above, put the / at the end of that line');
          }
          out.push(mk('id', V2_COMMANDS[cmd.value], cmd)); out.push(mk('op', '(', cmd));
          // everything up to the end of the line goes inside the ( )
          var depth = 0, k = i + 2;
          for (; k < toks.length; k++) {
            var u = toks[k];
            if (u.type === 'op' && (u.value === '(' || u.value === '[' || u.value === '{')) depth++;
            else if (u.type === 'op' && (u.value === ')' || u.value === ']' || u.value === '}')) { if (depth === 0) break; depth--; }
            else if (depth === 0 && (u.type === 'nl' || u.type === 'eof' || (u.type === 'op' && u.value === ';'))) break;
          }
          var argToks = toks.slice(i + 2, k);
          // /color yellow: a single plain word is a colour name, no quotes needed
          if (cmd.value === 'color' && argToks.length === 1 && argToks[0].type === 'id') argToks = [mk('str', [argToks[0].value], argToks[0])];
          var inner = toV2(argToks, 'expr');
          for (var q = 0; q < inner.length; q++) out.push(inner[q]);
          out.push(mk('op', ')', toks[k] || cmd));
          i = k - 1; continue;
        }
        throw v2err('A / can\'t go here', t, 'In Helvetic Script 2, / means "inside" (player/x) or starts a command (/print). To divide, use div');
      }
      out.push(t);
    }
    return out;
  }
  // Turn Helvetic Script 1 code into Helvetic Script 2 code, keeping the spacing and comments.
  function upgrade(src, opts) {
    opts = opts || {};
    src = String(src || '').replace(/\r\n?/g, '\n');
    var d = detectVersion(src);
    if (d.version === 2) return { ok: true, code: src, changes: 0 };
    var edits = [];
    function lineStarts(text) { var a = [0]; for (var k = 0; k < text.length; k++) if (text[k] === '\n') a.push(k + 1); return a; }
    function work(text, base) {
      var toks, ls = lineStarts(text);
      try { toks = lex(text); } catch (e) { throw e; }
      var off = function (t) { return ls[t.line - 1] + t.col - 1; };
      for (var k = 0; k < toks.length; k++) {
        var t = toks[k], at = base + off(t), prev = toks[k - 1];
        if (t.type === 'op' && (t.value === '.' || t.value === '?.')) {
          var lineHead = /^[ \t]*$/.test(text.slice(ls[t.line - 1], off(t)));
          if (lineHead && prev && prev.type !== 'nl' && prev.end != null) {
            // a line starting with .method() carries on the line above: move the / to the end of that line
            edits.push({ at: at, len: t.value.length, text: '' });
            edits.push({ at: base + prev.end, len: 0, text: t.value === '?.' ? '?/' : '/' });
          } else edits.push({ at: at, len: t.value.length, text: t.value === '?.' ? '?/' : '/' });
        } else if (t.type === 'op' && t.value === '/') {
          var before = text[off(t) - 1], after = text[off(t) + 1];
          edits.push({ at: at, len: 1, text: (before === ' ' ? '' : ' ') + 'div' + (after === ' ' ? '' : ' ') });
        } else if (t.type === 'op' && t.value === '/=') {
          edits.push({ at: at, len: 2, text: (text[off(t) - 1] === ' ' ? '' : ' ') + 'div=' });
        } else if (t.type === 'id' && t.value === 'div' && !(prev && prev.type === 'op' && (prev.value === '.' || prev.value === '?.'))) {
          edits.push({ at: at, len: 3, text: 'div_' });
        } else if (t.type === 'str') {
          t.value.forEach(function (p) { if (typeof p !== 'string') work(p.code, base + ls[p.line - 1] + p.col - 1); });
        }
      }
    }
    try { work(d.src, 0); } catch (e) {
      if (e instanceof R32Error) return { ok: false, code: src, changes: 0, errors: [e] };
      throw e;
    }
    var out = d.src;
    edits.sort(function (a, b) { return b.at - a.at; }).forEach(function (e) { out = out.slice(0, e.at) + e.text + out.slice(e.at + e.len); });
    if (opts.header) out = '#helvetic 2\n' + out;
    return { ok: true, code: out, changes: edits.length };
  }
  // "#helvetic 2" on the first line picks the version. It is blanked out so the line numbers stay the same.
  function detectVersion(src) {
    var m = /^((?:[ \t]*(?:\/\/[^\n]*)?\n)*)[ \t]*#helvetic[ \t]+(\d+)[ \t]*(?:\/\/[^\n]*)?(?=\n|$)/.exec(src);
    if (!m) return { version: 0, src: src };
    return { version: +m[2], src: src.slice(0, m[1].length) + src.slice(m[0].length) };
  }

  // ================================================================ parser
  function Parser(toks) { this.t = toks; this.i = 0; }
  Parser.prototype = {
    peek: function (o) { return this.t[this.i + (o || 0)]; },
    next: function () { return this.t[this.i++]; },
    is: function (v, type) { var t = this.peek(); return t.value === v && (!type || t.type === type) && (t.type === 'op' || t.type === 'kw' || type); },
    eat: function (v) { if (this.is(v)) return this.next(); return null; },
    expect: function (v, what) {
      var t = this.peek();
      if (this.is(v)) return this.next();
      throw new R32Error('Expected "' + v + '"' + (what ? ' ' + what : '') + ', but found ' + this.describe(t), t);
    },
    describe: function (t) { return t.type === 'eof' ? 'the end of the code' : t.type === 'nl' ? 'the end of the line' : t.type === 'str' ? 'text' : '"' + t.value + '"'; },
    nl: function () { while (this.peek().type === 'nl' || this.is(';')) this.next(); },
    ident: function (what) {
      var t = this.peek();
      if (t.type === 'id') return this.next();
      if (t.type === 'kw') throw new R32Error('"' + t.value + '" is a Helvetic Script keyword, so it can\'t be used as ' + (what || 'a name'), t, 'Pick another name, like "my' + t.value[0].toUpperCase() + t.value.slice(1) + '"');
      throw new R32Error('Expected ' + (what || 'a name') + ', but found ' + this.describe(t), t);
    },
    endStmt: function () {
      var t = this.peek();
      if (t.type === 'nl' || this.is(';')) { this.nl(); return; }
      if (t.type === 'eof' || this.is('}')) return;
      throw new R32Error('Unexpected ' + this.describe(t) + ' here', t, 'Put each statement on its own line, or separate them with ;');
    },

    program: function () {
      var body = [];
      this.nl();
      while (this.peek().type !== 'eof') { body.push(this.stmt()); this.nl(); }
      return { k: 'Program', body: body };
    },
    block: function () {
      var start = this.expect('{', 'to start a block');
      var body = [];
      this.nl();
      while (!this.is('}')) {
        if (this.peek().type === 'eof') throw new R32Error('This block is never closed', start, 'Add a } to close the { on line ' + start.line);
        body.push(this.stmt()); this.nl();
      }
      this.next();
      return body;
    },
    type: function () {
      var t = this.peek(), ty;
      if (this.eat('[')) { ty = { arr: this.type() }; this.expect(']'); }
      else if (this.is('fn')) { this.next(); this.expect('('); var ps = []; while (!this.is(')')) { ps.push(this.type()); if (!this.eat(',')) break; } this.expect(')'); var ret = this.eat('->') ? this.type() : 'void'; ty = { fn: ps, ret: ret }; }
      else if (this.is('null')) { this.next(); ty = { name: 'null' }; }
      else ty = { name: this.ident('a type').value };
      while (this.is('[') && this.peek(1).value === ']') { this.next(); this.next(); ty = { arr: ty }; }
      if (this.eat('?')) ty = { opt: ty };
      ty.tok = t;
      return ty;
    },
    stmt: function () {
      var t = this.peek(), s;
      if (t.type === 'kw') switch (t.value) {
        case 'let': case 'const': {
          this.next();
          var name = this.ident('a variable name'), type = this.eat(':') ? this.type() : null;
          if (!this.is('=')) {
            if (t.value === 'const') throw new R32Error('A const needs a value', name, 'Write: const ' + name.value + ' = …');
            if (!type) throw new R32Error('Give "' + name.value + '" a value or a type', name, 'Write: let ' + name.value + ' = 0   or   let ' + name.value + ': int');
            s = { k: 'Let', tok: t, name: name.value, ntok: name, type: type, value: null, isConst: false };
          } else { this.next(); this.nl(); s = { k: 'Let', tok: t, name: name.value, ntok: name, type: type, value: this.expr(), isConst: t.value === 'const' }; }
          this.endStmt(); return s;
        }
        case 'fn':
          if (this.peek(1).type === 'id') { this.next(); var fname = this.ident(); var f = this.fnRest(t); f.k = 'FnDecl'; f.name = fname.value; f.ntok = fname; this.endStmt(); return f; }
          break;
        case 'class': return this.classDecl();
        case 'if': this.next(); s = this.ifRest(t); return s;
        case 'while': this.next(); s = { k: 'While', tok: t, test: this.expr(), body: this.block() }; this.endStmt(); return s;
        case 'for': {
          this.next();
          var v = this.ident('a loop variable'), v2 = null;
          if (this.eat(',')) v2 = this.ident('a second loop variable');
          this.expect('in', 'after the loop variable');
          var it = this.expr();
          s = { k: 'For', tok: t, name: v.value, ntok: v, name2: v2 && v2.value, iter: it, body: this.block() };
          this.endStmt(); return s;
        }
        case 'return': this.next(); s = { k: 'Return', tok: t, value: (this.peek().type === 'nl' || this.is('}') || this.peek().type === 'eof') ? null : this.expr() }; this.endStmt(); return s;
        case 'break': case 'continue': this.next(); s = { k: t.value === 'break' ? 'Break' : 'Continue', tok: t }; this.endStmt(); return s;
        case 'throw': this.next(); s = { k: 'Throw', tok: t, value: this.expr() }; this.endStmt(); return s;
        case 'try': {
          this.next();
          var body = this.block(), cname = null, cbody = null;
          this.nlIf('catch');
          if (this.eat('catch')) { if (this.peek().type === 'id') cname = this.next().value; cbody = this.block(); }
          else throw new R32Error('A try needs a catch block after it', t);
          s = { k: 'Try', tok: t, body: body, cname: cname, cbody: cbody }; this.endStmt(); return s;
        }
        case 'on': {
          this.next();
          var ev = this.ident('an event name, like start, frame, key or click'), args = [];
          if (this.eat('(')) { while (!this.is(')')) { args.push(this.expr()); if (!this.eat(',')) break; } this.expect(')'); }
          s = { k: 'On', tok: t, event: ev.value, etok: ev, args: args, body: this.block() }; this.endStmt(); return s;
        }
        case 'every': case 'after': this.next(); s = { k: t.value === 'every' ? 'Every' : 'After', tok: t, secs: this.expr(), body: this.block() }; this.endStmt(); return s;
        case 'extern': {
          this.next();
          var en = this.ident('a JavaScript name');
          s = { k: 'Extern', tok: t, name: en.value, type: this.eat(':') ? this.type() : { name: 'any' } }; this.endStmt(); return s;
        }
        case 'use': {
          this.next();
          var u = this.peek();
          if (u.type !== 'str') throw new R32Error('use needs the address of a JavaScript module in quotes', u, 'Example: use "https://esm.sh/canvas-confetti" as confetti');
          this.next();
          this.expect('as', 'to give the module a name');
          var an = this.ident('a name for the module');
          s = { k: 'Use', tok: t, url: u.value.join(''), name: an.value }; this.endStmt(); return s;
        }
      }
      var e = this.expr();
      var op = this.peek();
      if (op.type === 'op' && ['=', '+=', '-=', '*=', '/=', '%=', '**='].indexOf(op.value) >= 0) {
        if (['Name', 'Member', 'Index'].indexOf(e.k) < 0) throw new R32Error('You can only put a value into a variable, a field or a list item', op);
        this.next(); this.nl();
        s = { k: 'Assign', tok: op, op: op.value, target: e, value: this.expr() };
      } else s = { k: 'ExprStmt', tok: t, expr: e };
      this.endStmt();
      return s;
    },
    nlIf: function (word) { var j = this.i; while (this.t[j].type === 'nl') j++; if (this.t[j].value === word) this.i = j; },
    ifRest: function (t) {
      var test = this.expr(), then = this.block(), els = null;
      this.nlIf('else');
      if (this.eat('else')) {
        if (this.is('if')) { var t2 = this.next(); els = [this.ifRest(t2)]; return { k: 'If', tok: t, test: test, then: then, els: els }; }
        els = this.block();
      }
      var s = { k: 'If', tok: t, test: test, then: then, els: els };
      this.endStmt();
      return s;
    },
    params: function () {
      var ps = [];
      this.expect('(');
      this.nl();
      while (!this.is(')')) {
        var n = this.ident('a parameter name'), ty = this.eat(':') ? this.type() : null, def = null;
        if (this.eat('=')) def = this.expr();
        ps.push({ name: n.value, tok: n, type: ty, def: def });
        this.nl();
        if (!this.eat(',')) break;
        this.nl();
      }
      this.expect(')', 'to close the parameter list');
      return ps;
    },
    fnRest: function (t) {
      var ps = this.params(), ret = this.eat('->') ? this.type() : null;
      return { tok: t, params: ps, ret: ret, body: this.block() };
    },
    classDecl: function () {
      var t = this.next(), name = this.ident('a class name'), sup = null;
      if (this.eat('extends')) sup = this.ident('the class to extend');
      this.expect('{', 'to start the class');
      var fields = [], methods = [];
      this.nl();
      while (!this.is('}')) {
        if (this.peek().type === 'eof') throw new R32Error('The class ' + name.value + ' is never closed', t);
        if (this.is('fn')) {
          var ft = this.next(), mn = this.peek().type === 'kw' && this.peek().value === 'new' ? this.next() : this.ident('a method name');
          var m = this.fnRest(ft); m.name = mn.value; m.ntok = mn; methods.push(m);
        } else {
          var isConst = !!this.eat('const'); if (!isConst) this.eat('let');
          var fn2 = this.ident('a field name'), fty = this.eat(':') ? this.type() : null, fdef = null;
          if (this.eat('=')) fdef = this.expr();
          if (!fty && !fdef) throw new R32Error('Give the field "' + fn2.value + '" a type or a starting value', fn2, 'Example: ' + fn2.value + ': int = 0');
          fields.push({ name: fn2.value, tok: fn2, type: fty, def: fdef, isConst: isConst });
        }
        this.nl();
      }
      this.next();
      var s = { k: 'Class', tok: t, name: name.value, ntok: name, sup: sup && sup.value, stok: sup, fields: fields, methods: methods };
      this.endStmt();
      return s;
    },

    // ---------- expressions (lowest to highest)
    expr: function () { return this.ternary(); },
    ternary: function () {
      var e = this.binary(0);
      if (this.is('?')) {
        var t = this.next(); this.nl();
        var a = this.expr(); this.nl();
        this.expect(':', 'in a ? b : c'); this.nl();
        return { k: 'Cond', tok: t, test: e, a: a, b: this.expr() };
      }
      return e;
    },
    binary: function (lvl) {
      var LV = [['??'], ['or', '||'], ['and', '&&'], ['==', '!='], ['<', '<=', '>', '>=', 'is'], ['..', '..='], ['+', '-'], ['*', '/', '%']];
      if (lvl >= LV.length) return this.power();
      var left = this.binary(lvl + 1);
      while (true) {
        var t = this.peek();
        if (!((t.type === 'op' || t.type === 'kw') && LV[lvl].indexOf(t.value) >= 0)) break;
        this.next(); this.nl();
        if (t.value === 'is') { var ty = this.type(); left = { k: 'Is', tok: t, value: left, type: ty }; continue; }
        var right = this.binary(lvl + 1);
        left = t.value === '..' || t.value === '..=' ? { k: 'Range', tok: t, from: left, to: right, incl: t.value === '..=' } : { k: 'Bin', tok: t, op: t.value, a: left, b: right };
      }
      return left;
    },
    power: function () {
      var base = this.unary();
      if (this.is('**')) { var t = this.next(); this.nl(); return { k: 'Bin', tok: t, op: '**', a: base, b: this.power() }; }
      return base;
    },
    unary: function () {
      var t = this.peek();
      if (this.is('-') || this.is('!') || this.is('not') || this.is('+')) { this.next(); return { k: 'Unary', tok: t, op: t.value === 'not' ? '!' : t.value, a: this.unary() }; }
      if (this.is('await')) { this.next(); return { k: 'Await', tok: t, a: this.unary() }; }
      return this.postfix(this.primary());
    },
    postfix: function (e) {
      while (true) {
        var t = this.peek();
        if (this.is('(')) {
          this.next(); this.nl();
          var args = [];
          while (!this.is(')')) {
            var named = null;
            if (this.peek().type === 'id' && this.peek(1).value === ':' && this.peek(1).type === 'op') { named = this.next().value; this.next(); }
            args.push({ name: named, value: this.expr() }); this.nl();
            if (!this.eat(',')) break;
            this.nl();
          }
          this.expect(')', 'to close the call');
          e = { k: 'Call', tok: t, callee: e, args: args };
        } else if (this.is('[')) {
          this.next(); this.nl();
          var ix = this.expr(); this.nl();
          this.expect(']');
          e = { k: 'Index', tok: t, obj: e, index: ix };
        } else if (this.is('.') || this.is('?.')) {
          this.next();
          var n = this.peek();
          if (n.type !== 'id' && n.type !== 'kw') throw new R32Error('Expected a field or method name after "' + t.value + '"', n);
          this.next();
          e = { k: 'Member', tok: n, obj: e, name: n.value, opt: t.value === '?.' };
        } else break;
      }
      return e;
    },
    primary: function () {
      var t = this.peek();
      if (t.type === 'num') { this.next(); return { k: 'Num', tok: t, value: t.value, float: t.float }; }
      if (t.type === 'str') {
        this.next();
        var me = this, parts = t.value.map(function (p) {
          if (typeof p === 'string') return p;
          if (!p.code.trim()) throw new R32Error('Empty {} inside text', { line: p.line, col: p.col }, 'Write {{}} for real braces');
          var subToks = lex(p.code).map(function (tk) { if (tk.line === 1) tk.col += p.col - 1; tk.line += p.line - 1; return tk; });
          var sub = new Parser(me.v2 ? toV2(subToks, 'expr') : subToks); sub.v2 = me.v2;
          var ex = sub.expr();
          return ex;
        });
        return { k: 'Str', tok: t, parts: parts };
      }
      if (t.type === 'id') {
        this.next();
        // x => x * 2
        if (this.is('=>')) { this.next(); return this.lambdaBody(t, [{ name: t.value, tok: t, type: null }]); }
        return { k: 'Name', tok: t, name: t.value };
      }
      if (t.type === 'kw') switch (t.value) {
        case 'true': case 'false': this.next(); return { k: 'Bool', tok: t, value: t.value === 'true' };
        case 'null': this.next(); return { k: 'Null', tok: t };
        case 'self': this.next(); return { k: 'Self', tok: t };
        case 'super': this.next(); return { k: 'Super', tok: t };
        case 'fn': this.next(); var f = this.fnRest(t); f.k = 'Lambda'; return f;
        case 'match': return this.matchExpr();
        case 'if': throw new R32Error('"if" can\'t be used inside an expression', t, 'Use cond ? a : b, or match');
      }
      if (this.is('(')) {
        // lambda (a, b) => … or a group (…)
        if (this.looksLikeLambda()) { var ps = this.params(); var ret = this.eat('->') ? this.type() : null; this.expect('=>'); var lam = this.lambdaBody(t, ps); lam.ret = ret; return lam; }
        this.next(); this.nl();
        var inner = this.expr(); this.nl();
        this.expect(')', 'to close the bracket');
        return { k: 'Group', tok: t, e: inner };
      }
      if (this.is('[')) {
        this.next(); this.nl();
        var items = [];
        while (!this.is(']')) { items.push(this.is('...') ? { k: 'Spread', tok: this.next(), e: this.expr() } : this.expr()); this.nl(); if (!this.eat(',')) break; this.nl(); }
        this.expect(']', 'to close the list');
        return { k: 'List', tok: t, items: items };
      }
      if (this.is('{')) {
        this.next(); this.nl();
        var props = [];
        while (!this.is('}')) {
          var kt = this.peek(), key;
          if (kt.type === 'id' || kt.type === 'kw') key = this.next().value;
          else if (kt.type === 'str' && kt.value.length === 1) { this.next(); key = kt.value[0]; }
          else throw new R32Error('Expected a field name in this object', kt);
          var val = this.eat(':') ? (this.nl(), this.expr()) : { k: 'Name', tok: kt, name: key };
          props.push({ key: key, tok: kt, value: val });
          this.nl();
          if (!this.eat(',')) break;
          this.nl();
        }
        this.expect('}', 'to close the object');
        return { k: 'Obj', tok: t, props: props };
      }
      throw new R32Error('Unexpected ' + this.describe(t), t, t.value === '=' ? 'To compare two things use ==' : '');
    },
    looksLikeLambda: function () {
      var j = this.i + 1, depth = 1;
      while (depth && this.t[j].type !== 'eof') { var v = this.t[j].value; if (this.t[j].type === 'op') { if (v === '(') depth++; if (v === ')') depth--; } j++; }
      var after = this.t[j];
      return after && after.type === 'op' && (after.value === '=>' || after.value === '->');
    },
    lambdaBody: function (t, ps) {
      if (this.is('{')) return { k: 'Lambda', tok: t, params: ps, ret: null, body: this.block() };
      this.nl();
      var e = this.expr();
      return { k: 'Lambda', tok: t, params: ps, ret: null, body: [{ k: 'Return', tok: t, value: e }], arrowExpr: true };
    },
    matchExpr: function () {
      var t = this.next(), subject = this.expr(), arms = [];
      this.expect('{', 'after match'); this.nl();
      while (!this.is('}')) {
        var pats = [], at = this.peek();
        do {
          this.nl();
          if (this.peek().type === 'id' && this.peek().value === '_') { this.next(); pats.push({ k: 'Any' }); }
          else if (this.is('is')) { this.next(); pats.push({ k: 'IsPat', type: this.type() }); }
          else { var p = this.binary(5); pats.push(p.k === 'Range' ? { k: 'RangePat', r: p } : { k: 'Val', e: p }); }
        } while (this.eat('|'));
        var guard = null;
        if (this.eat('if')) guard = this.expr();
        this.expect('=>', 'after the match pattern');
        this.nl();
        var body = this.is('{') ? { block: this.block() } : { e: this.expr() };
        arms.push({ tok: at, pats: pats, guard: guard, body: body });
        this.nl(); this.eat(','); this.nl();
      }
      this.next();
      return { k: 'Match', tok: t, subject: subject, arms: arms };
    }
  };

  // ================================================================ types
  var T = { int: 'int', float: 'float', num: 'num', str: 'str', bool: 'bool', any: 'any', void: 'void', null: 'null' };
  var BASIC = ['int', 'float', 'num', 'str', 'bool', 'any', 'void', 'null', 'obj'];
  function tname(t) {
    if (!t) return 'any';
    if (typeof t === 'string') return t;
    if (t.arr) return tname(t.arr) + '[]';
    if (t.opt) return tname(t.opt) + '?';
    if (t.fn) return 'fn(' + t.fn.map(tname).join(', ') + ') -> ' + tname(t.ret);
    if (t.cls) return t.cls;
    return 'any';
  }
  function isAny(t) { return !t || t === 'any'; }
  function numeric(t) { return t === 'int' || t === 'float' || t === 'num'; }
  function strip(t) { return t && t.opt ? t.opt : t; }
  // can a value of type b go where type a is expected?
  function fits(a, b, classes) {
    if (isAny(a) || isAny(b)) return true;
    if (a === 'obj' && (b === 'obj' || b.cls || b.arr)) return true;
    if (a.opt) return b === 'null' || fits(a.opt, b.opt || b, classes);
    if (b === 'null') return false;
    if (b.opt) return false;
    if (typeof a === 'string' && typeof b === 'string') {
      if (a === b) return true;
      if ((a === 'float' || a === 'num') && numeric(b)) return true;
      return false;
    }
    if (a.arr && b.arr) return fits(a.arr, b.arr, classes) || isAny(b.arr);
    if (a.fn && b.fn) return true;
    if (a.cls && b.cls) {
      for (var c = b.cls; c; c = classes[c] && classes[c].sup) if (c === a.cls) return true;
      return false;
    }
    return false;
  }
  function resolveType(ty, classes, errs) {
    if (!ty) return null;
    if (typeof ty === 'string' || ty.name) {
      var s = typeof ty === 'string' ? ty : ty.name;
      if (BASIC.indexOf(s) >= 0) return s;
      if (s === 'list') return { arr: 'any' };
      if (s === 'number') { errs.push(new R32Error('Helvetic Script calls numbers int (whole numbers) or float (decimals)', ty.tok, 'Use int, float, or num for either')); return 'num'; }
      if (s === 'string') { errs.push(new R32Error('In Helvetic Script, text is called str', ty.tok, 'Use str')); return 'str'; }
      if (s === 'boolean') { errs.push(new R32Error('In Helvetic Script, true/false is called bool', ty.tok, 'Use bool')); return 'bool'; }
      if (classes[s]) return { cls: s };
      var near = closest(s, BASIC.concat(Object.keys(classes)));
      errs.push(new R32Error('Unknown type "' + s + '"', ty.tok, near ? 'Did you mean "' + near + '"?' : ''));
      return 'any';
    }
    if (ty.arr) return { arr: resolveType(ty.arr, classes, errs) };
    if (ty.opt) return { opt: resolveType(ty.opt, classes, errs) };
    if (ty.fn) return { fn: ty.fn.map(function (x) { return resolveType(x, classes, errs); }), ret: resolveType(ty.ret, classes, errs) };
    return 'any';
  }

  // Methods on built-in types, with nicer Helvetic Script names (left) for JavaScript names (right).
  var STR_METHODS = { upper: ['toUpperCase', 'str'], lower: ['toLowerCase', 'str'], trim: ['trim', 'str'], split: ['split', { arr: 'str' }], has: ['includes', 'bool'], includes: ['includes', 'bool'],
    startsWith: ['startsWith', 'bool'], endsWith: ['endsWith', 'bool'], replace: ['replaceAll', 'str'], slice: ['slice', 'str'], indexOf: ['indexOf', 'int'], repeat: ['repeat', 'str'],
    charAt: ['charAt', 'str'], padStart: ['padStart', 'str'], padEnd: ['padEnd', 'str'], toInt: ['__toInt', 'int'], toFloat: ['__toFloat', 'float'] };
  var LIST_METHODS = { push: ['push', 'int'], add: ['push', 'int'], pop: ['pop', 'elem'], shift: ['shift', 'elem'], unshift: ['unshift', 'int'], has: ['includes', 'bool'], includes: ['includes', 'bool'],
    indexOf: ['indexOf', 'int'], join: ['join', 'str'], slice: ['slice', 'same'], reverse: ['reverse', 'same'], sort: ['sort', 'same'], map: ['map', { arr: 'any' }], filter: ['filter', 'same'],
    forEach: ['forEach', 'void'], each: ['forEach', 'void'], find: ['find', 'elemopt'], findIndex: ['findIndex', 'int'], some: ['some', 'bool'], every: ['every', 'bool'], reduce: ['reduce', 'any'],
    concat: ['concat', 'same'], splice: ['splice', 'same'], fill: ['fill', 'same'], remove: ['__remove', 'bool'], first: ['__first', 'elemopt'], last: ['__last', 'elemopt'], random: ['__pick', 'elemopt'], shuffle: ['__shuffle', 'same'], sum: ['__sum', 'num'] };

  // ================================================================ checker + JavaScript output
  function Compiler(opts) {
    this.opts = opts || {};
    this.errors = [];
    this.warnings = [];
    this.classes = {};
    this.out = [];
    this.lineMap = [];
    this.tmp = 0;
  }

  function Scope(parent, kind) { this.vars = {}; this.parent = parent; this.kind = kind || (parent && parent.kind); this.fn = parent ? parent.fn : null; this.cls = parent ? parent.cls : null; this.loop = false; }
  Scope.prototype.find = function (n) { for (var s = this; s; s = s.parent) if (n in s.vars) return s.vars[n]; return null; };
  Scope.prototype.all = function () { var a = []; for (var s = this; s; s = s.parent) a = a.concat(Object.keys(s.vars)); return a; };
  Scope.prototype.inLoop = function () { for (var s = this; s; s = s.parent) { if (s.loop) return true; if (s.fnBoundary) return false; } return false; };

  var GLOBALS = {
    // name: type (functions are {fn: params, ret})
    print: { fn: 'rest', ret: 'void' }, random: { fn: ['num', 'num'], ret: 'float', opt: 0 }, randint: { fn: ['int', 'int'], ret: 'int' },
    floor: { fn: ['num'], ret: 'int' }, ceil: { fn: ['num'], ret: 'int' }, round: { fn: ['num'], ret: 'int' }, abs: { fn: ['num'], ret: 'num', same: true }, sqrt: { fn: ['num'], ret: 'float' },
    sin: { fn: ['num'], ret: 'float' }, cos: { fn: ['num'], ret: 'float' }, tan: { fn: ['num'], ret: 'float' }, atan2: { fn: ['num', 'num'], ret: 'float' },
    min: { fn: 'rest', ret: 'num', allInt: true }, max: { fn: 'rest', ret: 'num', allInt: true }, clamp: { fn: ['num', 'num', 'num'], ret: 'num', same: true }, lerp: { fn: ['num', 'num', 'num'], ret: 'float' },
    len: { fn: ['any'], ret: 'int' }, str: { fn: ['any'], ret: 'str' }, int: { fn: ['any'], ret: 'int' }, float: { fn: ['any'], ret: 'float' }, bool: { fn: ['any'], ret: 'bool' },
    range: { fn: ['int', 'int', 'int'], ret: { arr: 'int' }, opt: 1 }, now: { fn: [], ret: 'float' }, keys: { fn: ['any'], ret: { arr: 'str' } }, values: { fn: ['any'], ret: { arr: 'any' } },
    typeOf: { fn: ['any'], ret: 'str' }, wait: { fn: ['num'], ret: 'any' }, toJson: { fn: ['any'], ret: 'str' }, fromJson: { fn: ['str'], ret: 'any' }, ask: { fn: ['str'], ret: 'any' },
    PI: 'float', E: 'float', INF: 'float', __cls: { fn: [], ret: 'void' }, __color: { fn: ['str'], ret: 'void' },
    // JavaScript things you can use straight away
    Math: 'any', JSON: 'any', console: 'any', document: 'any', window: 'any', localStorage: 'any', fetch: 'any', Date: 'any', Promise: 'any', Object: 'any', Array: 'any',
    Number: 'any', String: 'any', Map: 'any', Set: 'any', setTimeout: 'any', setInterval: 'any', clearTimeout: 'any', clearInterval: 'any', navigator: 'any', location: 'any',
    alert: 'any', crypto: 'any', URL: 'any', Error: 'any', RegExp: 'any', Audio: 'any', Image: 'any', performance: 'any', requestAnimationFrame: 'any', encodeURIComponent: 'any', decodeURIComponent: 'any'
  };
  var GLOBAL_JS = { random: '__rt.random', randint: '__rt.randint', floor: 'Math.floor', ceil: 'Math.ceil', round: 'Math.round', abs: 'Math.abs', sqrt: 'Math.sqrt', sin: 'Math.sin', cos: 'Math.cos', tan: 'Math.tan',
    atan2: 'Math.atan2', min: 'Math.min', max: 'Math.max', clamp: '__rt.clamp', lerp: '__rt.lerp', len: '__rt.len', str: '__rt.str', int: '__rt.int', float: '__rt.float', bool: 'Boolean', range: '__rt.range',
    now: '__rt.now', keys: 'Object.keys', values: 'Object.values', typeOf: '__rt.typeOf', wait: '__rt.wait', toJson: 'JSON.stringify', fromJson: 'JSON.parse', print: '__rt.print', ask: '__rt.ask', __cls: '__rt.cls', __color: '__rt.color', PI: 'Math.PI', E: 'Math.E', INF: 'Infinity' };

  Compiler.prototype.err = function (msg, tok, hint) { this.errors.push(new R32Error(msg, tok, hint)); };
  Compiler.prototype.warn = function (msg, tok, hint) { this.warnings.push(new R32Error(msg, tok, hint)); };
  Compiler.prototype.emit = function (s, tok) { this.out.push(s); this.lineMap.push(tok ? tok.line : 0); };

  // A function only becomes async (able to wait) when it uses wait/ask/await/use, or calls one that does.
  Compiler.prototype.findAsync = function (ast) {
    var self = this, fns = {}, methods = {};
    function walk(node, fnInfo) {
      if (!node || typeof node !== 'object') return false;
      if (Array.isArray(node)) { var hit = false; node.forEach(function (n) { if (walk(n, fnInfo)) hit = true; }); return hit; }
      switch (node.k) {
        case 'Lambda': case 'FnDecl': case 'On': case 'Every': case 'After': case 'Class': return false;
        case 'Await': case 'Use': return true;
        case 'Call':
          var c = node.callee, h = false;
          if (c.k === 'Name' && (c.name === 'wait' || c.name === 'ask' || (fns[c.name] && fns[c.name].async) || (self.opts.globals && self.opts.globals[c.name] && self.opts.globals[c.name].waits))) h = true;
          if (c.k === 'Member' && methods[c.name] && methods[c.name].async) h = true;
          return walk(node.callee, fnInfo) | walk(node.args.map(function (a) { return a.value; }), fnInfo) || h;
      }
      var any = false;
      for (var key in node) if (key !== 'tok' && key !== 'ntok' && key !== 'etok' && key !== 'stok' && key !== 'type' && node[key] && typeof node[key] === 'object') { if (walk(node[key], fnInfo)) any = true; }
      return any;
    }
    ast.body.forEach(function (s) {
      if (s.k === 'FnDecl') fns[s.name] = { node: s, async: false };
      if (s.k === 'Class') s.methods.forEach(function (m) { if (m.name !== 'new') methods[m.name] = methods[m.name] || { nodes: [], async: false }; if (m.name !== 'new') methods[m.name].nodes.push(m); });
    });
    for (var round = 0, changed = true; changed && round < 20; round++) {
      changed = false;
      Object.keys(fns).forEach(function (n) { if (!fns[n].async && walk(fns[n].node.body)) { fns[n].async = true; changed = true; } });
      Object.keys(methods).forEach(function (n) { if (!methods[n].async && methods[n].nodes.some(function (m) { return walk(m.body); })) { methods[n].async = true; changed = true; } });
    }
    ast.body.forEach(function (s) {
      if (s.k === 'Class') s.methods.forEach(function (m) {
        m.isAsync = m.name !== 'new' && methods[m.name] && methods[m.name].async;
        if (m.name === 'new' && walk(m.body)) self.err('new() can\'t wait', m.tok, 'Do the waiting in a separate method, or in on start { … }');
      });
      if (s.k === 'FnDecl') s.isAsync = fns[s.name].async;
    });
  };

  Compiler.prototype.compile = function (ast) {
    this.findAsync(ast);
    var self = this, g = new Scope(null, 'global');
    g.fn = { ret: null, async: true, top: true };
    Object.keys(GLOBALS).forEach(function (n) { g.vars[n] = { type: GLOBALS[n], isConst: true, builtin: true, js: GLOBAL_JS[n] || n }; });
    (this.opts.globals ? Object.keys(this.opts.globals) : []).forEach(function (n) { var gt = self.opts.globals[n]; g.vars[n] = { type: gt, isConst: true, builtin: true, js: '__rt.api.' + n, async: !!(gt && gt.waits) }; });
    // classes and functions can be used before the line that makes them
    ast.body.forEach(function (s) {
      if (s.k === 'Class') {
        if (self.classes[s.name]) self.err('There are two classes called ' + s.name, s.ntok);
        self.classes[s.name] = { name: s.name, sup: s.sup, fields: {}, methods: {}, node: s };
        g.vars[s.name] = { type: { klass: s.name }, isConst: true, cls: s.name };
      }
    });
    ast.body.forEach(function (s) {
      if (s.k === 'Class') self.declareClass(s, g);
    });
    ast.body.forEach(function (s) {
      if (s.k === 'FnDecl') {
        if (g.vars[s.name] && !g.vars[s.name].builtin) self.err('"' + s.name + '" is already used', s.ntok);
        g.vars[s.name] = { type: self.fnType(s, g), isConst: true, js: self.safe(s.name), async: s.isAsync };
      }
    });
    this.emit('return (async function (__rt) {');
    this.emit('"use strict";');
    this.emit('  const self$ = __rt.self;');
    this.stmts(ast.body, g, '  ');
    this.emit('});');
    return this.out.join('\n');
  };

  Compiler.prototype.fnType = function (f, scope) {
    var self = this;
    return { fn: f.params.map(function (p) { return p.type ? resolveType(p.type, self.classes, self.errors) : 'any'; }), ret: f.ret ? resolveType(f.ret, this.classes, this.errors) : (f.arrowExpr ? null : 'any'), defaults: f.params.filter(function (p) { return p.def; }).length };
  };

  Compiler.prototype.declareClass = function (s, g) {
    var self = this, c = this.classes[s.name];
    if (s.sup && !this.classes[s.sup]) this.err('Unknown class "' + s.sup + '" to extend', s.stok, closest(s.sup, Object.keys(this.classes)) ? 'Did you mean "' + closest(s.sup, Object.keys(this.classes)) + '"?' : '');
    s.fields.forEach(function (f) { c.fields[f.name] = { type: f.type ? resolveType(f.type, self.classes, self.errors) : null, isConst: f.isConst, node: f }; });
    s.methods.forEach(function (m) { if (m.name !== 'new') c.methods[m.name] = self.fnType(m, g); });
    var ctor = s.methods.find(function (m) { return m.name === 'new'; });
    c.ctor = ctor ? this.fnType(ctor, g) : null;
  };

  Compiler.prototype.classField = function (cls, name) {
    for (var c = this.classes[cls]; c; c = this.classes[c.sup]) { if (c.fields[name]) return c.fields[name]; if (c.methods[name]) return { type: c.methods[name], method: true, isConst: true }; }
    return null;
  };
  Compiler.prototype.classMembers = function (cls) {
    var out = [];
    for (var c = this.classes[cls]; c; c = this.classes[c.sup]) out = out.concat(Object.keys(c.fields), Object.keys(c.methods));
    return out;
  };

  // ---------------------------------------------------------------- statements
  Compiler.prototype.stmts = function (list, scope, ind) {
    var self = this, ended = false;
    list.forEach(function (s) {
      if (ended && s.k !== 'FnDecl' && s.k !== 'Class') { self.warn('This line never runs', s.tok, 'It comes after return, break or continue'); ended = false; }
      self.stmt(s, scope, ind);
      if (s.k === 'Return' || s.k === 'Break' || s.k === 'Continue' || s.k === 'Throw') ended = true;
    });
  };

  Compiler.prototype.declare = function (scope, name, tok, info) {
    if (scope.vars[name] && !scope.vars[name].builtin) { this.err('"' + name + '" is already made here', tok, 'Use a different name, or remove "let" to change the old one'); return; }
    if (scope.find(name) && !scope.find(name).builtin && scope.kind !== 'global') this.warn('"' + name + '" hides another "' + name + '" from outside', tok);
    if (GLOBALS[name] && !this.opts.allowShadow) this.warn('"' + name + '" is also a built-in name', tok, 'The built-in one can\'t be used here any more');
    scope.vars[name] = info;
  };

  Compiler.prototype.stmt = function (s, scope, ind) {
    var self = this;
    switch (s.k) {
      case 'Let': {
        var declared = s.type ? resolveType(s.type, this.classes, this.errors) : null;
        var v = s.value ? this.expr(s.value, scope, declared) : null;
        var vt = v ? v.type : null;
        if (declared && v && !fits(declared, vt, this.classes)) this.err('"' + s.name + '" is ' + tname(declared) + ', but this value is ' + tname(vt), s.value.tok, this.convertHint(declared, vt));
        if (!declared && vt === 'null') this.err('Give "' + s.name + '" a type, because null alone doesn\'t say what goes in it later', s.ntok, 'Example: let ' + s.name + ': str? = null');
        var type = declared || (vt === 'void' ? 'any' : vt) || 'any';
        if (vt === 'void') this.err('That function doesn\'t give back a value', s.value.tok);
        this.declare(scope, s.name, s.ntok, { type: type, isConst: s.isConst, js: this.safe(s.name) });
        this.emit(ind + (s.isConst ? 'const ' : 'let ') + this.safe(s.name) + (v ? ' = ' + v.js : this.defaultValue(type)) + ';', s.tok);
        break;
      }
      case 'FnDecl': {
        var info = scope.find(s.name);
        if (scope.kind !== 'global') { s.isAsync = this.findAsyncLocal(s); info = { type: this.fnType(s, scope), isConst: true, js: this.safe(s.name), async: s.isAsync }; this.declare(scope, s.name, s.ntok, info); }
        this.fnBody(s, scope, ind, (s.isAsync ? 'async ' : '') + 'function ' + this.safe(s.name), info.type, false, s.isAsync);
        break;
      }
      case 'Class': this.classOut(s, scope, ind); break;
      case 'If': {
        var t = this.cond(s.test, scope, 'if');
        this.emit(ind + 'if (' + t + ') {', s.tok);
        this.stmts(s.then, this.narrow(s.test, scope, true), ind + '  ');
        if (s.els) {
          if (s.els.length === 1 && s.els[0].k === 'If') {
            var out0 = this.out.length;
            this.stmt(s.els[0], scope, ind);
            this.out[out0] = ind + '} else ' + this.out[out0].trim();
            return;
          }
          this.emit(ind + '} else {');
          this.stmts(s.els, this.narrow(s.test, scope, false), ind + '  ');
        }
        this.emit(ind + '}');
        break;
      }
      case 'While': {
        var wt = this.cond(s.test, scope, 'while');
        var ws = this.narrow(s.test, scope, true); ws.loop = true;
        this.emit(ind + 'while (' + wt + ') {', s.tok);
        this.loopGuard(scope, ind + '  ');
        this.stmts(s.body, ws, ind + '  ');
        this.emit(ind + '}');
        break;
      }
      case 'For': {
        var fs = new Scope(scope); fs.loop = true;
        if (s.iter.k === 'Range') {
          var a = this.expr(s.iter.from, scope), b = this.expr(s.iter.to, scope);
          if (!numeric(a.type) && !isAny(a.type)) this.err('A range needs numbers, not ' + tname(a.type), s.iter.from.tok);
          if (!numeric(b.type) && !isAny(b.type)) this.err('A range needs numbers, not ' + tname(b.type), s.iter.to.tok);
          if (s.name2) this.err('A range gives one number at a time, so use one loop variable', s.ntok);
          fs.vars[s.name] = { type: 'int', isConst: false, js: this.safe(s.name) };
          var end = '__end' + (++this.tmp), n = this.safe(s.name);
          this.emit(ind + 'for (let ' + n + ' = ' + a.js + ', ' + end + ' = ' + b.js + '; ' + n + (s.iter.incl ? ' <= ' : ' < ') + end + '; ' + n + '++) {', s.tok);
        } else {
          var it = this.expr(s.iter, scope), et = 'any', st = strip(it.type);
          if (st && st.arr) et = st.arr;
          else if (st === 'str') et = 'str';
          else if (st && st.cls) this.err('Can\'t loop over a ' + st.cls, s.iter.tok, 'Loop over a list, a range like 0..10, or text');
          else if (numeric(st) || st === 'bool') this.err('Can\'t loop over ' + tname(st), s.iter.tok, numeric(st) ? 'Did you mean 0..' + (s.iter.k === 'Name' ? s.iter.name : 'n') + '?' : '');
          if (s.name2) {
            fs.vars[s.name] = { type: 'int', isConst: true, js: this.safe(s.name) };
            fs.vars[s.name2] = { type: et, isConst: true, js: this.safe(s.name2) };
            this.emit(ind + 'for (const [' + this.safe(s.name) + ', ' + this.safe(s.name2) + '] of __rt.entries(' + it.js + ')) {', s.tok);
          } else {
            fs.vars[s.name] = { type: et, isConst: true, js: this.safe(s.name) };
            this.emit(ind + 'for (const ' + this.safe(s.name) + ' of __rt.iter(' + it.js + ')) {', s.tok);
          }
        }
        this.loopGuard(scope, ind + '  ');
        this.stmts(s.body, fs, ind + '  ');
        this.emit(ind + '}');
        break;
      }
      case 'Return': {
        var fn = scope.fn;
        if (!fn || fn.top) { this.err('return can only be used inside a function', s.tok); break; }
        var r = s.value ? this.expr(s.value, scope, fn.ret) : null;
        if (fn.ctor && r) this.err('A class\'s new() can\'t give back a value', s.tok);
        if (fn.ret && fn.ret !== 'any') {
          if (fn.ret === 'void' && r) this.err('This function says -> void, so it can\'t give back a value', s.value.tok);
          else if (fn.ret !== 'void' && !r) this.err('This function must give back a ' + tname(fn.ret), s.tok);
          else if (r && !fits(fn.ret, r.type, this.classes)) this.err('This function gives back ' + tname(fn.ret) + ', but this is ' + tname(r.type), s.value.tok, this.convertHint(fn.ret, r.type));
        } else if (fn.infer && r) fn.inferred.push(r.type);
        this.emit(ind + 'return' + (r ? ' ' + r.js : '') + ';', s.tok);
        break;
      }
      case 'Break': case 'Continue':
        if (!scope.inLoop()) this.err(s.k.toLowerCase() + ' can only be used inside a loop', s.tok);
        this.emit(ind + s.k.toLowerCase() + ';', s.tok);
        break;
      case 'Throw': this.emit(ind + 'throw __rt.error(' + this.expr(s.value, scope).js + ');', s.tok); break;
      case 'Try': {
        this.emit(ind + 'try {', s.tok);
        this.stmts(s.body, new Scope(scope), ind + '  ');
        var cs = new Scope(scope);
        if (s.cname) cs.vars[s.cname] = { type: 'any', isConst: true, js: this.safe(s.cname) };
        this.emit(ind + '} catch (' + (s.cname ? this.safe(s.cname) : '__e') + ') {');
        this.stmts(s.cbody, cs, ind + '  ');
        this.emit(ind + '}');
        break;
      }
      case 'On': {
        var EVENTS = { start: [], frame: [['dt', 'float']], key: [['key', 'str']], keyup: [['key', 'str']], click: [['x', 'float'], ['y', 'float']], message: [['data', 'any']], mouse: [['x', 'float'], ['y', 'float']],
          clicked: [['x', 'float'], ['y', 'float']], touch: [['other', 'any']], stop: [], cloned: [] };
        if (!EVENTS[s.event]) { var near = closest(s.event, Object.keys(EVENTS)); this.err('Unknown event "' + s.event + '"', s.etok, near ? 'Did you mean "on ' + near + '"?' : 'Events: ' + Object.keys(EVENTS).join(', ')); break; }
        var os = new Scope(scope); os.fn = { ret: 'void', async: true }; os.fnBoundary = true;
        EVENTS[s.event].forEach(function (p) { os.vars[p[0]] = { type: p[1], isConst: true, js: p[0] }; });
        var args = s.args.map(function (a) { return self.expr(a, scope).js; });
        this.emit(ind + '__rt.on(' + JSON.stringify(s.event) + ', [' + args.join(', ') + '], async (' + EVENTS[s.event].map(function (p) { return p[0]; }).join(', ') + ') => {', s.tok);
        this.stmts(s.body, os, ind + '  ');
        this.emit(ind + '}, self$);');
        break;
      }
      case 'Every': case 'After': {
        var sec = this.expr(s.secs, scope);
        if (!numeric(sec.type) && !isAny(sec.type)) this.err(s.k.toLowerCase() + ' needs a number of seconds', s.secs.tok);
        var es = new Scope(scope); es.fn = { ret: 'void', async: true }; es.fnBoundary = true;
        this.emit(ind + '__rt.' + s.k.toLowerCase() + '(' + sec.js + ', async () => {', s.tok);
        this.stmts(s.body, es, ind + '  ');
        this.emit(ind + '}, self$);');
        break;
      }
      case 'Extern': scope.vars[s.name] = { type: resolveType(s.type, this.classes, this.errors) || 'any', isConst: false, js: s.name, builtin: true }; break;
      case 'Use':
        this.declare(scope, s.name, s.tok, { type: 'any', isConst: true, js: this.safe(s.name) });
        this.emit(ind + 'const ' + this.safe(s.name) + ' = await __rt.use(' + JSON.stringify(s.url) + ');', s.tok);
        break;
      case 'Assign': this.assign(s, scope, ind); break;
      case 'ExprStmt': {
        var e = this.expr(s.expr, scope);
        if (['Call', 'Await', 'Match'].indexOf(s.expr.k) < 0) {
          if (s.expr.k === 'Bin' && s.expr.op === '==') this.err('This compares two things but doesn\'t do anything with the answer', s.expr.tok, 'To put a value in, use = instead of ==');
          else this.warn('This line doesn\'t do anything', s.tok);
        }
        this.emit(ind + e.js + ';', s.tok);
        break;
      }
    }
  };

  Compiler.prototype.findAsyncLocal = function (f) {
    var waiting = ['wait', 'ask'].concat(Object.keys(this.opts.globals || {}).filter(function (n) { return this.opts.globals[n] && this.opts.globals[n].waits; }, this));
    return new RegExp('"k":"(Await|Use)"|"name":"(' + waiting.join('|') + ')"').test(JSON.stringify(f.body, function (k, v) { return k === 'tok' || k === 'ntok' ? undefined : (v && (v.k === 'Lambda' || v.k === 'On')) ? undefined : v; }));
  };
  Compiler.prototype.loopGuard = function (scope, ind) { this.emit(ind + (scope.fn && scope.fn.async ? 'await __rt.tick();' : '__rt.guard();')); };

  Compiler.prototype.defaultValue = function (t) {
    t = strip(t);
    if (t === 'int' || t === 'float' || t === 'num') return ' = 0';
    if (t === 'str') return ' = ""';
    if (t === 'bool') return ' = false';
    if (t && t.arr) return ' = []';
    return ' = null';
  };

  Compiler.prototype.convertHint = function (want, got) {
    if (want === 'int' && got === 'float') return 'Use round(…), floor(…) or int(…) to make a whole number';
    if (want === 'str' && numeric(got)) return 'Use str(…) or "{…}" to turn the number into text';
    if (numeric(want) && got === 'str') return 'Use int(…) or float(…) to turn text into a number';
    if (got === 'null' || (got && got.opt)) return 'This might be null. Check it first with if x != null { … }, or use x ?? fallback';
    return '';
  };

  // if name != null { … }: inside the block, name is not null any more
  Compiler.prototype.narrow = function (test, scope, positive) {
    var out = new Scope(scope), self = this;
    (function walk(t) {
      if (!t) return;
      if (t.k === 'Group') return walk(t.e);
      if (t.k === 'Bin' && (t.op === 'and' || t.op === '&&') && positive) { walk(t.a); walk(t.b); return; }
      if (t.k === 'Bin' && (t.op === '!=' && positive || t.op === '==' && !positive)) {
        var n = t.a.k === 'Name' && t.b.k === 'Null' ? t.a : t.b.k === 'Name' && t.a.k === 'Null' ? t.b : null;
        if (n) { var v = scope.find(n.name); if (v && v.type && v.type.opt) out.vars[n.name] = { type: v.type.opt, isConst: v.isConst, js: v.js, narrowed: true }; }
      }
    })(test);
    return out;
  };

  Compiler.prototype.cond = function (e, scope, what) {
    var r = this.expr(e, scope);
    if (!isAny(r.type) && r.type !== 'bool') {
      if (e.k === 'Bin' && e.op === '=') return r.js;
      this.err(what + ' needs true or false, but this is ' + tname(r.type), e.tok, numeric(r.type) ? 'Compare it, for example: ' + what + ' x > 0' : (r.type && r.type.opt) ? 'Check for null: ' + what + ' x != null' : '');
    }
    return r.js;
  };

  Compiler.prototype.assign = function (s, scope, ind) {
    var t = s.target, tt, tjs;
    if (t.k === 'Name') {
      var v = scope.find(t.name);
      if (!v) {
        var near = closest(t.name, scope.all());
        this.err('"' + t.name + '" hasn\'t been made yet', t.tok, near ? 'Did you mean "' + near + '"? Or make it first with: let ' + t.name + ' = …' : 'Make it first with: let ' + t.name + ' = …');
        return;
      }
      if (v.narrowed) v = (function (sc) { for (var x = sc; x; x = x.parent) if (x.vars[t.name] && !x.vars[t.name].narrowed) return x.vars[t.name]; return v; })(scope);
      if (v.isConst) this.err('"' + t.name + '" can\'t be changed' + (v.cls ? ' (it\'s a class)' : v.builtin ? ' (it\'s built in)' : ' because it\'s a const'), t.tok, v.cls || v.builtin ? '' : 'Use let instead of const if it needs to change');
      tt = v.type; tjs = v.js;
    } else {
      var r = this.expr(t, scope, null, true);
      tt = r.type; tjs = r.js;
      if (r.isConst) this.err('"' + t.name + '" is a const field and can\'t be changed', t.tok);
      if (r.isMethod) this.err('Can\'t replace the method "' + t.name + '"', t.tok);
    }
    var val = this.expr(s.value, scope, tt);
    if (s.op === '=') {
      if (!fits(tt, val.type, this.classes)) this.err('Can\'t put ' + tname(val.type) + ' into ' + tname(tt), s.value.tok, this.convertHint(tt, val.type));
    } else {
      var op = s.op.slice(0, -1), res = this.binType(op, tt, val.type, s.tok);
      if (!fits(tt, res, this.classes)) this.err('After ' + s.op + ' the value would be ' + tname(res) + ', but this is ' + tname(tt), s.tok, this.convertHint(tt, res));
      if (op === '+' && (tt === 'str') !== (val.type === 'str') && !isAny(tt) && !isAny(val.type)) { /* reported by binType */ }
    }
    this.emit(ind + tjs + ' ' + s.op + ' ' + val.js + ';', s.tok);
  };

  Compiler.prototype.fnBody = function (f, scope, ind, head, ftype, isMethod, isAsync) {
    var self = this, fs = new Scope(scope);
    fs.fnBoundary = true;
    fs.fn = { ret: ftype.ret && ftype.ret !== 'any' ? ftype.ret : (f.ret ? ftype.ret : null), async: !!isAsync, ctor: f.name === 'new' && isMethod, infer: !f.ret, inferred: [] };
    if (!f.ret && !f.arrowExpr) fs.fn.ret = null;
    var ps = f.params.map(function (p, i) {
      var pt = ftype.fn[i];
      fs.vars[p.name] = { type: pt, isConst: false, js: self.safe(p.name) };
      var def = p.def ? self.expr(p.def, scope, pt) : null;
      if (def && !fits(pt, def.type, self.classes)) self.err('The default for "' + p.name + '" should be ' + tname(pt), p.def.tok);
      return self.safe(p.name) + (def ? ' = ' + def.js : '');
    });
    this.emit(ind + head + '(' + ps.join(', ') + ') {', f.tok);
    if (isMethod) this.emit(ind + '  const self$ = this;');
    this.stmts(f.body, fs, ind + '  ');
    this.emit(ind + '}');
    return fs.fn;
  };

  Compiler.prototype.classOut = function (s, scope, ind) {
    var self = this, c = this.classes[s.name];
    var cs = new Scope(scope); cs.cls = s.name;
    this.emit(ind + 'class ' + this.safe(s.name) + (s.sup ? ' extends ' + this.safe(s.sup) : '') + ' {', s.tok);
    var ctor = s.methods.find(function (m) { return m.name === 'new'; });
    // fields get their starting values first, then new() runs
    this.emit(ind + '  constructor(...args) {', s.tok);
    if (s.sup) this.emit(ind + '  super(...args);');
    this.emit(ind + '    const self$ = this;');
    s.fields.forEach(function (f) {
      var ft = c.fields[f.name].type, d = f.def ? self.expr(f.def, cs, ft) : null;
      if (d && ft && !fits(ft, d.type, self.classes)) self.err('The field "' + f.name + '" is ' + tname(ft) + ', but its starting value is ' + tname(d.type), f.def.tok);
      if (!ft) c.fields[f.name].type = d ? (d.type === 'null' ? 'any' : d.type) : 'any';
      self.emit(ind + '    this.' + self.safe(f.name) + (d ? ' = ' + d.js : self.defaultValue(c.fields[f.name].type)) + ';', f.tok);
    });
    if (ctor) this.emit(ind + '    this.new$(...args);');
    this.emit(ind + '  }');
    s.methods.forEach(function (m) {
      var ms = new Scope(cs);
      if (m.name !== 'new') c.methods[m.name].async = m.isAsync;
      self.fnBody(m, ms, ind + '  ', (m.isAsync ? 'async ' : '') + (m.name === 'new' ? 'new$' : self.safe(m.name)), m.name === 'new' ? c.ctor : c.methods[m.name], true, m.isAsync);
    });
    this.emit(ind + '}');
    this.emit(ind + this.safe(s.name) + '.make = (...a) => __rt.make(' + this.safe(s.name) + ', a);');
  };

  // ---------------------------------------------------------------- expressions: return {js, type}
  Compiler.prototype.safe = function (n) {
    var reserved = ['var', 'function', 'new', 'this', 'delete', 'typeof', 'instanceof', 'void', 'with', 'yield', 'default', 'switch', 'case', 'do', 'finally', 'export', 'import', 'debugger', 'enum', 'implements', 'interface', 'package', 'private', 'protected', 'public', 'static', 'arguments', 'eval', 'undefined', 'NaN', 'Infinity', 'self$', 'constructor'];
    return reserved.indexOf(n) >= 0 ? n + '$' : n;
  };

  Compiler.prototype.binType = function (op, a, b, tok) {
    if (isAny(a) || isAny(b)) return op === '+' && (a === 'str' || b === 'str') ? 'str' : ['==', '!=', '<', '<=', '>', '>=', 'and', 'or', '&&', '||'].indexOf(op) >= 0 ? 'bool' : 'any';
    if (op === '+') {
      if (a === 'str' && b === 'str') return 'str';
      if (a === 'str' || b === 'str') { this.err('Can\'t add text and ' + tname(a === 'str' ? b : a) + ' with +', tok, 'Put the value inside the text: "Score: {score}"'); return 'str'; }
      if (a.arr && b.arr) { this.err('Use list.concat(other) to join two lists', tok); return a; }
    }
    if (['+', '-', '*', '%', '**'].indexOf(op) >= 0) {
      if (!numeric(a) || !numeric(b)) { this.err('Can\'t use ' + op + ' on ' + tname(a) + ' and ' + tname(b), tok, (a.opt || b.opt) ? 'One of them might be null: check it first' : ''); return 'num'; }
      if (op === '**') return a === 'int' && b === 'int' ? 'int' : 'float';
      return a === 'int' && b === 'int' ? 'int' : a === 'float' || b === 'float' ? 'float' : 'num';
    }
    if (op === '/') { if (!numeric(a) || !numeric(b)) this.err('Can\'t divide ' + tname(a) + ' by ' + tname(b), tok); return 'float'; }
    if (['<', '<=', '>', '>='].indexOf(op) >= 0) {
      if (!((numeric(a) && numeric(b)) || (a === 'str' && b === 'str'))) this.err('Can\'t compare ' + tname(a) + ' and ' + tname(b) + ' with ' + op, tok);
      return 'bool';
    }
    if (op === '==' || op === '!=') {
      var sa = strip(a), sb = strip(b);
      if (a !== 'null' && b !== 'null' && !(numeric(sa) && numeric(sb)) && !fits(sa, sb, this.classes) && !fits(sb, sa, this.classes)) this.warn(tname(a) + ' and ' + tname(b) + ' are never equal', tok, sa === 'str' || sb === 'str' ? 'Helvetic Script never turns text into numbers by itself. Use int(…) or str(…)' : '');
      return 'bool';
    }
    if (op === 'and' || op === 'or' || op === '&&' || op === '||') {
      if (a !== 'bool' || b !== 'bool') { if (op === 'or' || op === '||') return a === b ? a : 'any'; this.err(op + ' needs true or false on both sides', tok); }
      return 'bool';
    }
    if (op === '??') return strip(a);
    return 'any';
  };

  Compiler.prototype.expr = function (e, scope, want, isTarget) {
    var self = this;
    switch (e.k) {
      case 'Num': {
        var js = e.value;
        if (want === 'float' || e.float) return { js: js, type: 'float' };
        return { js: js, type: 'int' };
      }
      case 'Str': {
        if (e.parts.every(function (p) { return typeof p === 'string'; })) return { js: JSON.stringify(e.parts.join('')), type: 'str' };
        var js2 = '`' + e.parts.map(function (p) {
          if (typeof p === 'string') return p.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
          return '${__rt.show(' + self.expr(p, scope).js + ')}';
        }).join('') + '`';
        return { js: js2, type: 'str' };
      }
      case 'Bool': return { js: String(e.value), type: 'bool' };
      case 'Null': return { js: 'null', type: 'null' };
      case 'Self':
        if (!scope.cls && !(scope.find('self$'))) { if (!this.opts.selfType) this.err('"self" only works inside a class (or a sprite\'s code)', e.tok); return { js: 'self$', type: this.opts.selfType || 'any' }; }
        return { js: 'self$', type: scope.cls ? { cls: scope.cls } : 'any' };
      case 'Super': return { js: 'super', type: 'any' };
      case 'Name': {
        var v = scope.find(e.name);
        if (!v) {
          var near = closest(e.name, scope.all());
          this.err('"' + e.name + '" hasn\'t been made yet', e.tok, near ? 'Did you mean "' + near + '"?' : 'Make it with: let ' + e.name + ' = …   (or extern ' + e.name + ' for a JavaScript name)');
          return { js: e.name, type: 'any' };
        }
        if (v.cls) return { js: this.safe(e.name), type: v.type, cls: v.cls };
        return { js: v.js, type: v.type, isConst: v.isConst, async: v.async };
      }
      case 'Group': { var g = this.expr(e.e, scope, want); return { js: '(' + g.js + ')', type: g.type }; }
      case 'List': {
        var et = want && want.arr ? want.arr : null, items = e.items.map(function (it) {
          if (it.k === 'Spread') { var sp = self.expr(it.e, scope); return { js: '...' + sp.js, type: sp.type && sp.type.arr ? sp.type.arr : 'any' }; }
          return self.expr(it, scope, et);
        });
        if (!et) {
          items.forEach(function (it) {
            if (!et) et = it.type;
            else if (!fits(et, it.type, self.classes)) { et = fits(it.type, et, self.classes) ? it.type : (numeric(et) && numeric(it.type)) ? 'float' : 'any'; }
          });
        } else items.forEach(function (it, i) { if (!fits(et, it.type, self.classes)) self.err('This list holds ' + tname(et) + ', but this item is ' + tname(it.type), e.items[i].tok); });
        return { js: '[' + items.map(function (i) { return i.js; }).join(', ') + ']', type: { arr: et || 'any' } };
      }
      case 'Obj': return { js: '({' + e.props.map(function (p) { return JSON.stringify(p.key) + ': ' + self.expr(p.value, scope).js; }).join(', ') + '})', type: 'any' };
      case 'Spread': return { js: '...' + this.expr(e.e, scope).js, type: 'any' };
      case 'Unary': {
        var a = this.expr(e.a, scope);
        if (e.op === '!' && !isAny(a.type) && a.type !== 'bool') this.err('not needs true or false, but this is ' + tname(a.type), e.a.tok, a.type && a.type.opt ? 'For null checks use x == null' : '');
        if ((e.op === '-' || e.op === '+') && !isAny(a.type) && !numeric(a.type)) this.err(e.op + ' needs a number', e.a.tok);
        return { js: '(' + e.op + a.js + ')', type: e.op === '!' ? 'bool' : a.type };
      }
      case 'Await': { var aw = this.expr(e.a, scope); return { js: '(await ' + aw.js + ')', type: 'any' }; }
      case 'Bin': {
        var l = this.expr(e.a, scope), r = this.expr(e.b, (e.op === 'and' || e.op === '&&') ? this.narrow(e.a, scope, true) : scope), t = this.binType(e.op, l.type, r.type, e.tok);
        var op = { '==': '===', '!=': '!==', and: '&&', or: '||' }[e.op] || e.op;
        if (e.op === '/' ) return { js: '(' + l.js + ' / ' + r.js + ')', type: t };
        if (e.op === '%') return { js: '__rt.mod(' + l.js + ', ' + r.js + ')', type: t };
        if (e.op === '==' || e.op === '!=') { if ((l.type && l.type.arr) || (r.type && r.type.arr) || isAny(l.type) || isAny(r.type)) return { js: (e.op === '!=' ? '!' : '') + '__rt.eq(' + l.js + ', ' + r.js + ')', type: 'bool' }; }
        return { js: '(' + l.js + ' ' + op + ' ' + r.js + ')', type: t };
      }
      case 'Cond': {
        var c = this.cond(e.test, scope, '?'), x = this.expr(e.a, this.narrow(e.test, scope, true), want), y = this.expr(e.b, this.narrow(e.test, scope, false), want);
        var ct = fits(x.type, y.type, this.classes) ? x.type : fits(y.type, x.type, this.classes) ? y.type : y.type === 'null' ? { opt: x.type } : x.type === 'null' ? { opt: y.type } : 'any';
        return { js: '(' + c + ' ? ' + x.js + ' : ' + y.js + ')', type: ct };
      }
      case 'Range': {
        var f = this.expr(e.from, scope), to = this.expr(e.to, scope);
        if (!numeric(f.type) && !isAny(f.type)) this.err('A range needs numbers', e.from.tok);
        return { js: '__rt.range(' + f.js + ', ' + to.js + (e.incl ? ' + 1' : '') + ')', type: { arr: 'int' } };
      }
      case 'Is': {
        var iv = this.expr(e.value, scope), ty = resolveType(e.type, this.classes, this.errors);
        return { js: '__rt.is(' + iv.js + ', ' + (ty && ty.cls ? this.safe(ty.cls) : JSON.stringify(tname(ty))) + ')', type: 'bool' };
      }
      case 'Index': {
        var o = this.expr(e.obj, scope), ix = this.expr(e.index, scope), ot = strip(o.type);
        if (o.type && o.type.opt) this.err('This might be null, so it can\'t be indexed yet', e.obj.tok, 'Check it first, or use ?.');
        if (ot && ot.arr) { if (!isAny(ix.type) && ix.type !== 'int') this.err('List positions are whole numbers (int), not ' + tname(ix.type), e.index.tok, ix.type === 'float' ? 'Use floor(…)' : ''); return { js: (isTarget ? o.js + '[' + ix.js + ']' : '__rt.at(' + o.js + ', ' + ix.js + ')'), type: ot.arr }; }
        if (ot === 'str') return { js: o.js + '[' + ix.js + ']', type: 'str' };
        if (numeric(ot) || ot === 'bool') this.err('Can\'t use [ ] on ' + tname(ot), e.tok);
        return { js: o.js + '[' + ix.js + ']', type: 'any' };
      }
      case 'Member': return this.member(e, scope, isTarget);
      case 'Call': return this.call(e, scope);
      case 'Lambda': {
        var lt = this.fnType(e, scope);
        if (want && want.fn) e.params.forEach(function (p, i) { if (!p.type && want.fn[i]) lt.fn[i] = want.fn[i]; });
        var ls = new Scope(scope);
        ls.fnBoundary = true;
        ls.fn = { ret: e.ret ? lt.ret : null, async: this.findAsyncLocal(e), infer: true, inferred: [] };
        var ps = e.params.map(function (p, i) { ls.vars[p.name] = { type: lt.fn[i] || 'any', isConst: false, js: self.safe(p.name) }; return self.safe(p.name); });
        var save = this.out, saveMap = this.lineMap;
        this.out = []; this.lineMap = [];
        this.stmts(e.body, ls, '');
        var body = this.out.join(' ');
        this.out = save; this.lineMap = saveMap;
        var ret = e.ret ? lt.ret : (ls.fn.inferred.length === 1 ? ls.fn.inferred[0] : 'any');
        // functions given to list helpers (map, filter, …) must not be async, so they give back values right away
        var sync = !ls.fn.async;
        return { js: (sync ? '' : 'async ') + '(' + ps.join(', ') + ') => { ' + body + ' }', type: { fn: lt.fn, ret: ret } };
      }
      case 'Match': return this.match(e, scope, want);
    }
    return { js: 'undefined', type: 'any' };
  };

  Compiler.prototype.member = function (e, scope, isTarget) {
    var o = this.expr(e.obj, scope), ot = strip(o.type), dot = e.opt ? '?.' : '.';
    if (o.type && o.type.opt && !e.opt) this.err('This might be null, so "' + e.name + '" might not be there', e.tok, 'Use ?.' + e.name + ' or check for null first');
    if (e.opt && o.type && !o.type.opt && !isAny(o.type)) this.warn('?. isn\'t needed here: this can\'t be null', e.tok);
    var optWrap = function (t) { return e.opt && !isAny(t) ? { opt: t } : t; };
    if (o.cls) { // static things on a class: Hero.make
      return { js: o.js + '.' + this.safe(e.name), type: 'any' };
    }
    if (ot && ot.cls) {
      var f = this.classField(ot.cls, e.name);
      if (!f) {
        var near = closest(e.name, this.classMembers(ot.cls));
        this.err(ot.cls + ' has no field or method called "' + e.name + '"', e.tok, near ? 'Did you mean "' + near + '"?' : 'Add it to the class first');
        return { js: o.js + dot + e.name, type: 'any' };
      }
      return { js: o.js + dot + this.safe(e.name), type: optWrap(f.type || 'any'), isConst: f.isConst && !(scope.fn && scope.fn.ctor), isMethod: f.method, method: f.method ? f.type : null, async: f.method && f.type.async };
    }
    if (ot === 'str') {
      if (e.name === 'length' || e.name === 'len') return { js: o.js + dot + 'length', type: 'int' };
      var sm = STR_METHODS[e.name];
      if (!sm) { var n2 = closest(e.name, Object.keys(STR_METHODS).concat(['length'])); this.err('Text has no "' + e.name + '"', e.tok, n2 ? 'Did you mean "' + n2 + '"?' : ''); return { js: o.js + dot + e.name, type: 'any' }; }
      return { js: sm[0].indexOf('__') === 0 ? '__rt.' + sm[0].slice(2) + '.bind(null, ' + o.js + ')' : o.js + dot + sm[0], type: { fn: 'rest', ret: sm[1] }, builtinMethod: true };
    }
    if (ot && ot.arr) {
      if (e.name === 'length' || e.name === 'len') return { js: o.js + dot + 'length', type: 'int' };
      var lm = LIST_METHODS[e.name];
      if (!lm) { var n3 = closest(e.name, Object.keys(LIST_METHODS).concat(['length'])); this.err('Lists have no "' + e.name + '"', e.tok, n3 ? 'Did you mean "' + n3 + '"?' : ''); return { js: o.js + dot + e.name, type: 'any' }; }
      var rt = lm[1] === 'same' ? ot : lm[1] === 'elem' ? ot.arr : lm[1] === 'elemopt' ? (isAny(ot.arr) ? 'any' : { opt: ot.arr }) : lm[1];
      return { js: lm[0].indexOf('__') === 0 ? '__rt.' + lm[0].slice(2) + '.bind(null, ' + o.js + ')' : o.js + dot + lm[0], type: { fn: 'rest', ret: rt, elem: ot.arr, list: lm[0] }, builtinMethod: true };
    }
    if (numeric(ot) || ot === 'bool') {
      if (numeric(ot) && e.name === 'fixed') return { js: o.js + '.toFixed', type: { fn: 'rest', ret: 'str' } };
      this.err(tname(ot) + ' values have no "' + e.name + '"', e.tok, numeric(ot) ? 'Numbers have .fixed(digits)' : '');
      return { js: o.js + dot + e.name, type: 'any' };
    }
    return { js: o.js + dot + e.name, type: 'any' };
  };

  Compiler.prototype.call = function (e, scope) {
    var self = this, callee = this.expr(e.callee, scope), ft = callee.type;
    var named = e.args.some(function (a) { return a.name; });
    // Making an object from a class: Hero("Akami") (no "new" needed)
    if (callee.cls) {
      var c = this.classes[callee.cls], ctor = null;
      for (var k = c; k && !ctor; k = this.classes[k.sup]) ctor = k.ctor;
      if (named) this.err('Classes are made with values in order, not names', e.tok);
      if (ctor) this.checkArgs(e, ctor, scope, callee.cls + '()');
      else if (e.args.length) this.err(callee.cls + ' has no new() method, so it takes no values', e.tok, 'Add fn new(…) { … } to the class');
      var args0 = e.args.map(function (a, i) { return self.expr(a.value, scope, ctor && ctor.fn[i]).js; });
      return { js: this.safe(callee.cls) + '.make(' + args0.join(', ') + ')', type: { cls: callee.cls } };
    }
    if (ft && ft.opt) this.err('This might be null, so it can\'t be called yet', e.callee.tok);
    ft = strip(ft);
    if (ft && !isAny(ft) && !ft.fn) { this.err('This is ' + tname(ft) + ', not a function, so it can\'t be called', e.tok); }
    var argTypes = ft && ft.fn && ft.fn !== 'rest' ? ft.fn : null;
    // list.map(x => …) knows x's type
    var lamWant = ft && ft.elem ? { fn: [ft.elem, 'int'], ret: null } : null;
    var args = e.args.map(function (a, i) {
      var r = self.expr(a.value, scope, argTypes ? argTypes[i] : lamWant);
      if (a.name && !(ft && ft.named)) return { js: r.js, type: r.type, name: a.name };
      return r;
    });
    if (argTypes) this.checkArgs(e, ft, scope, (e.callee.name || e.callee.k === 'Member' && e.callee.name || 'this function') + '()', args);
    if (ft && ft.list === 'push' && ft.elem) args.forEach(function (a, i) { if (!fits(ft.elem, a.type, self.classes)) self.err('This list holds ' + tname(ft.elem) + ', but this is ' + tname(a.type), e.args[i].value.tok); });
    var namedObj = args.filter(function (a) { return a.name; });
    var plain = args.filter(function (a) { return !a.name; }).map(function (a) { return a.js; });
    if (namedObj.length) plain.push('{' + namedObj.map(function (a) { return JSON.stringify(a.name) + ': ' + a.js; }).join(', ') + '}');
    var ret = ft && ft.fn ? ft.ret : 'any';
    if (ft && ft.same && args[0]) ret = args[0].type;
    if (ft && ft.allInt && args.length) ret = args.every(function (a) { return a.type === 'int'; }) ? 'int' : args.every(function (a) { return numeric(a.type); }) ? 'float' : 'num';
    if (e.callee.k === 'Name' && (e.callee.name === 'random') && args.length === 2 && args[0].type === 'int' && args[1].type === 'int') this.warn('random(a, b) gives decimals. For whole numbers use randint(a, b)', e.tok);
    var call = callee.js + '(' + plain.join(', ') + ')';
    var waits = callee.async || /^__rt\.(wait|ask)$/.test(callee.js);
    if (waits && !(scope.fn && scope.fn.async)) this.err('This waits, so it can\'t be used here', e.tok, 'Waiting works in on/every/after blocks and in fn functions, but not inside x => … given to map, filter and friends. Use a for loop instead');
    if (ft && ft.list && args.some(function (a) { return /^async /.test(a.js); })) this.err('A function that waits can\'t be used inside ' + e.callee.name + '()', e.tok, 'Use a for loop instead');
    return { js: waits ? '(await ' + call + ')' : call, type: ret || 'any' };
  };

  Compiler.prototype.checkArgs = function (e, ft, scope, what, done) {
    var self = this, ps = ft.fn, n = e.args.length, need = ps.length - (ft.defaults || 0) - (ft.opt !== undefined ? ps.length - ft.opt : 0);
    if (ft.opt !== undefined) need = ft.opt;
    if (n < need || n > ps.length) this.err(what + ' takes ' + (need === ps.length ? ps.length : need + ' to ' + ps.length) + ' value' + (ps.length === 1 ? '' : 's') + ', but got ' + n, e.tok);
    e.args.forEach(function (a, i) {
      if (i >= ps.length) return;
      var t = done ? done[i].type : self.expr(a.value, scope, ps[i]).type;
      if (!fits(ps[i], t, self.classes)) self.err('Value ' + (i + 1) + ' of ' + what + ' should be ' + tname(ps[i]) + ', but this is ' + tname(t), a.value.tok, self.convertHint(ps[i], t));
    });
  };

  Compiler.prototype.match = function (e, scope, want) {
    var self = this, sub = this.expr(e.subject, scope), id = '__m' + (++this.tmp), types = [];
    var parts = ['{ const ' + id + ' = ' + sub.js + ';'];
    var hasAny = false;
    e.arms.forEach(function (arm) {
      var tests = arm.pats.map(function (p) {
        if (p.k === 'Any') { hasAny = true; return 'true'; }
        if (p.k === 'IsPat') { var ty = resolveType(p.type, self.classes, self.errors); return '__rt.is(' + id + ', ' + (ty && ty.cls ? self.safe(ty.cls) : JSON.stringify(tname(ty))) + ')'; }
        if (p.k === 'RangePat') { var a = self.expr(p.r.from, scope).js, b = self.expr(p.r.to, scope).js; return '(' + id + ' >= ' + a + ' && ' + id + (p.r.incl ? ' <= ' : ' < ') + b + ')'; }
        var v = self.expr(p.e, scope);
        if (!isAny(sub.type) && !isAny(v.type) && !fits(strip(sub.type), v.type, self.classes) && !(numeric(sub.type) && numeric(v.type))) self.warn('This pattern is ' + tname(v.type) + ' but the value is ' + tname(sub.type), p.e.tok);
        return '__rt.eq(' + id + ', ' + v.js + ')';
      });
      var test = tests.join(' || ');
      if (arm.guard) test = '(' + test + ') && (' + self.cond(arm.guard, scope, 'if') + ')';
      if (arm.body.e) {
        var r = self.expr(arm.body.e, scope, want);
        types.push(r.type);
        parts.push('if (' + test + ') return ' + r.js + ';');
      } else {
        var save = self.out, saveMap = self.lineMap;
        self.out = []; self.lineMap = [];
        var ms = new Scope(scope);
        ms.fn = { ret: null, async: scope.fn && scope.fn.async, infer: true, inferred: [] }; ms.fnBoundary = true;
        self.stmts(arm.body.block, ms, '');
        var body = self.out.join(' ');
        self.out = save; self.lineMap = saveMap;
        types.push(ms.fn.inferred[0] || 'void');
        parts.push('if (' + test + ') { ' + body + ' return; }');
      }
    });
    if (!hasAny) parts.push('return null;');
    parts.push('}');
    var inner = parts.join(' ');
    var waits = /\bawait\b/.test(inner) && scope.fn && scope.fn.async;
    parts = [waits ? '(await (async () => ' + inner + ')())' : '(() => ' + inner + ')()'];
    var t = types[0] || 'any';
    types.forEach(function (x) { if (!fits(t, x, self.classes)) t = fits(x, t, self.classes) ? x : 'any'; });
    if (!hasAny && t !== 'any' && t !== 'void') t = { opt: t };
    return { js: parts.join(' '), type: t };
  };

  // ================================================================ public
  function compile(src, opts) {
    opts = opts || {};
    var ast, d = detectVersion(String(src).replace(/\r\n?/g, '\n')), version = d.version || opts.version || 1;
    if (version !== 1 && version !== 2) return { ok: false, errors: [new R32Error('There is no Helvetic Script ' + version + ' yet', { line: 1, col: 1 }, 'Use #helvetic 1 or #helvetic 2')], warnings: [], js: '', version: version };
    var v2fix = function (e) {
      if (version === 2 && !e.v2) { e.message = String(e.message).replace(/\?\./g, '?/'); e.hint = String(e.hint || '').replace(/\?\./g, '?/').replace(/ \.fixed/, ' /fixed'); }
      return e;
    };
    try {
      var toks = lex(d.src);
      if (version === 2) toks = toV2(toks, 'program');
      var parser = new Parser(toks); parser.v2 = version === 2;
      ast = parser.program();
    } catch (e) {
      if (e instanceof R32Error) {
        if (version === 1 && /doesn't know the character "#"/.test(e.message)) e.hint = '#helvetic 2 must be on the very first line';
        return { ok: false, errors: [v2fix(e)], warnings: [], js: '', version: version };
      }
      throw e;
    }
    var c = new Compiler(opts), js = c.compile(ast);
    var errors = c.errors.sort(function (a, b) { return a.line - b.line || a.col - b.col; }).map(v2fix);
    if (version === 2) errors.forEach(function (e) { if (/values have no "/.test(e.message) && /^(int|float|num)/.test(e.message)) e.hint = 'To divide, use div. Numbers have /fixed(digits)'; });
    return { ok: errors.length === 0, errors: errors, warnings: c.warnings.map(v2fix), js: js, lineMap: c.lineMap, version: version };
  }

  var Run32 = { compile: compile, lex: lex, version: '2.0.0', languages: [1, 2], upgrade: upgrade, detectVersion: function (src) { return detectVersion(String(src || '').replace(/\r\n?/g, '\n')).version || 0; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = Run32;
  else root.Run32 = Run32;
})(typeof window !== 'undefined' ? window : this);
