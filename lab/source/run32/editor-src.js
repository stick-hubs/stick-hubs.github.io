// Helvetic Script code editor: CodeMirror 6 with Helvetic Script colours, live error checking and auto-complete.
// Built with esbuild into one file: window.Run32Editor.create(parent, options)
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection, placeholder as cmPlaceholder } from '@codemirror/view';
import { EditorState, Compartment } from '@codemirror/state';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { StreamLanguage, HighlightStyle, syntaxHighlighting, indentOnInput, bracketMatching, indentUnit } from '@codemirror/language';
import { linter, lintGutter, setDiagnostics } from '@codemirror/lint';
import { autocompletion, closeBrackets, closeBracketsKeymap, completeFromList } from '@codemirror/autocomplete';
import { searchKeymap, highlightSelectionMatches, openSearchPanel } from '@codemirror/search';
import { tags as t } from '@lezer/highlight';

const KEYWORDS = ['let', 'const', 'fn', 'return', 'if', 'else', 'while', 'for', 'in', 'break', 'continue', 'match', 'class', 'extends', 'self', 'super',
  'and', 'or', 'not', 'on', 'every', 'after', 'extern', 'use', 'as', 'is', 'try', 'catch', 'throw', 'await'];
const ATOMS = ['true', 'false', 'null'];
const TYPES = ['int', 'float', 'num', 'str', 'bool', 'any', 'void', 'obj'];

function codeToken(stream, st) {
    if (stream.sol() && stream.match(/^\s*#helvetic\s+\d+/)) { stream.skipToEnd(); return 'meta'; }
    if (stream.eatSpace()) return null;
    if (stream.match('//')) { stream.skipToEnd(); return 'comment'; }
    if (stream.match('/*')) { st.inComment = true; if (stream.skipTo('*/')) { stream.next(); stream.next(); st.inComment = false; } else stream.skipToEnd(); return 'comment'; }
    const ch = stream.peek();
    if (ch === '"' || ch === "'") { stream.next(); st.inStr = true; st.quote = ch; return 'string'; }
    if (/\d/.test(ch)) { stream.match(/^(0x[\da-f_]+|\d[\d_]*(\.\d[\d_]*)?(e[+-]?\d+)?)/i); return 'number'; }
    if (/[A-Za-z_]/.test(ch)) {
      const w = stream.match(/^[A-Za-z_]\w*/)[0];
      if (KEYWORDS.includes(w) || w === 'div') return 'keyword';
      if (ATOMS.includes(w)) return 'atom';
      if (TYPES.includes(w) || /^[A-Z]/.test(w)) return 'typeName';
      if (stream.match(/^\s*\(/, false)) return 'function(variableName)';
      return 'variableName';
    }
    if (stream.match(/^(\.\.=|->|=>|==|!=|<=|>=|\?\?|\?\.|\.\.|[+\-*\/%<>=!?:|&])/)) return 'operator';
    const c = stream.next();
    if (c === '{' || c === '[' || c === '(') st.braces++;
    else if (c === '}' || c === ']' || c === ')') st.braces = Math.max(0, st.braces - 1);
    return null;
  }

const run32Lang = StreamLanguage.define({
  name: 'run32',
  startState: () => ({ inStr: false, quote: '', depth: 0, inComment: false, braces: 0 }),
  copyState: s => Object.assign({}, s),
  token(stream, st) {
    if (st.inComment) { if (stream.skipTo('*/')) { stream.next(); stream.next(); st.inComment = false; } else stream.skipToEnd(); return 'comment'; }
    if (st.inStr) {
      if (st.depth) { // inside {…} in a string
        if (stream.peek() === '}') { stream.next(); st.depth = 0; return 'string.special'; }
        return codeToken(stream, st);
      }
      while (!stream.eol()) {
        const ch = stream.next();
        if (ch === '\\') { stream.next(); continue; }
        if (ch === st.quote) { st.inStr = false; return 'string'; }
        if (st.quote === '"' && ch === '{' && stream.peek() !== '{') { stream.backUp(1); if (stream.current().length) return 'string'; stream.next(); st.depth = 1; return 'string.special'; }
        if (st.quote === '"' && ch === '{') stream.next();
      }
      st.inStr = false;
      return 'string';
    }
    return codeToken(stream, st);
  },
  languageData: { commentTokens: { line: '//' }, closeBrackets: { brackets: ['(', '[', '{', '"'] }, indentOnInput: /^\s*[}\]]$/ },
  indent(st, textAfter, cx) { const close = /^\s*[}\])]/.test(textAfter) ? 1 : 0; return Math.max(0, st.braces - close) * cx.unit; }
});

const highlight = HighlightStyle.define([
  { tag: t.keyword, color: '#c678dd', fontWeight: '600' },
  { tag: t.atom, color: '#d19a66' },
  { tag: t.number, color: '#d19a66' },
  { tag: t.string, color: '#98c379' },
  { tag: t.special(t.string), color: '#e5c07b', fontWeight: '600' },
  { tag: t.comment, color: '#7f848e', fontStyle: 'italic' },
  { tag: t.typeName, color: '#e5c07b' },
  { tag: t.function(t.variableName), color: '#61afef' },
  { tag: t.variableName, color: '#e06c75' },
  { tag: t.operator, color: '#56b6c2' },
  { tag: t.meta, color: '#56b6c2', fontWeight: '700' }
]);

const theme = EditorView.theme({
  '&': { color: '#abb2bf', backgroundColor: '#1e2129', height: '100%', fontSize: '14.5px' },
  '.cm-content': { fontFamily: '"JetBrains Mono", Consolas, Menlo, monospace', caretColor: '#fff', padding: '8px 0' },
  '.cm-gutters': { backgroundColor: '#1a1d24', color: '#5c6370', border: 'none' },
  '.cm-activeLine': { backgroundColor: '#2a2f3a' },
  '.cm-activeLineGutter': { backgroundColor: '#2a2f3a', color: '#d7dae0' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: '#3e4451 !important' },
  '.cm-cursor': { borderLeftColor: '#fff' },
  '.cm-tooltip': { backgroundColor: '#282c34', border: '1px solid #3e4451', color: '#d7dae0' },
  '.cm-tooltip-autocomplete > ul > li[aria-selected]': { backgroundColor: '#3a6ea5', color: '#fff' },
  '.cm-diagnostic-error': { borderLeftColor: '#e06c75' },
  '.cm-diagnostic-warning': { borderLeftColor: '#e5c07b' },
  '.cm-scroller': { overflow: 'auto' },
  '.cm-panels': { backgroundColor: '#21252b', color: '#d7dae0' },
  '.cm-placeholder': { color: '#6b7280', fontStyle: 'italic' }
}, { dark: true });

function offsetOf(doc, line, col) {
  if (!line || line < 1) return 0;
  if (line > doc.lines) return doc.length;
  const l = doc.line(line);
  return Math.min(l.from + Math.max(0, (col || 1) - 1), l.to);
}

function completions(extra) {
  const base = [
    ...KEYWORDS.map(k => ({ label: k, type: 'keyword' })),
    ...ATOMS.map(k => ({ label: k, type: 'constant' })),
    ...TYPES.map(k => ({ label: k, type: 'type' })),
    ...['print', 'random', 'randint', 'floor', 'ceil', 'round', 'abs', 'sqrt', 'sin', 'cos', 'min', 'max', 'clamp', 'lerp', 'len', 'str', 'int', 'float', 'range', 'now', 'wait', 'ask', 'typeOf', 'toJson', 'fromJson']
      .map(f => ({ label: f, type: 'function', apply: f + '(' })),
    { label: 'fn', type: 'keyword', detail: 'function', apply: 'fn name() {\n  \n}' },
    { label: 'on start', type: 'keyword', apply: 'on start {\n  \n}' },
    { label: 'on frame', type: 'keyword', apply: 'on frame {\n  \n}' },
    { label: 'on key', type: 'keyword', apply: 'on key("space") {\n  \n}' },
    { label: 'on click', type: 'keyword', apply: 'on click {\n  \n}' },
    { label: 'for in range', type: 'keyword', apply: 'for i in 0..10 {\n  \n}' },
    { label: 'class', type: 'keyword', apply: 'class Name {\n  fn new() {\n    \n  }\n}' },
    { label: 'div', type: 'keyword', detail: 'divide (Helvetic Script 2)' },
    { label: '#helvetic 2', type: 'keyword', detail: 'use Helvetic Script 2' },
    ...['print', 'cls', 'wait', 'color'].map(c => ({ label: '/' + c, type: 'keyword', detail: 'command (Helvetic Script 2)', apply: '/' + c + (c === 'cls' ? '' : ' ') })),
    ...(extra || [])
  ];
  return completeFromList(base);
}

export function create(parent, opts = {}) {
  const lint = new Compartment();
  const readOnly = new Compartment();
  const ph = new Compartment();
  let view;
  const check = opts.check; // (code) => {errors, warnings}
  const runLint = check ? linter(v => {
    const code = v.state.doc.toString();
    const res = check(code);
    const out = [];
    (res.errors || []).forEach(e => { const from = offsetOf(v.state.doc, e.line, e.col); out.push({ from, to: Math.min(v.state.doc.length, from + 1), severity: 'error', message: e.message + (e.hint ? '\n💡 ' + e.hint : '') }); });
    (res.warnings || []).forEach(e => { const from = offsetOf(v.state.doc, e.line, e.col); out.push({ from, to: Math.min(v.state.doc.length, from + 1), severity: 'warning', message: e.message + (e.hint ? '\n💡 ' + e.hint : '') }); });
    if (opts.onCheck) opts.onCheck(res);
    return out;
  }, { delay: 400 }) : [];
  view = new EditorView({
    parent,
    state: EditorState.create({
      doc: opts.doc || '',
      extensions: [
        lineNumbers(), highlightActiveLineGutter(), history(), drawSelection(), indentOnInput(), bracketMatching(), closeBrackets(), highlightActiveLine(), highlightSelectionMatches(),
        indentUnit.of('  '), run32Lang, syntaxHighlighting(highlight), theme, lintGutter(),
        autocompletion({ override: [completions(opts.completions)] }),
        keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...searchKeymap, ...historyKeymap, indentWithTab,
          { key: 'Mod-Enter', run: () => { if (opts.onRun) opts.onRun(); return true; } },
          { key: 'Mod-s', run: () => { if (opts.onSave) opts.onSave(); return true; }, preventDefault: true }]),
        lint.of(runLint),
        readOnly.of(EditorState.readOnly.of(!!opts.readOnly)),
        ph.of(opts.placeholder ? cmPlaceholder(opts.placeholder) : []),
        EditorView.updateListener.of(u => { if (u.docChanged && opts.onChange) opts.onChange(u.state.doc.toString()); }),
        EditorView.lineWrapping
      ]
    })
  });
  return {
    view,
    get value() { return view.state.doc.toString(); },
    set value(text) { view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } }); },
    setPlaceholder(text) { view.dispatch({ effects: ph.reconfigure(text ? cmPlaceholder(text) : []) }); },
    setReadOnly(on) { view.dispatch({ effects: readOnly.reconfigure(EditorState.readOnly.of(!!on)) }); },
    focus() { view.focus(); },
    goto(line, col) { const pos = offsetOf(view.state.doc, line, col); view.dispatch({ selection: { anchor: pos }, scrollIntoView: true }); view.focus(); },
    insert(text) { const r = view.state.selection.main; view.dispatch({ changes: { from: r.from, to: r.to, insert: text }, selection: { anchor: r.from + text.length } }); view.focus(); },
    // Add a piece of code from the code menu: on its own line, lined up with the line the cursor is on,
    // with the cursor left inside the new { } (or at the end).
    insertCode(text) {
      const st = view.state, r = st.selection.main, line = st.doc.lineAt(r.head);
      const body = text.replace(/\n+$/, '');
      const multi = body.indexOf('\n') >= 0;
      if (!multi && line.text.slice(0, r.head - line.from).trim() && r.empty && /[(=,+\-*/ ]$/.test(line.text.slice(0, r.head - line.from))) {
        // inside an expression, e.g. after "x = ": just put it there
        view.dispatch({ changes: { from: r.from, to: r.to, insert: body }, selection: { anchor: r.from + body.length } }); view.focus(); return;
      }
      const indent = (line.text.match(/^\s*/) || [''])[0];
      const blank = !line.text.trim();
      const lines = body.split('\n').map((l, i) => (l ? indent + l : (i ? indent + '  ' : l)));
      let insert = lines.join('\n');
      let from, to;
      if (blank) { from = line.from; to = line.to; }
      else { from = to = line.to; insert = '\n' + insert; }
      if (multi && !blank) insert = '\n' + insert;
      if (multi && line.number < st.doc.lines && st.doc.line(line.number + 1).text.trim()) insert += '\n';
      // cursor: the empty line inside the braces, else the end
      let cursor = from + insert.replace(/\n$/, '').length;
      const m = /\{\n(\s*)\n/.exec(insert);
      if (m) cursor = from + m.index + 2 + m[1].length;
      view.dispatch({ changes: { from, to, insert }, selection: { anchor: cursor }, scrollIntoView: true });
      view.focus();
    },
    find() { openSearchPanel(view); },
    format() {
      // tidy indentation: 2 spaces per { level
      let depth = 0;
      const lines = view.state.doc.toString().split('\n').map(line => {
        const s = line.trim();
        if (!s) return '';
        const closes = (s.match(/^[}\])]+/) || [''])[0].length;
        const d = Math.max(0, depth - closes);
        const opens = (s.replace(/"(\\.|[^"\\])*"|'(\\.|[^'\\])*'|\/\/.*$/g, '').match(/[{[(]/g) || []).length;
        const shuts = (s.replace(/"(\\.|[^"\\])*"|'(\\.|[^'\\])*'|\/\/.*$/g, '').match(/[}\])]/g) || []).length;
        depth = Math.max(0, depth + opens - shuts);
        return '  '.repeat(d) + s;
      });
      this.value = lines.join('\n');
    },
    destroy() { view.destroy(); }
  };
}
