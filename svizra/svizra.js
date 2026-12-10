/* Svizra 2026-12-10: the web engine by Helvetic Software.
   Made from Helvetic Script (svizra/src/*.hel) by svizra/build.js. Don't edit this file: edit the .hel files and build again. */
(function () {
  'use strict';
  var rt = Run32.makeRuntime({ print: function (t) { console.log(t); }, onError: function (e) { console.error(e); } });
  rt.guard = function () {};   // Svizra's loops are meant to run long on big pages
  var engine = (function () {
return (async function (__rt) {
"use strict";
  const self$ = __rt.self;
  function jsNew(cls, args) {
    return Reflect.construct(cls, args);
  }
  function sv(x) {
    return (__rt.eq(x, null) ? "" : String(x));
  }
  function setOf(words) {
    let s = ({});
    for (const w of __rt.iter(words.split(" "))) {
      __rt.guard();
      s[w] = true;
    }
    return s;
  }
  let VOID = setOf("area base br col embed hr img input link meta source track wbr param keygen");
  let RAW = setOf("script style textarea title xmp plaintext");
  let CLOSES_P = setOf("address article aside blockquote details dialog div dl fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hgroup hr main menu nav ol p pre section table ul search");
  class Node {
    constructor(...args) {
      const self$ = this;
      this.id = 0;
      this.tag = "";
      this.text = "";
      this.attrs = null;
      this.kids = [];
      this.parent = null;
      this.decls = null;
      this.st = null;
      this.mw = (-1);
      this.mn = (-1);
      this.stamp = 0;
      this.mnStamp = 0;
      this.cb = 0;
      this.cbStamp = 0;
      this.svgUrl = "";
      this.svgColor = "";
      this.cl = null;
      this.new$(...args);
    }
    new$(tag) {
      const self$ = this;
      self$.tag = tag;
      self$.attrs = ({});
    }
    attr(name) {
      const self$ = this;
      let v = self$.attrs[name];
      return (__rt.eq(v, null) ? "" : v);
    }
    hasAttr(name) {
      const self$ = this;
      return !__rt.eq(self$.attrs[name], null);
    }
    classes() {
      const self$ = this;
      if (!__rt.eq(self$.cl, null)) {
        return self$.cl;
      }
      let c = self$.attr("class").trim();
      if ((c === "")) {
        self$.cl = [];
        return self$.cl;
      }
      let a = c;
      self$.cl = a.split(RegExp("\\s+"));
      return self$.cl;
    }
    textContent() {
      const self$ = this;
      if ((self$.tag === "#text")) {
        return self$.text;
      }
      let out = [];
      for (const k of __rt.iter(self$.kids)) {
        __rt.guard();
        out.push(k.textContent());
      }
      return out.join("");
    }
  }
  Node.make = (...a) => __rt.make(Node, a);
  class Doc {
    constructor(...args) {
      const self$ = this;
      this.root = null;
      this.html = null;
      this.body = null;
      this.url = "";
      this.base = "";
      this.title = "";
      this.icon = "";
      this.count = 0;
      this.styles = [];
      this.links = [];
      this.byId = null;
      this.values = null;
      this.checked = null;
      this.rules = null;
      this.scripts = 0;
      this.styled = false;
      this.mediaW = (-1);
      this.styleW = (-1);
      this.new$(...args);
    }
    new$(url) {
      const self$ = this;
      self$.url = url;
      self$.base = url;
      self$.byId = ({});
      self$.values = ({});
      self$.checked = ({});
      self$.root = self$.make("#root");
      self$.html = self$.make("html");
      self$.body = self$.make("body");
      self$.html.parent = self$.root;
      self$.root.kids.push(self$.html);
      self$.body.parent = self$.html;
      self$.html.kids.push(self$.body);
    }
    make(tag) {
      const self$ = this;
      let n = Node.make(tag);
      self$.count += 1;
      n.id = self$.count;
      self$.byId[__rt.str(n.id)] = n;
      return n;
    }
    node(id) {
      const self$ = this;
      return self$.byId[__rt.str(id)];
    }
    resolve(href) {
      const self$ = this;
      let h = href.trim();
      if ((h === "")) {
        return "";
      }
      try {
        let u = jsNew(URL, [h, self$.base]);
        return u.href;
      } catch (e) {
        return "";
      }
    }
  }
  Doc.make = (...a) => __rt.make(Doc, a);
  let ENT = ({"amp": "&", "lt": "<", "gt": ">", "quot": "\"", "apos": "'", "nbsp": " ", "copy": "©", "reg": "®", "trade": "™", "mdash": "—", "ndash": "–", "hellip": "…", "rsquo": "’", "lsquo": "‘", "ldquo": "“", "rdquo": "”", "sbquo": "‚", "bdquo": "„", "bull": "•", "middot": "·", "deg": "°", "times": "×", "divide": "÷", "euro": "€", "pound": "£", "yen": "¥", "cent": "¢", "laquo": "«", "raquo": "»", "larr": "←", "rarr": "→", "uarr": "↑", "darr": "↓", "harr": "↔", "sect": "§", "para": "¶", "plusmn": "±", "frac12": "½", "frac14": "¼", "frac34": "¾", "sup1": "¹", "sup2": "²", "sup3": "³", "micro": "µ", "auml": "ä", "ouml": "ö", "uuml": "ü", "Auml": "Ä", "Ouml": "Ö", "Uuml": "Ü", "szlig": "ß", "eacute": "é", "egrave": "è", "ecirc": "ê", "aacute": "á", "agrave": "à", "acirc": "â", "iacute": "í", "oacute": "ó", "uacute": "ú", "ccedil": "ç", "ntilde": "ñ", "Eacute": "É", "aring": "å", "oslash": "ø", "aelig": "æ", "thinsp": " ", "ensp": " ", "emsp": " ", "zwj": "", "zwnj": "", "shy": "", "lrm": "", "rlm": "", "hearts": "♥", "star": "☆", "check": "✓", "minus": "−", "prime": "′", "le": "≤", "ge": "≥", "ne": "≠", "infin": "∞", "pi": "π", "alpha": "α", "beta": "β", "gamma": "γ", "delta": "δ", "theta": "θ", "lambda": "λ", "mu": "μ", "sigma": "σ", "omega": "ω", "Delta": "Δ", "Omega": "Ω", "nbhy": "‑", "dagger": "†", "loz": "◊"});
  let ENT_RE = RegExp("&(#[xX][0-9a-fA-F]+|#[0-9]+|[a-zA-Z][a-zA-Z0-9]*);?", "g");
  function entity(m, g) {
    if (g.startsWith("#")) {
      let hex = (g.startsWith("#x") || g.startsWith("#X"));
      let gs = g;
      let n = window.parseInt((hex ? gs.slice(2) : gs.slice(1)), (hex ? 16 : 10));
      if (((n > 0) && (n < 1114112))) {
        if (((n >= 128) && (n < 160))) {
          return "";
        }
        return String.fromCodePoint(n);
      }
      return "";
    }
    let v = ENT[g];
    return (__rt.eq(v, null) ? m : v);
  }
  function decode(t) {
    if ((!t.includes("&"))) {
      return t;
    }
    let ta = t;
    return ta.replace(ENT_RE, (m, g) => { return entity(m, g); });
  }
  function isAlpha(c) {
    return ((((c >= 97) && (c <= 122))) || (((c >= 65) && (c <= 90))));
  }
  function isNameChar(c) {
    return (((((isAlpha(c) || (((c >= 48) && (c <= 57)))) || (c === 45)) || (c === 95)) || (c === 58)) || (c === 46));
  }
  function isSpace(c) {
    return (((((c === 32) || (c === 10)) || (c === 9)) || (c === 13)) || (c === 12));
  }
  class Reader {
    constructor(...args) {
      const self$ = this;
      this.doc = null;
      this.src = "";
      this.i = 0;
      this.stack = [];
      this.selfClose = false;
      this.new$(...args);
    }
    new$(doc, html) {
      const self$ = this;
      self$.doc = doc;
      self$.src = html;
      self$.stack = [doc.root, doc.html, doc.body];
    }
    top() {
      const self$ = this;
      return __rt.at(self$.stack, (self$.stack.length - 1));
    }
    findEnd(name, from) {
      const self$ = this;
      let s = self$.src;
      let i = from;
      while (true) {
        __rt.guard();
        let e = s.indexOf("</", i);
        if ((e < 0)) {
          return (-1);
        }
        if (__rt.eq(s.slice((e + 2), ((e + 2) + name.length)).toLowerCase(), name)) {
          return e;
        }
        i = (e + 2);
      }
      return (-1);
    }
    addText(t) {
      const self$ = this;
      if ((t === "")) {
        return;
      }
      let p = self$.top();
      let txt = decode(t);
      let last = ((p.kids.length > 0) ? __rt.at(p.kids, (p.kids.length - 1)) : null);
      if (((last !== null) && (last.tag === "#text"))) {
        last.text = (last.text + txt);
        return;
      }
      let n = self$.doc.make("#text");
      n.text = txt;
      n.parent = p;
      p.kids.push(n);
    }
    closeNearest(names, stops) {
      const self$ = this;
      let k = (self$.stack.length - 1);
      while ((k > 2)) {
        __rt.guard();
        let t = __rt.at(self$.stack, k).tag;
        if (__rt.eq(names[t], true)) {
          self$.stack = self$.stack.slice(0, k);
          return;
        }
        if (__rt.eq(stops[t], true)) {
          return;
        }
        k -= 1;
      }
    }
    closeTag(name) {
      const self$ = this;
      let k = (self$.stack.length - 1);
      while ((k > 2)) {
        __rt.guard();
        if ((__rt.at(self$.stack, k).tag.toLowerCase() === name)) {
          self$.stack = self$.stack.slice(0, k);
          return;
        }
        k -= 1;
      }
    }
    readAttrs(el, keepCase) {
      const self$ = this;
      let s = self$.src;
      let n = s.length;
      self$.selfClose = false;
      while ((self$.i < n)) {
        __rt.guard();
        let c = s.charCodeAt(self$.i);
        if (isSpace(c)) {
          self$.i += 1;
          continue;
        }
        if ((c === 62)) {
          self$.i += 1;
          return;
        }
        if ((c === 47)) {
          self$.i += 1;
          if (((self$.i < n) && __rt.eq(s.charCodeAt(self$.i), 62))) {
            self$.selfClose = true;
            self$.i += 1;
            return;
          }
          continue;
        }
        let start = self$.i;
        while ((self$.i < n)) {
          __rt.guard();
          let d = s.charCodeAt(self$.i);
          if ((((isSpace(d) || (d === 61)) || (d === 62)) || (((d === 47) && (self$.i > start))))) {
            break;
          }
          self$.i += 1;
        }
        if ((self$.i === start)) {
          self$.i += 1;
          continue;
        }
        let name = (keepCase ? s.slice(start, self$.i) : s.slice(start, self$.i).toLowerCase());
        while (((self$.i < n) && isSpace(s.charCodeAt(self$.i)))) {
          __rt.guard();
          self$.i += 1;
        }
        let value = "";
        if (((self$.i < n) && __rt.eq(s.charCodeAt(self$.i), 61))) {
          self$.i += 1;
          while (((self$.i < n) && isSpace(s.charCodeAt(self$.i)))) {
            __rt.guard();
            self$.i += 1;
          }
          let q = ((self$.i < n) ? s.charCodeAt(self$.i) : 0);
          if (((q === 34) || (q === 39))) {
            let e = s.indexOf(((q === 34) ? "\"" : "'"), (self$.i + 1));
            if ((e < 0)) {
              e = n;
            }
            value = s.slice((self$.i + 1), e);
            self$.i = (e + 1);
          } else {
            let vs = self$.i;
            while ((self$.i < n)) {
              __rt.guard();
              let d = s.charCodeAt(self$.i);
              if ((isSpace(d) || (d === 62))) {
                break;
              }
              self$.i += 1;
            }
            value = s.slice(vs, self$.i);
          }
        }
        if (__rt.eq(el.attrs[name], null)) {
          el.attrs[name] = decode(value);
        }
      }
    }
    open(name) {
      const self$ = this;
      if (__rt.eq(CLOSES_P[name], true)) {
        self$.closeNearest(({"p": true}), ({"button": true, "td": true, "th": true, "table": true, "li": true}));
      }
      if ((name === "li")) {
        self$.closeNearest(({"li": true}), ({"ul": true, "ol": true, "menu": true, "td": true, "table": true}));
      }
      if (((name === "dt") || (name === "dd"))) {
        self$.closeNearest(({"dt": true, "dd": true}), ({"dl": true, "table": true}));
      }
      if ((name === "tr")) {
        self$.closeNearest(({"tr": true}), ({"table": true, "tbody": true, "thead": true, "tfoot": true}));
      }
      if (((name === "td") || (name === "th"))) {
        self$.closeNearest(({"td": true, "th": true}), ({"tr": true, "table": true}));
      }
      if ((((name === "tbody") || (name === "thead")) || (name === "tfoot"))) {
        self$.closeNearest(({"tbody": true, "thead": true, "tfoot": true}), ({"table": true}));
      }
      if ((name === "option")) {
        self$.closeNearest(({"option": true}), ({"select": true, "datalist": true}));
      }
      if ((name === "optgroup")) {
        self$.closeNearest(({"option": true, "optgroup": true}), ({"select": true}));
      }
      if ((name === "a")) {
        self$.closeNearest(({"a": true}), ({"td": true, "table": true, "div": true, "li": true}));
      }
      let el = self$.doc.make(name);
      return el;
    }
    run() {
      const self$ = this;
      let s = self$.src;
      let n = s.length;
      while ((self$.i < n)) {
        __rt.guard();
        let lt = s.indexOf("<", self$.i);
        if ((lt < 0)) {
          self$.addText(s.slice(self$.i));
          break;
        }
        if ((lt > self$.i)) {
          self$.addText(s.slice(self$.i, lt));
        }
        self$.i = lt;
        if (s.startsWith("<!--", lt)) {
          let e = s.indexOf("-->", (lt + 4));
          self$.i = ((e < 0) ? n : (e + 3));
          continue;
        }
        let c2 = (((lt + 1) < n) ? s.charCodeAt((lt + 1)) : 0);
        if (((c2 === 33) || (c2 === 63))) {
          let e = s.indexOf(">", lt);
          self$.i = ((e < 0) ? n : (e + 1));
          continue;
        }
        if ((c2 === 47)) {
          let e = s.indexOf(">", lt);
          if ((e < 0)) {
            self$.i = n;
            break;
          }
          let j = (lt + 2);
          while (((j < e) && isNameChar(s.charCodeAt(j)))) {
            __rt.guard();
            j += 1;
          }
          let name = s.slice((lt + 2), j).toLowerCase();
          if ((name === "br")) {
            let br = self$.doc.make("br");
            br.parent = self$.top();
            self$.top().kids.push(br);
          } else if (((name === "p") && (!self$.stack.some((x) => { return (x.tag === "p"); })))) {
            let p = self$.doc.make("p");
            p.parent = self$.top();
            self$.top().kids.push(p);
          } else if ((name !== "")) {
            self$.closeTag(name);
          }
          self$.i = (e + 1);
          continue;
        }
        if ((!isAlpha(c2))) {
          self$.addText("<");
          self$.i = (lt + 1);
          continue;
        }
        let j = (lt + 1);
        while (((j < n) && isNameChar(s.charCodeAt(j)))) {
          __rt.guard();
          j += 1;
        }
        let name = s.slice((lt + 1), j).toLowerCase();
        self$.i = j;
        if ((((name === "html") || (name === "head")) || (name === "body"))) {
          let skip = Node.make(name);
          self$.readAttrs(skip, false);
          let into = ((name === "html") ? self$.doc.html : (((name === "body") ? self$.doc.body : null)));
          if (!__rt.eq(into, null)) {
            for (const k of __rt.iter(Object.keys(skip.attrs))) {
              __rt.guard();
              if (__rt.eq(into.attrs[k], null)) {
                into.attrs[k] = skip.attrs[k];
              }
            }
          }
          continue;
        }
        let inSvg = ((name === "svg") || self$.stack.some((x) => { return (x.tag === "svg"); }));
        let el = self$.open(name);
        if (inSvg) {
          el.tag = s.slice((lt + 1), j);
        }
        self$.readAttrs(el, inSvg);
        let parent = self$.top();
        el.parent = parent;
        parent.kids.push(el);
        if (__rt.eq(RAW[name], true)) {
          let e = self$.findEnd(name, self$.i);
          if ((e < 0)) {
            e = n;
          }
          let raw = s.slice(self$.i, e);
          if ((name === "script")) {
            self$.doc.scripts += 1;
          } else if ((name === "style")) {
            self$.doc.styles.push(({"text": raw, "base": "", "order": self$.doc.styles.length}));
          } else if ((name === "title")) {
            if ((self$.doc.title === "")) {
              self$.doc.title = decode(raw).trim();
            }
          } else {
            let t = self$.doc.make("#text");
            t.text = decode(raw);
            t.parent = el;
            el.kids.push(t);
          }
          let gt = s.indexOf(">", e);
          self$.i = ((gt < 0) ? n : (gt + 1));
          continue;
        }
        if ((__rt.eq(VOID[name], true) || ((self$.selfClose && inSvg)))) {
          self$.seeVoid(el);
          continue;
        }
        self$.stack.push(el);
      }
    }
    seeVoid(el) {
      const self$ = this;
      if (((el.tag === "base") && (self$.doc.base === self$.doc.url))) {
        let b = self$.doc.resolve(el.attr("href"));
        if ((b !== "")) {
          self$.doc.base = b;
        }
      }
      if ((el.tag === "link")) {
        let rel = el.attr("rel").toLowerCase();
        if ((rel.includes("stylesheet") && (!rel.includes("alternate")))) {
          let media = el.attr("media").toLowerCase();
          if ((((((media === "") || media.includes("screen")) || media.includes("all")) || media.includes("min-width")) || media.includes("max-width"))) {
            let u = self$.doc.resolve(el.attr("href"));
            if ((u !== "")) {
              self$.doc.links.push(u);
              self$.doc.styles.push(({"text": "", "base": u, "href": u, "order": self$.doc.styles.length}));
            }
          }
        }
        if ((rel.includes("icon") && (self$.doc.icon === ""))) {
          self$.doc.icon = self$.doc.resolve(el.attr("href"));
        }
      }
    }
  }
  Reader.make = (...a) => __rt.make(Reader, a);
  function parseHtml(html, url) {
    let doc = Doc.make(url);
    let r = Reader.make(doc, html);
    r.run();
    return doc;
  }
  function svgMarkup(n, color) {
    if ((n.tag === "#text")) {
      let t = n.text;
      return t.replace(RegExp("&", "g"), "&amp;").replace(RegExp("<", "g"), "&lt;");
    }
    let out = [("<" + n.tag)];
    let names = Object.keys(n.attrs);
    let hasNs = false;
    for (const k of __rt.iter(names)) {
      __rt.guard();
      let v = n.attrs[k];
      if (__rt.eq(k, "xmlns")) {
        hasNs = true;
      }
      if (k.startsWith("on")) {
        continue;
      }
      let vv = String(v).replace(RegExp("currentColor", "gi"), color).replace(RegExp("&", "g"), "&amp;").replace(RegExp("\"", "g"), "&quot;");
      out.push(((((" " + k) + "=\"") + vv) + "\""));
    }
    if (((n.tag === "svg") && (!hasNs))) {
      out.push(" xmlns=\"http://www.w3.org/2000/svg\"");
    }
    if (((n.tag === "svg") && (n.attr("fill") === ""))) {
      out.push(((" fill=\"" + color) + "\""));
    }
    out.push(">");
    for (const k of __rt.iter(n.kids)) {
      __rt.guard();
      out.push(svgMarkup(k, color));
    }
    out.push((("</" + n.tag) + ">"));
    return out.join("");
  }
  function splitTop(s0, sep) {
    let s = s0;
    let out = [];
    let depth = 0;
    let q = "";
    let start = 0;
    let n = s.length;
    let i = 0;
    while ((i < n)) {
      __rt.guard();
      let c = s.charAt(i);
      if ((q !== "")) {
        if ((c === q)) {
          q = "";
        }
        if ((c === "\\")) {
          i += 1;
        }
      } else if (((c === "\"") || (c === "'"))) {
        q = c;
      } else if (((c === "(") || (c === "["))) {
        depth += 1;
      } else if (((c === ")") || (c === "]"))) {
        depth = Math.max(0, (depth - 1));
      } else if (((c === sep) && (depth === 0))) {
        out.push(s.slice(start, i));
        start = (i + 1);
      }
      i += 1;
    }
    out.push(s.slice(start));
    return out;
  }
  function words(s) {
    let ws = s.trim();
    return splitTop(ws.replace(RegExp("\\s+", "g"), " "), " ").filter((w) => { return (w !== ""); });
  }
  class Part {
    constructor(...args) {
      const self$ = this;
      this.tag = "";
      this.id = "";
      this.cls = [];
      this.attrs = [];
      this.pseudo = [];
      this.comb = "";
    }
  }
  Part.make = (...a) => __rt.make(Part, a);
  class Sel {
    constructor(...args) {
      const self$ = this;
      this.parts = [];
      this.spec = 0;
    }
  }
  Sel.make = (...a) => __rt.make(Sel, a);
  let NEVER = setOf("hover active focus focus-within focus-visible visited target checked disabled indeterminate placeholder-shown invalid user-invalid open popover-open modal fullscreen autofill");
  function readName(s, i) {
    let j = i;
    let n = s.length;
    while ((j < n)) {
      __rt.guard();
      let c = s.charCodeAt(j);
      if ((c === 92)) {
        j += 2;
        continue;
      }
      if (((((isNameChar(c) && (c !== 46)) && (c !== 58))) || (c >= 128))) {
        j += 1;
      } else {
        break;
      }
    }
    return j;
  }
  function closeParen(s, i) {
    let depth = 0;
    let n = s.length;
    let j = i;
    while ((j < n)) {
      __rt.guard();
      let c = s.charAt(j);
      if ((c === "(")) {
        depth += 1;
      }
      if ((c === ")")) {
        depth -= 1;
        if ((depth === 0)) {
          return j;
        }
      }
      j += 1;
    }
    return n;
  }
  function unescapeCss(t) {
    if ((!t.includes("\\"))) {
      return t;
    }
    let ta = t;
    return ta.replace(RegExp("\\\\(.)", "g"), "$1");
  }
  function parseSel(text) {
    let s = text.trim();
    let sel = Sel.make();
    let parts = [];
    let cur = Part.make();
    let i = 0;
    let n = s.length;
    let comb = "";
    let spec = 0;
    let started = false;
    while ((i < n)) {
      __rt.guard();
      let c = s.charAt(i);
      if (((((((c === " ") || (c === "\n")) || (c === "\t")) || (c === ">")) || (c === "+")) || (c === "~"))) {
        let j = i;
        let k = " ";
        while ((j < n)) {
          __rt.guard();
          let d = s.charAt(j);
          if ((((d === ">") || (d === "+")) || (d === "~"))) {
            k = d;
          } else if ((((d !== " ") && (d !== "\n")) && (d !== "\t"))) {
            break;
          }
          j += 1;
        }
        if (started) {
          cur.comb = comb;
          parts.push(cur);
          cur = Part.make();
          started = false;
        }
        comb = k;
        i = j;
        continue;
      }
      started = true;
      if ((c === "*")) {
        i += 1;
        continue;
      }
      if ((c === "#")) {
        let j = readName(s, (i + 1));
        cur.id = unescapeCss(s.slice((i + 1), j));
        spec += 100;
        i = j;
        continue;
      }
      if ((c === ".")) {
        let j = readName(s, (i + 1));
        cur.cls.push(unescapeCss(s.slice((i + 1), j)));
        spec += 10;
        i = j;
        continue;
      }
      if ((c === "[")) {
        let j = s.indexOf("]", i);
        if ((j < 0)) {
          return null;
        }
        let inner = s.slice((i + 1), j);
        let m = inner.match(RegExp("^\\s*([\\w:-]+)\\s*(([~|^$*]?=)\\s*(\"[^\"]*\"|'[^']*'|[^\\s\\]]*))?\\s*(i)?\\s*$"));
        if (__rt.eq(m, null)) {
          return null;
        }
        let v = (m[4] ?? "");
        let va = v;
        if ((v.startsWith("\"") || v.startsWith("'"))) {
          v = va.slice(1, (-1));
        }
        cur.attrs.push([m[1].toLowerCase(), (m[3] ?? ""), v]);
        spec += 10;
        i = (j + 1);
        continue;
      }
      if ((c === ":")) {
        if (__rt.eq(s.charAt((i + 1)), ":")) {
          return null;
        }
        let j = readName(s, (i + 1));
        let name = s.slice((i + 1), j).toLowerCase();
        let arg = "";
        if (__rt.eq(s.charAt(j), "(")) {
          let e = closeParen(s, j);
          arg = s.slice((j + 1), e);
          j = (e + 1);
        }
        if (__rt.eq(NEVER[name], true)) {
          return null;
        }
        if (((((name === "before") || (name === "after")) || (name === "first-line")) || (name === "first-letter"))) {
          return null;
        }
        let inner = null;
        if ((((((name === "not") || (name === "is")) || (name === "where")) || (name === "matches")) || (name === "-webkit-any"))) {
          inner = [];
          for (const one of __rt.iter(splitTop(arg, ","))) {
            __rt.guard();
            let sub = parseSel(one);
            if (!__rt.eq(sub, null)) {
              inner.push(sub);
            }
          }
        }
        cur.pseudo.push([name, arg, inner]);
        if ((name !== "where")) {
          spec += 10;
        }
        i = j;
        continue;
      }
      if ((c === "&")) {
        return null;
      }
      let j = readName(s, i);
      if ((j === i)) {
        return null;
      }
      cur.tag = s.slice(i, j).toLowerCase();
      spec += 1;
      i = j;
    }
    if (((!started) && (parts.length === 0))) {
      return null;
    }
    if (started) {
      cur.comb = comb;
      parts.push(cur);
    }
    let out = [];
    let k = (parts.length - 1);
    while ((k >= 0)) {
      __rt.guard();
      let p = __rt.at(parts, k);
      p.comb = ((k > 0) ? __rt.at(parts, k).comb : "");
      out.push(p);
      k -= 1;
    }
    sel.parts = out;
    sel.spec = spec;
    return sel;
  }
  function prevEl(n) {
    let p = n.parent;
    if (__rt.eq(p, null)) {
      return null;
    }
    let kids = p.kids;
    let i = (kids.indexOf(n) - 1);
    while ((i >= 0)) {
      __rt.guard();
      if ((__rt.at(kids, i).tag !== "#text")) {
        return __rt.at(kids, i);
      }
      i -= 1;
    }
    return null;
  }
  function elIndex(n, fromEnd, sameTag) {
    let p = n.parent;
    if (__rt.eq(p, null)) {
      return 1;
    }
    let kids = p.kids;
    let count = 0;
    let list = (fromEnd ? kids.slice().reverse() : kids);
    for (const k of __rt.iter(list)) {
      __rt.guard();
      if ((k.tag === "#text")) {
        continue;
      }
      if ((sameTag && (k.tag !== n.tag))) {
        continue;
      }
      count += 1;
      if ((k === n)) {
        return count;
      }
    }
    return count;
  }
  function nthOk(arg, idx) {
    let a0 = arg.trim().toLowerCase();
    let a = a0.split(" of ")[0].replace(RegExp("\\s+", "g"), "");
    if (__rt.eq(a, "odd")) {
      return (__rt.mod(idx, 2) === 1);
    }
    if (__rt.eq(a, "even")) {
      return (__rt.mod(idx, 2) === 0);
    }
    let m = a.match(RegExp("^([+-]?\\d*)n([+-]\\d+)?$"));
    if (!__rt.eq(m, null)) {
      let ms = m[1];
      let step = (((ms === "") || (ms === "+")) ? 1 : (((ms === "-") ? (-1) : __rt.float(ms))));
      let off = (!__rt.eq(m[2], null) ? __rt.float(m[2]) : 0);
      if ((step === 0)) {
        return (idx === off);
      }
      let k = (((idx - off)) / step);
      return ((k >= 0) && (Math.floor(k) === k));
    }
    let num0 = window.parseInt(a, 10);
    return __rt.eq(num0, idx);
  }
  function partOk(p, n) {
    if (((n.tag === "#text") || (n.tag === "#root"))) {
      return false;
    }
    if (((p.tag !== "") && (p.tag !== n.tag.toLowerCase()))) {
      return false;
    }
    if (((p.id !== "") && (n.attr("id") !== p.id))) {
      return false;
    }
    if ((p.cls.length > 0)) {
      let have = n.classes();
      for (const c of __rt.iter(p.cls)) {
        __rt.guard();
        if ((!have.includes(c))) {
          return false;
        }
      }
    }
    for (const a of __rt.iter(p.attrs)) {
      __rt.guard();
      let v = n.attrs[a[0]];
      if (__rt.eq(v, null)) {
        return false;
      }
      let want = a[2];
      let vs = v;
      let op = a[1];
      if (((op === "=") && !__rt.eq(v, want))) {
        return false;
      }
      if (((op === "~=") && (!vs.split(" ").includes(want)))) {
        return false;
      }
      if (((op === "^=") && (!vs.startsWith(want)))) {
        return false;
      }
      if (((op === "$=") && (!vs.endsWith(want)))) {
        return false;
      }
      if (((op === "*=") && (!vs.includes(want)))) {
        return false;
      }
      if ((((op === "|=") && !__rt.eq(v, want)) && (!vs.startsWith((want + "-"))))) {
        return false;
      }
    }
    for (const ps of __rt.iter(p.pseudo)) {
      __rt.guard();
      let name = ps[0];
      let arg = ps[1];
      let ok = (() => { const __m1 = name; if (__rt.eq(__m1, "root")) return ((!__rt.eq(n.parent, null) && __rt.eq(n.parent.tag, "#root")) && (n.tag === "html")); if (__rt.eq(__m1, "link") || __rt.eq(__m1, "any-link")) return ((n.tag === "a") && n.hasAttr("href")); if (__rt.eq(__m1, "first-child")) return (elIndex(n, false, false) === 1); if (__rt.eq(__m1, "last-child")) return (elIndex(n, true, false) === 1); if (__rt.eq(__m1, "only-child")) return ((elIndex(n, false, false) === 1) && (elIndex(n, true, false) === 1)); if (__rt.eq(__m1, "first-of-type")) return (elIndex(n, false, true) === 1); if (__rt.eq(__m1, "last-of-type")) return (elIndex(n, true, true) === 1); if (__rt.eq(__m1, "nth-child")) return nthOk(arg, elIndex(n, false, false)); if (__rt.eq(__m1, "nth-last-child")) return nthOk(arg, elIndex(n, true, false)); if (__rt.eq(__m1, "nth-of-type")) return nthOk(arg, elIndex(n, false, true)); if (__rt.eq(__m1, "empty")) return n.kids.every((k) => { return ((k.tag === "#text") && (k.text.trim() === "")); }); if (__rt.eq(__m1, "not")) return (!anyOk(ps[2], n)); if (__rt.eq(__m1, "is") || __rt.eq(__m1, "where") || __rt.eq(__m1, "matches") || __rt.eq(__m1, "-webkit-any")) return anyOk(ps[2], n); if (__rt.eq(__m1, "has")) return false; if (__rt.eq(__m1, "lang")) return true; if (__rt.eq(__m1, "enabled") || __rt.eq(__m1, "required") || __rt.eq(__m1, "optional") || __rt.eq(__m1, "read-write") || __rt.eq(__m1, "defined") || __rt.eq(__m1, "scope")) return true; if (true) return false; })();
      if ((!ok)) {
        return false;
      }
    }
    return true;
  }
  function anyOk(list, n) {
    for (const s of __rt.iter(list)) {
      __rt.guard();
      if (selOk(s, n)) {
        return true;
      }
    }
    return false;
  }
  function listOk(list, n) {
    for (const one of __rt.iter(splitTop(list, ","))) {
      __rt.guard();
      let s = parseSel(one);
      if ((!__rt.eq(s, null) && selOk(s, n))) {
        return true;
      }
    }
    return false;
  }
  function selOk(sel, n) {
    return matchFrom(sel.parts, 0, n);
  }
  function matchFrom(parts, k, n) {
    let p = __rt.at(parts, k);
    if ((!partOk(p, n))) {
      return false;
    }
    if ((k === (parts.length - 1))) {
      return true;
    }
    let comb = p.comb;
    if ((comb === ">")) {
      let up = n.parent;
      return (!__rt.eq(up, null) && matchFrom(parts, (k + 1), up));
    }
    if ((comb === "+")) {
      let pr = prevEl(n);
      return (!__rt.eq(pr, null) && matchFrom(parts, (k + 1), pr));
    }
    if ((comb === "~")) {
      let pr = prevEl(n);
      while (!__rt.eq(pr, null)) {
        __rt.guard();
        if (matchFrom(parts, (k + 1), pr)) {
          return true;
        }
        pr = prevEl(pr);
      }
      return false;
    }
    let up = n.parent;
    while (!__rt.eq(up, null)) {
      __rt.guard();
      if (matchFrom(parts, (k + 1), up)) {
        return true;
      }
      up = up.parent;
    }
    return false;
  }
  class Rule {
    constructor(...args) {
      const self$ = this;
      this.sel = null;
      this.seen = 0;
      this.decls = [];
      this.key = 0;
      this.new$(...args);
    }
    new$(sel) {
      const self$ = this;
      self$.sel = sel;
    }
  }
  Rule.make = (...a) => __rt.make(Rule, a);
  class Rules {
    constructor(...args) {
      const self$ = this;
      this.byId = null;
      this.byClass = null;
      this.byTag = null;
      this.any = [];
      this.count = 0;
      this.new$(...args);
    }
    new$() {
      const self$ = this;
      self$.byId = ({});
      self$.byClass = ({});
      self$.byTag = ({});
    }
    add(r) {
      const self$ = this;
      let p = __rt.at(r.sel.parts, 0);
      let box = null;
      let key = "";
      if ((p.id !== "")) {
        box = self$.byId;
        key = p.id;
      } else if ((p.cls.length > 0)) {
        box = self$.byClass;
        key = __rt.at(p.cls, 0);
      } else if ((p.tag !== "")) {
        box = self$.byTag;
        key = p.tag;
      }
      if (__rt.eq(box, null)) {
        self$.any.push(r);
        return;
      }
      let list = box[key];
      if (__rt.eq(list, null)) {
        list = [];
        box[key] = list;
      }
      list.push(r);
    }
  }
  Rules.make = (...a) => __rt.make(Rules, a);
  function parseDecls(body) {
    let out = [];
    for (const d of __rt.iter(splitTop(body, ";"))) {
      __rt.guard();
      let c = d.indexOf(":");
      if ((c <= 0)) {
        continue;
      }
      let da = d;
      let prop = da.slice(0, c).trim();
      let value = da.slice((c + 1)).trim();
      if ((!prop.startsWith("--"))) {
        prop = prop.toLowerCase();
      }
      let imp = false;
      let va = value;
      let m = va.match(RegExp("!\\s*important\\s*$", "i"));
      if (!__rt.eq(m, null)) {
        imp = true;
        value = va.slice(0, m.index).trim();
      }
      if (((value === "") && (!prop.startsWith("--")))) {
        continue;
      }
      out.push([prop, value, imp]);
    }
    return out;
  }
  let MEDIA_W = 1024;
  let MEDIA_H = 768;
  function mediaOk(q0) {
    let q = q0.toLowerCase().trim();
    if (__rt.eq(q, "")) {
      return true;
    }
    for (const one of __rt.iter(splitTop(q, ","))) {
      __rt.guard();
      if (mediaOne(one.trim())) {
        return true;
      }
    }
    return false;
  }
  function mediaOne(q) {
    let qa = q;
    if ((q.startsWith("print") || q.startsWith("speech"))) {
      return false;
    }
    if (q.startsWith("not ")) {
      return (!mediaOne(qa.slice(4)));
    }
    let ok = true;
    let re = RegExp("\\(\\s*([a-z-]+)\\s*(:\\s*([^)]+))?\\)", "g");
    let m = re.exec(q);
    while (!__rt.eq(m, null)) {
      __rt.guard();
      let f = m[1];
      let v = (m[3] ?? "");
      let px = mediaLen(v);
      if (((f === "min-width") && (!((MEDIA_W >= px))))) {
        ok = false;
      }
      if (((f === "max-width") && (!((MEDIA_W <= px))))) {
        ok = false;
      }
      if (((f === "min-height") && (!((MEDIA_H >= px))))) {
        ok = false;
      }
      if (((f === "max-height") && (!((MEDIA_H <= px))))) {
        ok = false;
      }
      if (((f === "prefers-color-scheme") && (v.trim() === "dark"))) {
        ok = false;
      }
      if (((f === "prefers-reduced-motion") && (v.trim() === "reduce"))) {
        ok = false;
      }
      if ((f === "orientation")) {
        ok = (ok && (((v.trim() === "portrait")) === ((MEDIA_H > MEDIA_W))));
      }
      if (((f === "hover") && (v.trim() === "none"))) {
        ok = false;
      }
      if (((f === "pointer") && (v.trim() === "coarse"))) {
        ok = false;
      }
      m = re.exec(q);
    }
    let r2 = RegExp("\\(\\s*(\\d*\\.?\\d+)(px|em|rem)\\s*(<=?|>=?)\\s*width\\s*(<=?|>=?)?\\s*(\\d*\\.?\\d+)?(px|em|rem)?\\s*\\)|\\(\\s*width\\s*(<=?|>=?)\\s*(\\d*\\.?\\d+)(px|em|rem)\\s*\\)", "g");
    let m2 = r2.exec(q);
    while (!__rt.eq(m2, null)) {
      __rt.guard();
      if (!__rt.eq(m2[7], null)) {
        let px = mediaLen((m2[8] + m2[9]));
        let op = m2[7];
        if (((((op === ">=") || (op === ">"))) && (MEDIA_W < px))) {
          ok = false;
        }
        if (((((op === "<=") || (op === "<"))) && (MEDIA_W > px))) {
          ok = false;
        }
      }
      m2 = r2.exec(q);
    }
    return ok;
  }
  function mediaLen(v) {
    let a = v.trim();
    let n = window.parseFloat(a);
    if (window.isNaN(n)) {
      return 0;
    }
    if (a.endsWith("em")) {
      return (n * 16);
    }
    return n;
  }
  function addSheet(rules, text0, origin, doc, base) {
    let t = text0;
    let text = t.replace(RegExp("/\\*[\\s\\S]*?\\*/", "g"), "");
    let n = text.length;
    let i = 0;
    while ((i < n)) {
      __rt.guard();
      let open = text.indexOf("{", i);
      let semi = text.indexOf(";", i);
      if (((open < 0) && (semi < 0))) {
        break;
      }
      let pre = text.slice(i, ((open < 0) ? n : open)).trim();
      if (((pre.startsWith("@") && (semi >= 0)) && (((open < 0) || (semi < open))))) {
        let st = text.slice(i, semi).trim();
        if ((st.startsWith("@import") && !__rt.eq(doc, null))) {
          let m = st.match(RegExp("@import\\s+(url\\()?\\s*[\"']?([^\"')\\s]+)[\"']?\\s*\\)?\\s*([^;]*)"));
          if ((!__rt.eq(m, null) && mediaOk((m[3] ?? "")))) {
            let href = m[2];
            try {
              let u = jsNew(URL, [href, base]);
              doc.links.push(u.href);
            } catch (e) {
            }
          }
        }
        i = (semi + 1);
        continue;
      }
      if ((open < 0)) {
        break;
      }
      let close = blockEnd(text, open);
      let body = text.slice((open + 1), close);
      if (pre.startsWith("@")) {
        let at = pre.toLowerCase();
        if (at.startsWith("@media")) {
          let pa = pre;
          if (mediaOk(pa.slice(6))) {
            addSheet(rules, body, origin, doc, base);
          }
        } else if ((((at.startsWith("@supports") || at.startsWith("@layer")) || at.startsWith("@container")) || at.startsWith("@document"))) {
          if ((!at.includes("not "))) {
            addSheet(rules, body, origin, doc, base);
          }
        }
        i = (close + 1);
        continue;
      }
      let decls = parseDecls(body);
      if (((decls.length > 0) && (!body.includes("{")))) {
        for (const one of __rt.iter(splitTop(pre, ","))) {
          __rt.guard();
          let s = parseSel(one);
          if (__rt.eq(s, null)) {
            continue;
          }
          let r = Rule.make(s);
          r.decls = decls;
          rules.count += 1;
          r.key = (((origin * 100000000) + (s.spec * 100000)) + rules.count);
          rules.add(r);
        }
      }
      i = (close + 1);
    }
  }
  function blockEnd(text, open) {
    let depth = 0;
    let n = text.length;
    let j = open;
    while ((j < n)) {
      __rt.guard();
      let c = text.charCodeAt(j);
      if ((c === 123)) {
        depth += 1;
      }
      if ((c === 125)) {
        depth -= 1;
        if ((depth === 0)) {
          return j;
        }
      }
      j += 1;
    }
    return n;
  }
  let UA_CSS = ["html, body, div, section, article, aside, nav, header, footer, main, address, figure, figcaption, form, fieldset, details, summary, hgroup, center, dl, dd, dt, blockquote, p, pre, h1, h2, h3, h4, h5, h6, ul, ol, menu, dir, hr, caption, legend, noscript, search, frameset, optgroup { display: block }", "li { display: list-item }", "head, script, style, link, meta, title, template, base, datalist, area, map, param, source, track, dialog, noembed, rp { display: none }", "[hidden] { display: none }", "dialog[open] { display: block }", "table { display: table; border-spacing: 2px; border-collapse: separate; box-sizing: border-box }", "thead, tbody, tfoot { display: table-row-group }", "tr { display: table-row }", "td, th { display: table-cell; padding: 1px; vertical-align: middle }", "th { font-weight: bold; text-align: center }", "caption { text-align: center }", "body { margin: 8px }", "p, dl, multicol { margin: 1em 0 }", "blockquote, figure { margin: 1em 40px }", "dd { margin-left: 40px }", "h1 { font-size: 2em; margin: 0.67em 0; font-weight: bold }", "h2 { font-size: 1.5em; margin: 0.83em 0; font-weight: bold }", "h3 { font-size: 1.17em; margin: 1em 0; font-weight: bold }", "h4 { margin: 1.33em 0; font-weight: bold }", "h5 { font-size: 0.83em; margin: 1.67em 0; font-weight: bold }", "h6 { font-size: 0.67em; margin: 2.33em 0; font-weight: bold }", "ul, ol, menu, dir { margin: 1em 0; padding-left: 40px }", "ul ul, ol ul, ul ol, ol ol { margin-top: 0; margin-bottom: 0 }", "ul { list-style-type: disc }", "ol { list-style-type: decimal }", "ul ul { list-style-type: circle }", "ul ul ul { list-style-type: square }", "b, strong, th { font-weight: bold }", "i, em, cite, var, dfn, address { font-style: italic }", "u, ins { text-decoration: underline }", "s, strike, del { text-decoration: line-through }", "small { font-size: smaller }", "big { font-size: larger }", "sub, sup { font-size: smaller }", "sup { vertical-align: super }", "sub { vertical-align: sub }", "pre, code, kbd, samp, tt, xmp, plaintext, listing { font-family: monospace }", "pre, xmp, plaintext, listing { white-space: pre; margin: 1em 0 }", "mark { background-color: yellow; color: black }", "a[href] { color: #1a0dab; text-decoration: underline }", "hr { border: 1px inset #c8c8c8; margin: 0.5em auto; color: gray }", "center { text-align: center }", "nobr { white-space: nowrap }", "img, svg, video, canvas, iframe, embed, object, audio, input, button, select, textarea, meter, progress { display: inline-block }", "iframe { border: 2px inset #c8c8c8 }", "input, select, textarea, button { font-size: 13.333px; font-family: system-ui, sans-serif; color: black }", "button, input[type=submit], input[type=button], input[type=reset] { padding: 1px 6px; border: 2px outset #c8c8c8; background-color: #efefef; text-align: center }", "fieldset { margin: 0 2px; padding: 0.35em 0.75em 0.625em; border: 2px groove #c0c0c0 }", "legend { padding: 0 2px }", "summary { display: block; font-weight: bold }", "details > :not(summary) { display: none }", "details[open] > :not(summary) { display: block }", "marquee { display: block }", "abbr[title] { text-decoration: underline }"].join("\n");
  let UA_RULES = Rules.make();
  addSheet(UA_RULES, UA_CSS, 0, null, "");
  function styleDoc(doc) {
    let rules = Rules.make();
    for (const s of __rt.iter(doc.styles)) {
      __rt.guard();
      let b = (s.base ?? "");
      addSheet(rules, s.text, 1, doc, ((b === "") ? doc.base : b));
    }
    doc.rules = rules;
    doc.styled = true;
    matchAll(doc, doc.root, rules);
  }
  function candidates(rules, n, out) {
    let id = n.attr("id");
    if ((id !== "")) {
      let l = rules.byId[id];
      if (!__rt.eq(l, null)) {
        for (const r of __rt.iter(l)) {
          __rt.guard();
          out.push(r);
        }
      }
    }
    let cls = n.classes();
    if ((cls.length === 1)) {
      let l = rules.byClass[__rt.at(cls, 0)];
      if (!__rt.eq(l, null)) {
        for (const r of __rt.iter(l)) {
          __rt.guard();
          out.push(r);
        }
      }
    } else if ((cls.length > 1)) {
      for (const c of __rt.iter(cls)) {
        __rt.guard();
        let l = rules.byClass[c];
        if (!__rt.eq(l, null)) {
          for (const r of __rt.iter(l)) {
            __rt.guard();
            if (!__rt.eq(r.seen, n.id)) {
              r.seen = n.id;
              out.push(r);
            }
          }
        }
      }
    }
    let l2 = rules.byTag[n.tag.toLowerCase()];
    if (!__rt.eq(l2, null)) {
      for (const r of __rt.iter(l2)) {
        __rt.guard();
        out.push(r);
      }
    }
    for (const r of __rt.iter(rules.any)) {
      __rt.guard();
      out.push(r);
    }
  }
  function matchAll(doc, n, rules) {
    if (((n.tag !== "#text") && (n.tag !== "#root"))) {
      let decls = [];
      let ua = [];
      candidates(UA_RULES, n, ua);
      let uaHit = ua.filter((r) => { return selOk(r.sel, n); });
      uaHit.sort((a, b) => { return (a.key - b.key); });
      for (const r of __rt.iter(uaHit)) {
        __rt.guard();
        for (const d of __rt.iter(r.decls)) {
          __rt.guard();
          decls.push(d);
        }
      }
      for (const d of __rt.iter(presentational(n))) {
        __rt.guard();
        decls.push(d);
      }
      let list = [];
      candidates(rules, n, list);
      let hit = list.filter((r) => { return selOk(r.sel, n); });
      hit.sort((a, b) => { return (a.key - b.key); });
      for (const r of __rt.iter(hit)) {
        __rt.guard();
        for (const d of __rt.iter(r.decls)) {
          __rt.guard();
          decls.push(d);
        }
      }
      let inline = n.attr("style");
      if ((inline !== "")) {
        for (const d of __rt.iter(parseDecls(inline))) {
          __rt.guard();
          decls.push(d);
        }
      }
      n.decls = decls;
    }
    for (const k of __rt.iter(n.kids)) {
      __rt.guard();
      matchAll(doc, k, rules);
    }
  }
  function presentational(n) {
    let extra = [];
    let bg = n.attr("bgcolor");
    if ((bg !== "")) {
      extra.push(["background-color", bg, false]);
    }
    if ((n.tag === "font")) {
      if ((n.attr("color") !== "")) {
        extra.push(["color", n.attr("color"), false]);
      }
      if ((n.attr("face") !== "")) {
        extra.push(["font-family", n.attr("face"), false]);
      }
      let sz = n.attr("size");
      if ((sz !== "")) {
        let sizes = ["10px", "13px", "16px", "18px", "24px", "32px", "48px"];
        let v = window.parseInt(sz, 10);
        if ((sz.startsWith("+") || sz.startsWith("-"))) {
          v = (3 + v);
        }
        if ((!window.isNaN(v))) {
          extra.push(["font-size", __rt.at(sizes, (__rt.clamp(v, 1, 7) - 1)), false]);
        }
      }
    }
    let align = n.attr("align").toLowerCase();
    if ((align !== "")) {
      if (((n.tag === "img") || (n.tag === "table"))) {
        if (((align === "center") && (n.tag === "table"))) {
          extra.push(["margin-left", "auto", false]);
          extra.push(["margin-right", "auto", false]);
        }
        if (((align === "left") || (align === "right"))) {
          extra.push(["float", align, false]);
        }
      } else {
        extra.push(["text-align", align, false]);
      }
    }
    if (((n.tag === "body") || (n.tag === "#root"))) {
      if ((n.attr("text") !== "")) {
        extra.push(["color", n.attr("text"), false]);
      }
    }
    for (const k of __rt.iter(["width", "height"])) {
      __rt.guard();
      let v = n.attr(k);
      if (((v !== "") && ((((((((((((n.tag === "img") || (n.tag === "table")) || (n.tag === "td")) || (n.tag === "th")) || (n.tag === "iframe")) || (n.tag === "video")) || (n.tag === "canvas")) || (n.tag === "svg")) || (n.tag === "embed")) || (n.tag === "object")) || (n.tag === "hr"))))) {
        let va = v;
        let px = (!__rt.eq(va.match(RegExp("^\\s*\\d+(\\.\\d+)?\\s*$")), null) ? (v.trim() + "px") : v);
        extra.push([k, px, false]);
      }
    }
    if ((n.tag === "table")) {
      let b = n.attr("border");
      if (((b !== "") && (b !== "0"))) {
        extra.push(["border", (b + "px outset gray"), false]);
      }
      let cs = n.attr("cellspacing");
      if ((cs !== "")) {
        extra.push(["border-spacing", (cs + "px"), false]);
      }
    }
    if ((((n.tag === "td") || (n.tag === "th")))) {
      let t = n.parent;
      while ((!__rt.eq(t, null) && !__rt.eq(t.tag, "table"))) {
        __rt.guard();
        t = t.parent;
      }
      if (!__rt.eq(t, null)) {
        let cp = t.attr("cellpadding");
        if (!__rt.eq(cp, "")) {
          extra.push(["padding", (cp + "px"), false]);
        }
        let b = t.attr("border");
        if ((!__rt.eq(b, "") && !__rt.eq(b, "0"))) {
          extra.push(["border", "1px inset gray", false]);
        }
      }
      if ((n.attr("valign") !== "")) {
        extra.push(["vertical-align", n.attr("valign"), false]);
      }
      if (n.hasAttr("nowrap")) {
        extra.push(["white-space", "nowrap", false]);
      }
    }
    if (((n.tag === "hr") && (n.attr("color") !== ""))) {
      extra.push(["border-color", n.attr("color"), false]);
    }
    return extra;
  }
  let ROOT_FS = 16;
  let VW = 1024;
  let VH = 768;
  let INHERIT_KEYS = ["color", "fs", "fw", "fi", "ff", "ta", "lhF", "lhPx", "ws", "lst", "tt", "ul", "lt", "vis", "vars", "font", "brk"];
  function baseStyle() {
    let st = ({"color": "#000", "fs": 16, "fw": "400", "fi": false, "ff": "\"Times New Roman\", Times, serif", "ta": "left", "lhF": 1.2, "lhPx": (-1), "ws": "normal", "lst": "disc", "tt": "none", "ul": false, "lt": false, "vis": true, "vars": ({}), "brk": false});
    finishStyle(st);
    return st;
  }
  function freshStyle(ps) {
    let st = ({});
    for (const k of __rt.iter(INHERIT_KEYS)) {
      __rt.guard();
      st[k] = ps[k];
    }
    st.display = "inline";
    st.bg = "";
    st.bgImg = "";
    st.grad = null;
    st.mask = "";
    st.r = ({});
    st.pos = "static";
    st.float = "none";
    st.bs = "content-box";
    st.va = "baseline";
    st.fd = "row";
    st.wrap = false;
    st.jc = "flex-start";
    st.ai = "stretch";
    st.as = "auto";
    st.grow = 0;
    st.shrink = 1;
    st.bwRaw = ["", "", "", ""];
    st.bstyle = ["none", "none", "none", "none"];
    st.bc = ["", "", "", ""];
    st.bw = [0, 0, 0, 0];
    st.clip = false;
    st.ul = ps.ul;
    st.lt = ps.lt;
    return st;
  }
  function resolveVars(v, vars, depth) {
    if (((!v.includes("var(")) || (depth > 8))) {
      return v;
    }
    let s = v;
    let i = s.indexOf("var(");
    let e = closeParen(s, (i + 3));
    let inside = s.slice((i + 4), e);
    let comma = inside.indexOf(",");
    let name = (((comma < 0) ? inside : inside.slice(0, comma))).trim();
    let val = vars[name];
    if ((__rt.eq(val, null) || __rt.eq(String(val).trim(), ""))) {
      if ((comma < 0)) {
        return null;
      }
      val = inside.slice((comma + 1)).trim();
    }
    let got = resolveVars(String(val), vars, (depth + 1));
    if (__rt.eq(got, null)) {
      return null;
    }
    return resolveVars(((s.slice(0, i) + got) + s.slice((e + 1))), vars, (depth + 1));
  }
  function px(v0, st, cw) {
    if (__rt.eq(v0, null)) {
      return (0 / 0);
    }
    let v = String(v0).trim().toLowerCase();
    if (((((((__rt.eq(v, "") || __rt.eq(v, "auto")) || __rt.eq(v, "none")) || __rt.eq(v, "normal")) || __rt.eq(v, "fit-content")) || __rt.eq(v, "max-content")) || __rt.eq(v, "min-content"))) {
      return (0 / 0);
    }
    if (__rt.eq(v, "0")) {
      return 0;
    }
    let c = v.charCodeAt(0);
    if (((((((c >= 48) && (c <= 57))) || (c === 46)) || (c === 45)) || (c === 43))) {
      let n = window.parseFloat(v);
      if (window.isNaN(n)) {
        return n;
      }
      let unit = v.replace(RegExp("^[-+]?[0-9.]+(e[-+]?[0-9]+)?"), "");
      return unitPx(n, unit, st, cw);
    }
    if ((v.startsWith("calc(") || v.startsWith("-webkit-calc("))) {
      return calc(v.slice((v.indexOf("(") + 1), (-1)), st, cw);
    }
    if (((v.startsWith("min(") || v.startsWith("max(")) || v.startsWith("clamp("))) {
      let open = v.indexOf("(");
      let fname = v.slice(0, open);
      let args = splitTop(v.slice((open + 1), (-1)), ",").map((a) => { return px(a, st, cw); });
      if (args.some((a) => { return window.isNaN(a); })) {
        let ok = args.filter((a) => { return (!window.isNaN(a)); });
        if ((ok.length === 0)) {
          return (0 / 0);
        }
        args = ok;
      }
      if ((fname === "min")) {
        return args.reduce((a, b) => { return Math.min(a, b); });
      }
      if ((fname === "max")) {
        return args.reduce((a, b) => { return Math.max(a, b); });
      }
      if ((args.length === 3)) {
        return Math.max(__rt.at(args, 0), Math.min(__rt.at(args, 1), __rt.at(args, 2)));
      }
      return __rt.at(args, 0);
    }
    if (__rt.eq(v, "thin")) {
      return 1;
    }
    if (__rt.eq(v, "medium")) {
      return 3;
    }
    if (__rt.eq(v, "thick")) {
      return 5;
    }
    return (0 / 0);
  }
  function unitPx(n, unit, st, cw) {
    let fs = (!__rt.eq(st, null) ? st.fs : 16);
    return (() => { const __m2 = unit; if (__rt.eq(__m2, "") || __rt.eq(__m2, "px")) return n; if (__rt.eq(__m2, "em")) return (n * fs); if (__rt.eq(__m2, "rem")) return (n * ROOT_FS); if (__rt.eq(__m2, "%")) return ((n * cw) / 100); if (__rt.eq(__m2, "vw") || __rt.eq(__m2, "svw") || __rt.eq(__m2, "lvw") || __rt.eq(__m2, "dvw")) return ((n * VW) / 100); if (__rt.eq(__m2, "vh") || __rt.eq(__m2, "svh") || __rt.eq(__m2, "lvh") || __rt.eq(__m2, "dvh")) return ((n * VH) / 100); if (__rt.eq(__m2, "vmin")) return ((n * Math.min(VW, VH)) / 100); if (__rt.eq(__m2, "vmax")) return ((n * Math.max(VW, VH)) / 100); if (__rt.eq(__m2, "pt")) return ((n * 4) / 3); if (__rt.eq(__m2, "pc")) return (n * 16); if (__rt.eq(__m2, "in")) return (n * 96); if (__rt.eq(__m2, "cm")) return ((n * 96) / 2.54); if (__rt.eq(__m2, "mm")) return ((n * 96) / 25.4); if (__rt.eq(__m2, "q")) return ((n * 96) / 101.6); if (__rt.eq(__m2, "ex") || __rt.eq(__m2, "ch")) return ((n * fs) * 0.5); if (__rt.eq(__m2, "lh") || __rt.eq(__m2, "rlh")) return ((n * fs) * 1.2); if (__rt.eq(__m2, "cqw") || __rt.eq(__m2, "cqi")) return ((n * cw) / 100); if (true) return (0 / 0); })();
  }
  class Calc {
    constructor(...args) {
      const self$ = this;
      this.s = "";
      this.i = 0;
      this.st = null;
      this.cw = 0;
      this.new$(...args);
    }
    new$(s, st, cw) {
      const self$ = this;
      self$.s = s;
      self$.st = st;
      self$.cw = cw;
    }
    skip() {
      const self$ = this;
      while (((self$.i < self$.s.length) && __rt.eq(self$.s.charAt(self$.i), " "))) {
        __rt.guard();
        self$.i += 1;
      }
    }
    expr() {
      const self$ = this;
      let v = self$.term();
      self$.skip();
      while ((self$.i < self$.s.length)) {
        __rt.guard();
        let c = self$.s.charAt(self$.i);
        if (((c !== "+") && (c !== "-"))) {
          break;
        }
        self$.i += 1;
        let r = self$.term();
        v = ((c === "+") ? (v + r) : (v - r));
        self$.skip();
      }
      return v;
    }
    term() {
      const self$ = this;
      let v = self$.factor();
      self$.skip();
      while ((self$.i < self$.s.length)) {
        __rt.guard();
        let c = self$.s.charAt(self$.i);
        if (((c !== "*") && (c !== "/"))) {
          break;
        }
        self$.i += 1;
        let r = self$.factor();
        v = ((c === "*") ? (v * r) : (v / r));
        self$.skip();
      }
      return v;
    }
    factor() {
      const self$ = this;
      self$.skip();
      let c = self$.s.charAt(self$.i);
      if ((c === "(")) {
        let e = closeParen(self$.s, self$.i);
        let inner = Calc.make(self$.s.slice((self$.i + 1), e), self$.st, self$.cw);
        self$.i = (e + 1);
        return inner.expr();
      }
      let m = self$.s.slice(self$.i).match(RegExp("^([a-z-]+\\()"));
      if (!__rt.eq(m, null)) {
        let e = closeParen(self$.s, ((self$.i + m[1].length) - 1));
        let whole = self$.s.slice(self$.i, (e + 1));
        self$.i = (e + 1);
        let fname = m[1];
        if ((fname === "calc(")) {
          return calc(whole.slice(5, (-1)), self$.st, self$.cw);
        }
        return px(whole, self$.st, self$.cw);
      }
      let m2 = self$.s.slice(self$.i).match(RegExp("^([-+]?[0-9]*\\.?[0-9]+(e[-+]?[0-9]+)?)([a-z%]*)"));
      if (__rt.eq(m2, null)) {
        self$.i = self$.s.length;
        return (0 / 0);
      }
      self$.i += m2[0].length;
      let n = window.parseFloat(m2[1]);
      let unit = m2[3];
      if ((unit === "")) {
        return n;
      }
      return unitPx(n, unit, self$.st, self$.cw);
    }
  }
  Calc.make = (...a) => __rt.make(Calc, a);
  function calc(s, st, cw) {
    return Calc.make(s, st, cw).expr();
  }
  function fontSize(v0, ps) {
    let v = v0.trim().toLowerCase();
    let pfs = ps.fs;
    let k = ({"xx-small": 9, "x-small": 10, "small": 13, "medium": 16, "large": 18, "x-large": 24, "xx-large": 32, "xxx-large": 48});
    if (!__rt.eq(k[v], null)) {
      return k[v];
    }
    if ((v === "smaller")) {
      return (pfs / 1.2);
    }
    if ((v === "larger")) {
      return (pfs * 1.2);
    }
    if ((v === "inherit")) {
      return pfs;
    }
    let n = px(v, ps, pfs);
    return (window.isNaN(n) ? pfs : Math.max(0, n));
  }
  let NAMED_COLORS = setOf("black white red green blue yellow orange purple pink gray grey silver maroon navy teal olive lime aqua fuchsia brown gold beige tan crimson coral salmon tomato khaki ivory lavender indigo violet orchid plum turquoise cyan magenta chocolate sienna peru wheat linen snow azure honeydew mintcream aliceblue ghostwhite whitesmoke gainsboro lightgray lightgrey darkgray darkgrey dimgray dimgrey slategray lightslategray darkslategray steelblue royalblue dodgerblue deepskyblue skyblue lightblue powderblue cadetblue cornflowerblue midnightblue darkblue mediumblue darkcyan lightcyan darkgreen forestgreen seagreen mediumseagreen lightgreen palegreen springgreen lawngreen chartreuse greenyellow yellowgreen olivedrab darkolivegreen darkred firebrick indianred lightcoral darksalmon lightsalmon orangered darkorange lightyellow lemonchiffon papayawhip moccasin peachpuff bisque blanchedalmond cornsilk oldlace seashell mistyrose lavenderblush hotpink deeppink lightpink palevioletred mediumvioletred darkmagenta darkviolet darkorchid mediumorchid mediumpurple blueviolet rebeccapurple slateblue darkslateblue mediumslateblue thistle burlywood rosybrown sandybrown goldenrod darkgoldenrod palegoldenrod darkkhaki navajowhite antiquewhite floralwhite transparent currentcolor");
  function isColor(w) {
    let l = w.toLowerCase();
    if ((((((((((l.startsWith("#") || l.startsWith("rgb")) || l.startsWith("hsl")) || l.startsWith("hwb")) || l.startsWith("lab(")) || l.startsWith("lch(")) || l.startsWith("oklch(")) || l.startsWith("oklab(")) || l.startsWith("color(")) || l.startsWith("color-mix("))) {
      return true;
    }
    return __rt.eq(NAMED_COLORS[l], true);
  }
  function colorIn(v) {
    for (const w of __rt.iter(words(v))) {
      __rt.guard();
      if (isColor(w)) {
        return w;
      }
    }
    return "";
  }
  function useColor(c, st) {
    let l = c.toLowerCase().trim();
    if (((((((l === "") || (l === "transparent")) || (l === "none")) || (l === "initial")) || (l === "inherit")) || (l === "unset"))) {
      return "";
    }
    if ((l === "currentcolor")) {
      return st.color;
    }
    if (l.startsWith("color-mix(")) {
      let inside = l.slice(10, (-1));
      let parts = splitTop(inside, ",");
      if ((parts.length >= 2)) {
        let a = colorIn(__rt.at(parts, 1));
        if ((a !== "")) {
          return useColor(a, st);
        }
      }
      return "";
    }
    if (((l.startsWith("rgba(") || l.startsWith("hsla(")) || ((l.startsWith("rgb(") && l.includes("/"))))) {
      let la = l;
      let m = la.match(RegExp("[,/]\\s*(0|0?\\.0+|0%)\\s*\\)$"));
      if (!__rt.eq(m, null)) {
        return "";
      }
    }
    if ((l.startsWith("#") && (((l.length === 5) || (l.length === 9))))) {
      let la = l;
      if ((la.endsWith("0") && (((l.length === 5) || la.endsWith("00"))))) {
        return "";
      }
    }
    return c.trim();
  }
  let SAFE_FONT = RegExp("[^A-Za-z0-9 ,\"'_-]", "g");
  function fontFamily(v) {
    let va = v;
    let s = va.replace(SAFE_FONT, "").trim();
    if ((s === "")) {
      return "sans-serif";
    }
    let l = s.toLowerCase();
    if ((!(((((l.includes("serif") || l.includes("monospace")) || l.includes("cursive")) || l.includes("fantasy")) || l.includes("system-ui"))))) {
      s = (s + ", sans-serif");
    }
    return s;
  }
  function weightOf(v) {
    let l = v.toLowerCase().trim();
    if (((l === "bold") || (l === "bolder"))) {
      return "700";
    }
    if ((l === "normal")) {
      return "400";
    }
    if ((l === "lighter")) {
      return "300";
    }
    let n = window.parseInt(l, 10);
    if (window.isNaN(n)) {
      return "400";
    }
    return __rt.str(__rt.clamp(n, 100, 900));
  }
  function finishStyle(st) {
    let lh = ((st.lhPx >= 0) ? st.lhPx : (st.lhF * st.fs));
    st.lh = Math.max(lh, 1);
    st.font = (((((((st.fi ? "italic " : "")) + st.fw) + " ") + __rt.str((Math.round((st.fs * 100)) / 100))) + "px ") + st.ff);
  }
  let FOUR = ["top", "right", "bottom", "left"];
  function four(v) {
    let w = words(v);
    if ((w.length === 1)) {
      return [__rt.at(w, 0), __rt.at(w, 0), __rt.at(w, 0), __rt.at(w, 0)];
    }
    if ((w.length === 2)) {
      return [__rt.at(w, 0), __rt.at(w, 1), __rt.at(w, 0), __rt.at(w, 1)];
    }
    if ((w.length === 3)) {
      return [__rt.at(w, 0), __rt.at(w, 1), __rt.at(w, 2), __rt.at(w, 1)];
    }
    if ((w.length >= 4)) {
      return [__rt.at(w, 0), __rt.at(w, 1), __rt.at(w, 2), __rt.at(w, 3)];
    }
    return ["0", "0", "0", "0"];
  }
  let BORDER_STYLES = setOf("none hidden solid dashed dotted double groove ridge inset outset");
  function borderSide(st, k, v) {
    let wd = "medium";
    let sty = "none";
    let col = "";
    for (const w of __rt.iter(words(v))) {
      __rt.guard();
      let l = w.toLowerCase();
      if (__rt.eq(BORDER_STYLES[l], true)) {
        sty = l;
      } else if (isColor(w)) {
        col = w;
      } else {
        wd = w;
      }
    }
    st.bwRaw[k] = wd;
    st.bstyle[k] = sty;
    st.bc[k] = col;
  }
  function displayOf(v) {
    let l = v.toLowerCase().trim();
    if (l.includes("none")) {
      return "none";
    }
    if (l.includes("contents")) {
      return "contents";
    }
    if (l.includes("list-item")) {
      return "list-item";
    }
    if (((l === "inline-flex") || (l === "inline flex"))) {
      return "inline-flex";
    }
    if (((l === "inline-grid") || (l === "inline grid"))) {
      return "inline-grid";
    }
    if (l.includes("flex")) {
      return "flex";
    }
    if (l.includes("grid")) {
      return "grid";
    }
    if ((l === "inline-table")) {
      return "inline-table";
    }
    if ((l === "table")) {
      return "table";
    }
    if (l.startsWith("table-")) {
      return l;
    }
    if (((l === "inline-block") || (l === "inline flow-root"))) {
      return "inline-block";
    }
    if (((l === "inline") || l.startsWith("ruby"))) {
      return "inline";
    }
    if (((((l === "block") || (l === "flow-root")) || l.includes("block")) || (l === "run-in"))) {
      return "block";
    }
    return "inline";
  }
  function applyDecl(st, ps, p, v0) {
    if (p.startsWith("--")) {
      if (__rt.eq(st.vars, ps.vars)) {
        st.vars = Object.create(ps.vars);
      }
      st.vars[p] = v0;
      return;
    }
    let rv = v0;
    if (v0.includes("var(")) {
      rv = resolveVars(v0, st.vars, 0);
      if (__rt.eq(rv, null)) {
        return;
      }
    }
    let v = rv;
    let l = v.toLowerCase().trim();
    if ((l === "inherit")) {
      if ((p === "color")) {
        st.color = ps.color;
      } else if (((p === "background-color") || (p === "background"))) {
        st.bg = (ps.bg ?? "");
      } else if ((!__rt.eq(ps.r, null) && !__rt.eq(ps.r[p], null))) {
        st.r[p] = ps.r[p];
      }
      return;
    }
    if (((((l === "initial") || (l === "unset")) || (l === "revert")) || (l === "revert-layer"))) {
      if ((p === "display")) {
        st.display = "inline";
      }
      return;
    }
    (() => { const __m3 = p; if (__rt.eq(__m3, "color")) { st.color = ((l === "currentcolor") ? ps.color : v); return; } if (__rt.eq(__m3, "background-color")) { st.bg = v; return; } if (__rt.eq(__m3, "background")) { let layers = splitTop(v, ","); let c = colorIn(__rt.at(layers, (layers.length - 1))); st.bg = ((l.includes("gradient(") && (layers.length === 1)) ? "" : c); st.grad = gradientOf(v); st.bgImg = cssUrl(v); return; } if (__rt.eq(__m3, "background-image")) { st.bgImg = cssUrl(v); st.grad = gradientOf(v); return; } if (__rt.eq(__m3, "font-size")) { st.fs = fontSize(v, ps); return; } if (__rt.eq(__m3, "font-weight")) { st.fw = ((l === "bolder") ? (((__rt.int(ps.fw) >= 600) ? "900" : "700")) : weightOf(l)); return; } if (__rt.eq(__m3, "font-style")) { st.fi = (l.includes("italic") || l.includes("oblique")); return; } if (__rt.eq(__m3, "font-family")) { st.ff = fontFamily(v); return; } if (__rt.eq(__m3, "font")) return applyFont(st, ps, v); if (__rt.eq(__m3, "line-height")) return lineHeight(st, l); if (__rt.eq(__m3, "text-align")) { st.ta = ((l === "start") ? "left" : (((l === "end") ? "right" : ((((l === "-webkit-center") || (l === "-moz-center")) ? "center" : l))))); return; } if (__rt.eq(__m3, "white-space")) { st.ws = (l.includes("nowrap") ? "nowrap" : (((l === "pre") ? "pre" : (((l.includes("pre-wrap") || l.includes("break-spaces")) ? "pre-wrap" : (((l === "pre-line") ? "pre-line" : "normal"))))))); return; } if (__rt.eq(__m3, "white-space-collapse")) { if ((l === "preserve")) {   st.ws = "pre-wrap"; } return; } if (__rt.eq(__m3, "text-wrap") || __rt.eq(__m3, "text-wrap-mode")) { if ((l === "nowrap")) {   st.ws = "nowrap"; } return; } if (__rt.eq(__m3, "text-transform")) { st.tt = l; return; } if (__rt.eq(__m3, "overflow-wrap") || __rt.eq(__m3, "word-wrap")) { st.brk = ((l === "break-word") || (l === "anywhere")); return; } if (__rt.eq(__m3, "word-break")) { if (((l === "break-all") || (l === "break-word"))) {   st.brk = true; } return; } if (__rt.eq(__m3, "list-style-type")) { st.lst = l; return; } if (__rt.eq(__m3, "list-style")) { for (const w of __rt.iter(words(l))) {   __rt.guard();   if ((((((((((w === "none") || (w === "disc")) || (w === "circle")) || (w === "square")) || (w === "decimal")) || w.includes("roman")) || w.includes("alpha")) || w.includes("latin")) || w.includes("decimal"))) {     st.lst = w;   } } return; } if (__rt.eq(__m3, "text-decoration") || __rt.eq(__m3, "text-decoration-line")) { if (l.includes("none")) {   st.ul = false;   st.lt = false; } if (l.includes("underline")) {   st.ul = true; } if (l.includes("line-through")) {   st.lt = true; } return; } if (__rt.eq(__m3, "visibility")) { st.vis = ((l !== "hidden") && (l !== "collapse")); return; } if (__rt.eq(__m3, "display")) { st.display = displayOf(l); return; } if (__rt.eq(__m3, "position")) { st.pos = l; return; } if (__rt.eq(__m3, "float")) { st.float = l; return; } if (__rt.eq(__m3, "box-sizing")) { st.bs = l; return; } if (__rt.eq(__m3, "vertical-align")) { st.va = l; return; } if (__rt.eq(__m3, "flex-direction")) { st.fd = l; return; } if (__rt.eq(__m3, "flex-wrap")) { st.wrap = (l.includes("wrap") && (!l.includes("nowrap"))); return; } if (__rt.eq(__m3, "flex-flow")) { for (const w of __rt.iter(words(l))) {   __rt.guard();   if ((w.startsWith("row") || w.startsWith("column"))) {     st.fd = w;   }   if (((w === "wrap") || (w === "wrap-reverse"))) {     st.wrap = true;   }   if ((w === "nowrap")) {     st.wrap = false;   } } return; } if (__rt.eq(__m3, "justify-content")) { st.jc = l; return; } if (__rt.eq(__m3, "align-items")) { st.ai = l; return; } if (__rt.eq(__m3, "align-self")) { st.as = l; return; } if (__rt.eq(__m3, "place-items")) { st.ai = __rt.at(words(l), 0); return; } if (__rt.eq(__m3, "flex-grow")) { st.grow = __rt.float((window.parseFloat(l) || 0)); return; } if (__rt.eq(__m3, "flex-shrink")) { st.shrink = __rt.float((window.parseFloat(l) || 0)); return; } if (__rt.eq(__m3, "flex")) return applyFlex(st, l); if (__rt.eq(__m3, "margin") || __rt.eq(__m3, "padding")) { let f = four(v); for (let k = 0, __end4 = 4; k < __end4; k++) {   __rt.guard();   st.r[((p + "-") + __rt.at(FOUR, k))] = __rt.at(f, k); } return; } if (__rt.eq(__m3, "inset")) { let f = four(v); for (let k = 0, __end5 = 4; k < __end5; k++) {   __rt.guard();   st.r[__rt.at(FOUR, k)] = __rt.at(f, k); } return; } if (__rt.eq(__m3, "mask") || __rt.eq(__m3, "mask-image") || __rt.eq(__m3, "-webkit-mask") || __rt.eq(__m3, "-webkit-mask-image")) { st.mask = cssUrl(v); return; } if (__rt.eq(__m3, "margin-inline") || __rt.eq(__m3, "padding-inline")) { let w = words(v); let base = p.slice(0, p.indexOf("-")); st.r[(base + "-left")] = __rt.at(w, 0); st.r[(base + "-right")] = ((w.length > 1) ? __rt.at(w, 1) : __rt.at(w, 0)); return; } if (__rt.eq(__m3, "margin-block") || __rt.eq(__m3, "padding-block")) { let w = words(v); let base = p.slice(0, p.indexOf("-")); st.r[(base + "-top")] = __rt.at(w, 0); st.r[(base + "-bottom")] = ((w.length > 1) ? __rt.at(w, 1) : __rt.at(w, 0)); return; } if (__rt.eq(__m3, "margin-inline-start")) { st.r["margin-left"] = v; return; } if (__rt.eq(__m3, "margin-inline-end")) { st.r["margin-right"] = v; return; } if (__rt.eq(__m3, "margin-block-start")) { st.r["margin-top"] = v; return; } if (__rt.eq(__m3, "margin-block-end")) { st.r["margin-bottom"] = v; return; } if (__rt.eq(__m3, "padding-inline-start")) { st.r["padding-left"] = v; return; } if (__rt.eq(__m3, "padding-inline-end")) { st.r["padding-right"] = v; return; } if (__rt.eq(__m3, "padding-block-start")) { st.r["padding-top"] = v; return; } if (__rt.eq(__m3, "padding-block-end")) { st.r["padding-bottom"] = v; return; } if (__rt.eq(__m3, "inline-size")) { st.r["width"] = v; return; } if (__rt.eq(__m3, "block-size")) { st.r["height"] = v; return; } if (__rt.eq(__m3, "max-inline-size")) { st.r["max-width"] = v; return; } if (__rt.eq(__m3, "min-block-size")) { st.r["min-height"] = v; return; } if (__rt.eq(__m3, "border")) { for (let k = 0, __end6 = 4; k < __end6; k++) {   __rt.guard();   borderSide(st, k, v); } return; } if (__rt.eq(__m3, "border-top")) return borderSide(st, 0, v); if (__rt.eq(__m3, "border-right") || __rt.eq(__m3, "border-inline-end")) return borderSide(st, 1, v); if (__rt.eq(__m3, "border-bottom")) return borderSide(st, 2, v); if (__rt.eq(__m3, "border-left") || __rt.eq(__m3, "border-inline-start")) return borderSide(st, 3, v); if (__rt.eq(__m3, "border-inline")) { borderSide(st, 1, v); borderSide(st, 3, v); return; } if (__rt.eq(__m3, "border-block")) { borderSide(st, 0, v); borderSide(st, 2, v); return; } if (__rt.eq(__m3, "border-width")) { let f = four(v); for (let k = 0, __end7 = 4; k < __end7; k++) {   __rt.guard();   st.bwRaw[k] = __rt.at(f, k); } return; } if (__rt.eq(__m3, "border-style")) { let f = four(l); for (let k = 0, __end8 = 4; k < __end8; k++) {   __rt.guard();   st.bstyle[k] = __rt.at(f, k); } return; } if (__rt.eq(__m3, "border-color")) { let f = four(v); for (let k = 0, __end9 = 4; k < __end9; k++) {   __rt.guard();   st.bc[k] = __rt.at(f, k); } return; } if (__rt.eq(__m3, "border-radius")) { st.r["border-radius"] = (__rt.at(words(__rt.at(v.split("/"), 0)), 0) ?? "0"); return; } if (__rt.eq(__m3, "clip")) { st.clip = l.includes("rect("); return; } if (__rt.eq(__m3, "clip-path")) { st.clip = ((l.includes("inset(50%") || l.includes("inset(100%")) || l.includes("circle(0")); return; } if (__rt.eq(__m3, "gap") || __rt.eq(__m3, "grid-gap")) { let w = words(v); st.r["row-gap"] = __rt.at(w, 0); st.r["column-gap"] = ((w.length > 1) ? __rt.at(w, 1) : __rt.at(w, 0)); return; } if (__rt.eq(__m3, "grid-template") || __rt.eq(__m3, "grid")) { let slash = splitTop(v, "/"); if ((slash.length === 2)) {   let left = __rt.at(slash, 0);   let areas = left.match(RegExp("\"[^\"]*\"|'[^']*'", "g"));   if (!__rt.eq(areas, null)) {     st.r["grid-template-areas"] = areas.join(" ");   } else {     st.r["grid-template-rows"] = __rt.at(slash, 0).trim();   }   st.r["grid-template-columns"] = __rt.at(slash, 1).trim(); } else {   let only = v;   let areas = only.match(RegExp("\"[^\"]*\"|'[^']*'", "g"));   if (!__rt.eq(areas, null)) {     st.r["grid-template-areas"] = areas.join(" ");   } } return; } if (__rt.eq(__m3, "grid-row-gap")) { st.r["row-gap"] = v; return; } if (__rt.eq(__m3, "grid-column-gap")) { st.r["column-gap"] = v; return; } if (true) { if ((p.startsWith("border-") && p.endsWith("-width"))) {   let k = FOUR.indexOf(p.slice(7, (-6)));   if ((k >= 0)) {     st.bwRaw[k] = v;   } } else if ((p.startsWith("border-") && p.endsWith("-style"))) {   let k = FOUR.indexOf(p.slice(7, (-6)));   if ((k >= 0)) {     st.bstyle[k] = l;   } } else if ((p.startsWith("border-") && p.endsWith("-color"))) {   let k = FOUR.indexOf(p.slice(7, (-6)));   if ((k >= 0)) {     st.bc[k] = v;   } } else {   st.r[p] = v; } return; } })();
  }
  function cssUrl(v) {
    let va = v;
    let at = va.toLowerCase().indexOf("url(");
    if ((at < 0)) {
      return "";
    }
    let i = (at + 4);
    while (((i < v.length) && __rt.eq(va.charAt(i), " "))) {
      __rt.guard();
      i += 1;
    }
    let q = va.charAt(i);
    if (((q === "\"") || (q === "'"))) {
      let e = va.indexOf(q, (i + 1));
      if ((e < 0)) {
        return "";
      }
      return va.slice((i + 1), e);
    }
    let e = va.indexOf(")", i);
    if ((e < 0)) {
      return "";
    }
    return va.slice(i, e).trim();
  }
  function gradientOf(v) {
    let va = v;
    let at = va.toLowerCase().indexOf("linear-gradient(");
    let radial = false;
    if ((at < 0)) {
      at = va.toLowerCase().indexOf("radial-gradient(");
      radial = true;
    }
    if ((at < 0)) {
      return null;
    }
    let open = va.indexOf("(", at);
    let close = closeParen(va, open);
    let args = splitTop(va.slice((open + 1), close), ",");
    let angle = 180;
    let first = 0;
    let a0 = __rt.at(args, 0).trim().toLowerCase();
    if (radial) {
      if ((!isColor((__rt.at(words(a0), 0) ?? "")))) {
        first = 1;
      }
    } else if (a0.startsWith("to ")) {
      first = 1;
      let right = a0.includes("right");
      let left = a0.includes("left");
      let top = a0.includes("top");
      let bottom = a0.includes("bottom");
      if (right) {
        angle = 90;
      }
      if (left) {
        angle = 270;
      }
      if (top) {
        angle = 0;
      }
      if (bottom) {
        angle = 180;
      }
      if ((top && right)) {
        angle = 45;
      }
      if ((bottom && right)) {
        angle = 135;
      }
      if ((bottom && left)) {
        angle = 225;
      }
      if ((top && left)) {
        angle = 315;
      }
    } else if ((((a0.endsWith("deg") || a0.endsWith("turn")) || a0.endsWith("rad")) || a0.endsWith("grad"))) {
      first = 1;
      let n = __rt.float((window.parseFloat(a0) || 0));
      angle = (a0.endsWith("turn") ? (n * 360) : ((a0.endsWith("grad") ? (n * 0.9) : ((a0.endsWith("deg") ? n : ((n * 180) / 3.14159265))))));
    }
    let stops = [];
    for (let i = first, __end10 = args.length; i < __end10; i++) {
      __rt.guard();
      let col = "";
      let pos = (-1);
      for (const w of __rt.iter(words(__rt.at(args, i)))) {
        __rt.guard();
        if (((col === "") && isColor(w))) {
          col = w;
        } else if (w.endsWith("%")) {
          pos = (__rt.float(window.parseFloat(w)) / 100);
        }
      }
      if ((col !== "")) {
        stops.push([col, pos]);
      }
    }
    if ((stops.length === 0)) {
      return null;
    }
    if ((stops.length === 1)) {
      stops.push([__rt.at(stops, 0)[0], 1]);
    }
    return ({"angle": angle, "stops": stops, "radial": radial});
  }
  function lineHeight(st, l) {
    if ((l === "normal")) {
      st.lhF = 1.2;
      st.lhPx = (-1);
      return;
    }
    let la = l;
    if (!__rt.eq(la.match(RegExp("^[0-9.]+$")), null)) {
      st.lhF = __rt.float(l);
      st.lhPx = (-1);
      return;
    }
    if (l.endsWith("%")) {
      st.lhF = (__rt.float(window.parseFloat(l)) / 100);
      st.lhPx = (-1);
      return;
    }
    let n = px(l, st, st.fs);
    if ((!window.isNaN(n))) {
      st.lhPx = n;
    }
  }
  function applyFont(st, ps, v) {
    let l = v.toLowerCase().trim();
    if (((((((l === "caption") || (l === "icon")) || (l === "menu")) || (l === "message-box")) || (l === "small-caption")) || (l === "status-bar"))) {
      st.ff = "system-ui, sans-serif";
      return;
    }
    let va = v;
    let m = va.match(RegExp("^(.*?)\\s*([0-9.]+(?:px|em|rem|%|pt|vw|vh|ex|ch|pc|in|cm|mm|vmin|vmax)|xx-small|x-small|small|medium|large|x-large|xx-large|smaller|larger)(\\s*/\\s*([0-9.]+[a-z%]*|normal))?\\s+(.+)$", "i"));
    if (__rt.eq(m, null)) {
      return;
    }
    let pre = m[1];
    st.fi = false;
    st.fw = "400";
    for (const w of __rt.iter(words(pre.toLowerCase()))) {
      __rt.guard();
      if (((w === "italic") || (w === "oblique"))) {
        st.fi = true;
      }
      if (((((w === "bold") || (w === "bolder")) || (w === "lighter")) || (((w.length === 3) && w.endsWith("00"))))) {
        st.fw = weightOf(w);
      }
    }
    st.fs = fontSize(m[2], ps);
    if (!__rt.eq(m[4], null)) {
      lineHeight(st, String(m[4]).toLowerCase());
    } else {
      st.lhF = 1.2;
      st.lhPx = (-1);
    }
    st.ff = fontFamily(m[5]);
  }
  function applyFlex(st, l) {
    if ((l === "none")) {
      st.grow = 0;
      st.shrink = 0;
      st.r["flex-basis"] = "auto";
      return;
    }
    if ((l === "auto")) {
      st.grow = 1;
      st.shrink = 1;
      st.r["flex-basis"] = "auto";
      return;
    }
    let w = words(l);
    let nums = [];
    let basis = "";
    for (const x of __rt.iter(w)) {
      __rt.guard();
      let xa = x;
      if (!__rt.eq(xa.match(RegExp("^[0-9.]+$")), null)) {
        nums.push(__rt.float(x));
      } else {
        basis = x;
      }
    }
    st.grow = ((nums.length > 0) ? __rt.at(nums, 0) : 1);
    st.shrink = ((nums.length > 1) ? __rt.at(nums, 1) : 1);
    st.r["flex-basis"] = ((basis !== "") ? basis : (((nums.length > 0) ? "0%" : "auto")));
  }
  function computeStyle(n, ps) {
    let st = freshStyle(ps);
    let decls = (n.decls ?? []);
    for (const d of __rt.iter(decls)) {
      __rt.guard();
      let p = d[0];
      if (p.startsWith("--")) {
        applyDecl(st, ps, p, d[1]);
      }
    }
    for (const d of __rt.iter(decls)) {
      __rt.guard();
      let p = d[0];
      if ((!__rt.eq(d[2], true) && (!p.startsWith("--")))) {
        applyDecl(st, ps, p, d[1]);
      }
    }
    for (const d of __rt.iter(decls)) {
      __rt.guard();
      let p = d[0];
      if ((__rt.eq(d[2], true) && (!p.startsWith("--")))) {
        applyDecl(st, ps, p, d[1]);
      }
    }
    st.bw = [0, 0, 0, 0];
    for (let k = 0, __end11 = 4; k < __end11; k++) {
      __rt.guard();
      let sty = st.bstyle[k];
      if (((sty !== "none") && (sty !== "hidden"))) {
        let w = px((__rt.eq(st.bwRaw[k], "") ? "medium" : st.bwRaw[k]), st, 0);
        st.bw[k] = (window.isNaN(w) ? 0 : Math.max(0, w));
      }
      let c = st.bc[k];
      st.bc[k] = useColor(((c === "") ? st.color : c), st);
      if (__rt.eq(st.bc[k], "")) {
        st.bw[k] = st.bw[k];
      }
    }
    st.bg = useColor(st.bg, st);
    if (!__rt.eq(st.grad, null)) {
      let stops = [];
      for (const sp of __rt.iter(st.grad.stops)) {
        __rt.guard();
        stops.push([useColor(sp[0], st), sp[1]]);
      }
      st.grad = ({"angle": st.grad.angle, "stops": stops, "radial": st.grad.radial});
    }
    if ((n.tag === "html")) {
      ROOT_FS = st.fs;
    }
    finishStyle(st);
    return st;
  }
  function computeAll(n, ps) {
    if ((n.tag === "#text")) {
      n.st = ps;
      return;
    }
    n.st = ((n.tag === "#root") ? ps : computeStyle(n, ps));
    if (__rt.eq(n.st.display, "none")) {
      return;
    }
    for (const k of __rt.iter(n.kids)) {
      __rt.guard();
      computeAll(k, n.st);
    }
  }
  let L = null;
  let STAMP = 0;
  let MEASURE = null;
  let MFONT = "";
  let MCACHE = ({});
  let MCOUNT = 0;
  function measure(font, t) {
    let key = ((font + "|") + t);
    let got = MCACHE[key];
    if (!__rt.eq(got, null)) {
      return got;
    }
    if (__rt.eq(MEASURE, null)) {
      MEASURE = document.createElement("canvas").getContext("2d");
    }
    if ((MFONT !== font)) {
      MEASURE.font = font;
      MFONT = font;
    }
    let w = MEASURE.measureText(t).width;
    MCOUNT += 1;
    if ((MCOUNT > 80000)) {
      MCACHE = ({});
      MCOUNT = 0;
    }
    MCACHE[key] = w;
    return w;
  }
  function nan(n) {
    return (n !== n);
  }
  function orZero(n) {
    return ((n !== n) ? 0 : n);
  }
  let REPLACED = setOf("img svg input select textarea video iframe canvas embed object audio progress meter");
  let FORM_BOX = setOf("input select textarea progress meter audio");
  let BLOCKISH = setOf("block flex grid table list-item table-row table-cell table-row-group table-header-group table-footer-group table-caption");
  function gone(n) {
    if ((n.tag === "#text")) {
      return false;
    }
    let st = n.st;
    if ((__rt.eq(st, null) || __rt.eq(st.display, "none"))) {
      return true;
    }
    if (((n.tag === "input") && (n.attr("type").toLowerCase() === "hidden"))) {
      return true;
    }
    if ((__rt.eq(st.pos, "absolute") || __rt.eq(st.pos, "fixed"))) {
      if (st.clip) {
        return true;
      }
      let op = sv(st.r["opacity"]).trim();
      if ((((op === "0") || (op === "0%")) || (op === "0.0"))) {
        return true;
      }
      if (((sv(st.r["width"]).trim() === "100%") && (sv(st.r["height"]).trim() === "100%"))) {
        return true;
      }
      let w = px(st.r["width"], st, VW);
      let h = px(st.r["height"], st, VH);
      if (((((!nan(w)) && (w <= 1))) && (((!nan(h)) && (h <= 1))))) {
        return true;
      }
      let left = px(st.r["left"], st, VW);
      let top = px(st.r["top"], st, VH);
      if (((((!nan(left)) && (left < (-500)))) || (((!nan(top)) && (top < (-500)))))) {
        return true;
      }
      let ind = px(st.r["text-indent"], st, VW);
      if (((!nan(ind)) && (ind < (-500)))) {
        return true;
      }
    }
    return false;
  }
  function isAtom(n) {
    if ((n.tag === "#text")) {
      return false;
    }
    let d = n.st.display;
    if (__rt.eq(REPLACED[n.tag], true)) {
      return ((((d !== "block") && (d !== "flex")) && (d !== "grid")) && (d !== "table"));
    }
    if (((((d === "inline-block") || (d === "inline-flex")) || (d === "inline-grid")) || (d === "inline-table"))) {
      return true;
    }
    if ((__rt.eq(n.st.float, "left") || __rt.eq(n.st.float, "right"))) {
      return (d !== "table-cell");
    }
    return false;
  }
  function isInlineLevel(n) {
    if ((n.tag === "#text")) {
      return true;
    }
    if ((n.tag === "br")) {
      return true;
    }
    if (isAtom(n)) {
      return true;
    }
    if (__rt.eq(REPLACED[n.tag], true)) {
      return false;
    }
    if (__rt.eq(n.st.display, "inline")) {
      return (!hasBlock(n));
    }
    return false;
  }
  function hasBlock(n) {
    if ((n.cbStamp === STAMP)) {
      return (n.cb === 1);
    }
    let yes = false;
    for (const k of __rt.iter(n.kids)) {
      __rt.guard();
      if (((k.tag === "#text") || gone(k))) {
        continue;
      }
      if (isAtom(k)) {
        continue;
      }
      if ((__rt.eq(BLOCKISH[k.st.display], true) || ((__rt.eq(k.st.display, "inline") && hasBlock(k))))) {
        yes = true;
        break;
      }
      if ((__rt.eq(k.st.display, "contents") && hasBlock(k))) {
        yes = true;
        break;
      }
    }
    n.cb = (yes ? 1 : 2);
    n.cbStamp = STAMP;
    return yes;
  }
  function flowKids(n) {
    let out = [];
    for (const k of __rt.iter(n.kids)) {
      __rt.guard();
      if (gone(k)) {
        continue;
      }
      if (isAbs(k)) {
        holdAbs(k, (0 / 0), (0 / 0));
        continue;
      }
      if (((k.tag !== "#text") && __rt.eq(k.st.display, "contents"))) {
        for (const kk of __rt.iter(flowKids(k))) {
          __rt.guard();
          out.push(kk);
        }
        continue;
      }
      out.push(k);
    }
    return out;
  }
  function linkOf(n) {
    if (((n.tag === "a") && n.hasAttr("href"))) {
      let h = n.attr("href").trim();
      if (h.toLowerCase().startsWith("javascript:")) {
        return "";
      }
      return L.doc.resolve(h);
    }
    if ((n.tag === "area")) {
      return "";
    }
    return "";
  }
  function isAbs(n) {
    if (((n.tag === "#text") || __rt.eq(n.st, null))) {
      return false;
    }
    let p = n.st.pos;
    return ((p === "absolute") || (p === "fixed"));
  }
  function holdAbs(n, sx, sy) {
    let frames = L.frames;
    if ((frames.length === 0)) {
      return;
    }
    let f = (__rt.eq(n.st.pos, "fixed") ? __rt.at(frames, 0) : __rt.at(frames, (frames.length - 1)));
    f.pending.push(({"node": n, "sx": sx, "sy": sy}));
  }
  function placeAbs(a, cbx, cby, cbw, cbh, out) {
    let n = a.node;
    let st = n.st;
    let b = boxOf(st, cbw);
    let left = px(st.r["left"], st, cbw);
    let right = px(st.r["right"], st, cbw);
    let top = px(st.r["top"], st, cbh);
    let bottom = px(st.r["bottom"], st, cbh);
    if (((__rt.eq(st.pos, "fixed") && nan(top)) && (!nan(bottom)))) {
      return;
    }
    let sw = px(st.r["width"], st, cbw);
    let bw = 0;
    if ((!nan(sw))) {
      bw = (__rt.eq(st.bs, "border-box") ? sw : (sw + hExtra(b)));
    } else if (((!nan(left)) && (!nan(right)))) {
      bw = ((((cbw - left) - right) - b.ml) - b.mr);
    } else {
      bw = ((Math.min(maxW(n, cbw), Math.max(cbw, 1)) - b.ml) - b.mr);
    }
    let mx = px(st.r["max-width"], st, cbw);
    if ((!nan(mx))) {
      bw = Math.min(bw, (__rt.eq(st.bs, "border-box") ? mx : (mx + hExtra(b))));
    }
    let mn = px(st.r["min-width"], st, cbw);
    if ((!nan(mn))) {
      bw = Math.max(bw, (__rt.eq(st.bs, "border-box") ? mn : (mn + hExtra(b))));
    }
    bw = Math.max(0, bw);
    let tmp = [];
    let h = 0;
    if (__rt.eq(REPLACED[n.tag], true)) {
      L.forceRW = (-1);
      let r = replaced(n, cbw, tmp);
      bw = ((__rt.at(r, 0) - b.ml) - b.mr);
      h = __rt.at(r, 1);
    } else {
      h = layoutBlock(n, 0, 0, cbw, tmp, bw);
    }
    let ow = ((bw + b.ml) + b.mr);
    let x = a.sx;
    let y = a.sy;
    if ((!nan(left))) {
      x = (cbx + left);
    } else if ((!nan(right))) {
      x = (((cbx + cbw) - right) - ow);
    }
    if ((!nan(top))) {
      y = (cby + top);
    } else if ((!nan(bottom))) {
      y = (((cby + cbh) - bottom) - h);
    }
    if (nan(x)) {
      x = cbx;
    }
    if (nan(y)) {
      y = cby;
    }
    let tf = sv(st.r["transform"]).toLowerCase();
    if ((tf.includes("translate(-50%") || tf.includes("translatex(-50%"))) {
      x -= (ow / 2);
    }
    if (((tf.includes("translatey(-50%") || tf.includes("translate(-50%, -50%")) || tf.includes("translate(-50%,-50%"))) {
      y -= (h / 2);
    }
    shift(tmp, x, y);
    append(out, tmp);
  }
  function boxOf(st, cw) {
    let r = st.r;
    let b = ({});
    b.mlAuto = __rt.eq(String((r["margin-left"] ?? "")).trim(), "auto");
    b.mrAuto = __rt.eq(String((r["margin-right"] ?? "")).trim(), "auto");
    b.mt = orZero(px(r["margin-top"], st, cw));
    b.mr = orZero(px(r["margin-right"], st, cw));
    b.mb = orZero(px(r["margin-bottom"], st, cw));
    b.ml = orZero(px(r["margin-left"], st, cw));
    b.pt = Math.max(0, orZero(px(r["padding-top"], st, cw)));
    b.pr = Math.max(0, orZero(px(r["padding-right"], st, cw)));
    b.pb = Math.max(0, orZero(px(r["padding-bottom"], st, cw)));
    b.pl = Math.max(0, orZero(px(r["padding-left"], st, cw)));
    b.bt = st.bw[0];
    b.br = st.bw[1];
    b.bb = st.bw[2];
    b.bl = st.bw[3];
    return b;
  }
  function hExtra(b) {
    return (((b.pl + b.pr) + b.bl) + b.br);
  }
  function vExtra(b) {
    return (((b.pt + b.pb) + b.bt) + b.bb);
  }
  function shift(ops, dx, dy) {
    for (const op of __rt.iter(ops)) {
      __rt.guard();
      op.x += dx;
      op.y += dy;
      if (!__rt.eq(op.top, null)) {
        op.top += dy;
      }
    }
  }
  function append(out, ops) {
    for (const op of __rt.iter(ops)) {
      __rt.guard();
      out.push(op);
    }
  }
  function maxW(n, cw) {
    if ((n.tag === "#text")) {
      return textMax(n);
    }
    if (gone(n)) {
      return 0;
    }
    if (((n.stamp === STAMP) && (n.mw >= 0))) {
      return n.mw;
    }
    let st = n.st;
    let b = boxOf(st, cw);
    let ext = ((hExtra(b) + b.ml) + b.mr);
    let w = 0;
    let sw = px(st.r["width"], st, cw);
    let pct = sv((st.r["width"] ?? "")).includes("%");
    if (__rt.eq(REPLACED[n.tag], true)) {
      let sz = replacedSize(n, cw);
      w = (__rt.at(sz, 0) + ext);
    } else if (((!nan(sw)) && (!pct))) {
      w = (((__rt.eq(st.bs, "border-box") ? (sw - hExtra(b)) : sw)) + ext);
    } else {
      let d = st.display;
      let inner = 0;
      if (((((d === "flex") || (d === "inline-flex"))) && (!st.fd.startsWith("column")))) {
        let gap = orZero(px(st.r["column-gap"], st, cw));
        let items = flowKids(n).filter((k) => { return (!isAbs(k)); });
        for (const k of __rt.iter(items)) {
          __rt.guard();
          inner += maxW(k, cw);
        }
        inner += (gap * Math.max(0, (items.length - 1)));
      } else if (((d === "table") || (d === "inline-table"))) {
        inner = tableMax(n, cw);
      } else if (((d === "grid") || (d === "inline-grid"))) {
        inner = gridWidth(n, cw, true);
      } else {
        inner = flowMax(n, cw);
      }
      w = (inner + ext);
    }
    let mx = px(st.r["max-width"], st, cw);
    if (((!nan(mx)) && (!sv(st.r["max-width"]).includes("%")))) {
      w = Math.min(w, (((mx + ((__rt.eq(st.bs, "border-box") ? 0 : hExtra(b)))) + b.ml) + b.mr));
    }
    let mn = px(st.r["min-width"], st, cw);
    if (((!nan(mn)) && (!sv(st.r["min-width"]).includes("%")))) {
      w = Math.max(w, ((mn + b.ml) + b.mr));
    }
    n.mw = Math.max(0, w);
    n.stamp = STAMP;
    return n.mw;
  }
  function flowMax(n, cw) {
    let best = 0;
    let line = 0;
    for (const k of __rt.iter(flowKids(n))) {
      __rt.guard();
      if (isAbs(k)) {
        continue;
      }
      if ((k.tag === "br")) {
        best = Math.max(best, line);
        line = 0;
      } else if (isInlineLevel(k)) {
        line += maxW(k, cw);
      } else {
        best = Math.max(best, line);
        line = 0;
        best = Math.max(best, maxW(k, cw));
      }
    }
    return Math.max(best, line);
  }
  function textMax(n) {
    let st = n.st;
    let ta = n.text;
    if (((__rt.eq(st.ws, "pre") || __rt.eq(st.ws, "pre-wrap")) || __rt.eq(st.ws, "pre-line"))) {
      let best = 0;
      for (const line of __rt.iter(ta.split("\n"))) {
        __rt.guard();
        best = Math.max(best, measure(st.font, transform(line, st.tt)));
      }
      return best;
    }
    let t = ta.replace(RegExp("[ \\n\\t\\r\\f]+", "g"), " ");
    if ((t === " ")) {
      return measure(st.font, " ");
    }
    return measure(st.font, transform(t, st.tt));
  }
  function minW(n, cw) {
    if ((n.tag === "#text")) {
      let st = n.st;
      if ((__rt.eq(st.ws, "nowrap") || __rt.eq(st.ws, "pre"))) {
        return textMax(n);
      }
      let best = 0;
      let ta = n.text;
      for (const w of __rt.iter(ta.split(RegExp("[ \\n\\t\\r\\f]+")))) {
        __rt.guard();
        if (!__rt.eq(w, "")) {
          best = Math.max(best, measure(st.font, transform(w, st.tt)));
        }
      }
      return best;
    }
    if (gone(n)) {
      return 0;
    }
    if (((n.mnStamp === STAMP) && (n.mn >= 0))) {
      return n.mn;
    }
    let st = n.st;
    let b = boxOf(st, cw);
    let ext = ((hExtra(b) + b.ml) + b.mr);
    let w = 0;
    let sw = px(st.r["width"], st, cw);
    if (__rt.eq(REPLACED[n.tag], true)) {
      w = (__rt.at(replacedSize(n, cw), 0) + ext);
      if ((n.tag === "img")) {
        w = Math.min(w, 120);
      }
    } else if (((!nan(sw)) && (!sv(st.r["width"]).includes("%")))) {
      w = (((__rt.eq(st.bs, "border-box") ? (sw - hExtra(b)) : sw)) + ext);
    } else if (__rt.eq(st.ws, "nowrap")) {
      w = maxW(n, cw);
    } else if ((__rt.eq(st.display, "grid") || __rt.eq(st.display, "inline-grid"))) {
      w = (gridWidth(n, cw, false) + ext);
    } else {
      let inner = 0;
      for (const k of __rt.iter(flowKids(n))) {
        __rt.guard();
        if ((!isAbs(k))) {
          inner = Math.max(inner, minW(k, cw));
        }
      }
      w = (inner + ext);
    }
    n.mn = Math.max(0, w);
    n.mnStamp = STAMP;
    return n.mn;
  }
  function transform(t, tt) {
    if ((tt === "uppercase")) {
      return t.toUpperCase();
    }
    if ((tt === "lowercase")) {
      return t.toLowerCase();
    }
    if ((tt === "capitalize")) {
      let ta = t;
      return ta.replace(RegExp("(^|\\s)(\\S)", "g"), (m, a, c) => { return (a + String(c).toUpperCase()); });
    }
    return t;
  }
  function layoutBlock(n, x, y, cw, out, forceW) {
    let st = n.st;
    if (__rt.eq(REPLACED[n.tag], true)) {
      let b0 = boxOf(st, cw);
      L.forceRW = ((forceW >= 0) ? Math.max(0, (forceW - hExtra(b0))) : (-1));
      let tmp = [];
      let r = replaced(n, cw, tmp);
      L.forceRW = (-1);
      let dx = 0;
      if ((((forceW < 0) && b0.mlAuto) && b0.mrAuto)) {
        dx = Math.max(0, (((cw - __rt.at(r, 0))) / 2));
      }
      shift(tmp, (x + dx), y);
      append(out, tmp);
      if (!__rt.eq(L.link, "")) {
        out.push(({"k": "h", "kind": "link", "x": (x + dx), "y": y, "w": __rt.at(r, 0), "h": __rt.at(r, 1), "href": L.link}));
      }
      L.lastBg = null;
      L.lastBd = null;
      L.lastMb = b0.mb;
      return __rt.at(r, 1);
    }
    let b = boxOf(st, cw);
    let hx = hExtra(b);
    let w = 0;
    let ml = b.ml;
    if ((forceW >= 0)) {
      w = Math.max(0, (forceW - hx));
    } else {
      let sw = px(st.r["width"], st, cw);
      let d = st.display;
      if ((!nan(sw))) {
        w = (__rt.eq(st.bs, "border-box") ? (sw - hx) : sw);
      } else {
        w = (((cw - b.ml) - b.mr) - hx);
        if ((d === "table")) {
          w = Math.min(w, tableMax(n, cw));
        }
      }
      let mx = px(st.r["max-width"], st, cw);
      if ((!nan(mx))) {
        w = Math.min(w, (__rt.eq(st.bs, "border-box") ? (mx - hx) : mx));
      }
      let mn = px(st.r["min-width"], st, cw);
      if ((!nan(mn))) {
        w = Math.max(w, (__rt.eq(st.bs, "border-box") ? (mn - hx) : mn));
      }
      w = Math.max(0, w);
      let used = (w + hx);
      if ((b.mlAuto && b.mrAuto)) {
        ml = Math.max(0, (((cw - used)) / 2));
      } else if (b.mlAuto) {
        ml = Math.max(0, ((cw - used) - b.mr));
      }
      if ((((!b.mlAuto) && (!b.mrAuto)) && !__rt.eq(st.pos, "absolute"))) {
        let ta = ((!__rt.eq(n.parent, null) && !__rt.eq(n.parent.st, null)) ? n.parent.st.ta : "left");
        if ((((((n.tag === "table") || (n.tag === "img"))) && (used < cw)) && (((ta === "center") || (ta === "-webkit-center"))))) {
          ml = (((cw - used)) / 2);
        }
      }
    }
    let bx = (x + ml);
    let by = (y + b.mt);
    let bg = null;
    let bd = null;
    if ((!__rt.eq(st.mask, "") && st.vis)) {
      let mu = L.doc.resolve(st.mask);
      let mc = (!__rt.eq(st.bg, "") ? st.bg : st.color);
      if (!__rt.eq(mu, "")) {
        bg = ({"k": "r", "x": bx, "y": by, "w": 0, "h": 0, "c": "", "mask": mu, "mc": mc, "rad": 0, "nid": n.id});
        out.push(bg);
        L.img(mu);
      }
    } else if ((((!__rt.eq(st.bg, "") || !__rt.eq(st.grad, null))) && st.vis)) {
      bg = ({"k": "r", "x": bx, "y": by, "w": 0, "h": 0, "c": st.bg, "g": st.grad, "rad": orZero(px(st.r["border-radius"], st, (w + hx))), "nid": n.id});
      out.push(bg);
      if ((__rt.eq(n, L.doc.body) || __rt.eq(n, L.doc.html))) {
        L.pageBg = bg;
      }
    }
    if ((((!__rt.eq(st.bgImg, "") && st.vis) && (n.tag !== "html")) && (n.tag !== "body"))) {
      let u = L.doc.resolve(st.bgImg);
      if (!__rt.eq(u, "")) {
        bg = (bg ?? ({"k": "r", "x": bx, "y": by, "w": 0, "h": 0, "c": "", "rad": 0}));
        bg.img = u;
        if ((!out.includes(bg))) {
          out.push(bg);
        }
        bg.size = sv((st.r["background-size"] ?? "")).toLowerCase();
        bg.posn = sv((st.r["background-position"] ?? "")).toLowerCase();
        bg.rep = sv((st.r["background-repeat"] ?? "")).toLowerCase();
      }
    }
    if (((((((b.bt + b.br) + b.bb) + b.bl)) > 0) && st.vis)) {
      bd = ({"k": "b", "x": bx, "y": by, "w": 0, "h": 0, "bw": st.bw, "bc": st.bc, "bs": st.bstyle, "rad": orZero(px(st.r["border-radius"], st, (w + hx))), "nid": n.id});
      out.push(bd);
    }
    let id = n.attr("id");
    if (((id !== "") && __rt.eq(L.anchors[id], null))) {
      L.anchors[id] = by;
    }
    if ((((n.tag === "a") && (n.attr("name") !== "")) && __rt.eq(L.anchors[n.attr("name")], null))) {
      L.anchors[n.attr("name")] = by;
    }
    let oldLink = L.link;
    let ln = linkOf(n);
    if ((ln !== "")) {
      L.link = ln;
    }
    let oldFloats = L.floats;
    if ((forceW >= 0)) {
      L.floats = [];
    }
    let positioned = ((((__rt.eq(st.pos, "relative") || __rt.eq(st.pos, "absolute")) || __rt.eq(st.pos, "fixed")) || __rt.eq(st.pos, "sticky")) || __rt.eq(n, L.doc.html));
    let frame = null;
    if (positioned) {
      frame = ({"pending": []});
      L.frames.push(frame);
    }
    let cx = ((bx + b.bl) + b.pl);
    let cy = ((by + b.bt) + b.pt);
    let d = st.display;
    let ch = 0;
    if ((n.tag === "fieldset")) {
      ch = layoutFlow(n, cx, cy, w, out);
    } else if (((d === "flex") || (d === "inline-flex"))) {
      ch = layoutFlex(n, cx, cy, w, out);
    } else if (((d === "grid") || (d === "inline-grid"))) {
      ch = layoutGrid(n, cx, cy, w, out);
    } else if (((d === "table") || (d === "inline-table"))) {
      ch = layoutTable(n, cx, cy, w, out);
    } else {
      ch = layoutFlow(n, cx, cy, w, out);
    }
    if ((((d === "list-item") && !__rt.eq(st.lst, "none")) && st.vis)) {
      marker(n, cx, cy, out);
    }
    let sh = px(st.r["height"], st, VH);
    if (((!nan(sh)) && (!sv(st.r["height"]).includes("%")))) {
      let inner = (__rt.eq(st.bs, "border-box") ? (sh - vExtra(b)) : sh);
      ch = Math.max(ch, inner);
    }
    let mh = px(st.r["min-height"], st, VH);
    if (((!nan(mh)) && (!sv(st.r["min-height"]).includes("%")))) {
      let inner = (__rt.eq(st.bs, "border-box") ? (mh - vExtra(b)) : mh);
      ch = Math.max(ch, inner);
    }
    let bh = (ch + vExtra(b));
    if (!__rt.eq(frame, null)) {
      L.frames.pop();
      let i = 0;
      while ((i < frame.pending.length)) {
        __rt.guard();
        placeAbs(frame.pending[i], (bx + b.bl), (by + b.bt), ((w + b.pl) + b.pr), (__rt.eq(n, L.doc.html) ? Math.max(ch, VH) : ((ch + b.pt) + b.pb)), out);
        i += 1;
      }
    }
    if (!__rt.eq(bg, null)) {
      bg.w = (w + hx);
      bg.h = bh;
    }
    if (!__rt.eq(bd, null)) {
      bd.w = (w + hx);
      bd.h = bh;
    }
    if ((ln !== "")) {
      out.push(({"k": "h", "kind": "link", "x": bx, "y": by, "w": (w + hx), "h": bh, "href": ln}));
    }
    if ((L.boxes && (n.attr("data-svz-id") !== ""))) {
      out.push(({"k": "h", "kind": "box", "x": bx, "y": by, "w": (w + hx), "h": bh, "nid": n.id}));
    }
    L.link = oldLink;
    L.floats = oldFloats;
    L.lastBg = bg;
    L.lastBd = bd;
    L.lastMb = b.mb;
    return ((b.mt + bh) + b.mb);
  }
  function marker(n, cx, cy, out) {
    let st = n.st;
    let t = "•";
    let lst = st.lst;
    if ((lst === "circle")) {
      t = "◦";
    }
    if ((lst === "square")) {
      t = "▪";
    }
    if ((lst === "disclosure-closed")) {
      t = "▸";
    }
    if ((lst === "disclosure-open")) {
      t = "▾";
    }
    if ((((((lst === "decimal") || (lst === "decimal-leading-zero")) || lst.includes("alpha")) || lst.includes("roman")) || lst.includes("latin"))) {
      let i = 1;
      let p = n.parent;
      if (!__rt.eq(p, null)) {
        let start = window.parseInt(p.attr("start"), 10);
        if ((!window.isNaN(start))) {
          i = start;
        }
        for (const k of __rt.iter(p.kids)) {
          __rt.guard();
          if (__rt.eq(k, n)) {
            break;
          }
          if ((__rt.eq(k.tag, "li") && (!gone(k)))) {
            i += 1;
          }
        }
      }
      let v = window.parseInt(n.attr("value"), 10);
      if ((!window.isNaN(v))) {
        i = v;
      }
      let label = __rt.str(i);
      if ((lst.includes("alpha") || lst.includes("latin"))) {
        label = String.fromCharCode(((((lst.includes("upper") ? 64 : 96)) + (__rt.mod(((i - 1)), 26))) + 1));
      }
      if (lst.includes("roman")) {
        label = roman(i);
        if (lst.includes("lower")) {
          label = label.toLowerCase();
        }
      }
      t = (label + ".");
    }
    let w = measure(st.font, t);
    let base = ((cy + (((st.lh - st.fs)) / 2)) + (st.fs * 0.8));
    out.push(({"k": "t", "x": ((cx - w) - (st.fs * 0.4)), "y": base, "top": cy, "h": st.lh, "s": t, "f": st.font, "c": st.color, "w": w, "fs": st.fs}));
  }
  function roman(n0) {
    let n = n0;
    let vals = [1000, 900, 500, 400, 100, 90, 50, 40, 10, 9, 5, 4, 1];
    let syms = ["M", "CM", "D", "CD", "C", "XC", "L", "XL", "X", "IX", "V", "IV", "I"];
    let out = "";
    for (let i = 0, __end12 = vals.length; i < __end12; i++) {
      __rt.guard();
      while ((n >= __rt.at(vals, i))) {
        __rt.guard();
        out = (out + __rt.at(syms, i));
        n -= __rt.at(vals, i);
      }
    }
    return out;
  }
  function layoutFlow(n, x, y, w, out) {
    let cur = y;
    let prevMb = 0;
    let run = [];
    let floatsBefore = L.floats.length;
    for (const k of __rt.iter(flowKids(n))) {
      __rt.guard();
      if (isAbs(k)) {
        holdAbs(k, x, cur);
        continue;
      }
      if (isInlineLevel(k)) {
        run.push(k);
        continue;
      }
      if ((run.length > 0)) {
        let h = layoutInline(run, n, x, cur, w, out);
        if ((h > 0)) {
          prevMb = 0;
        }
        cur += h;
        run = [];
      }
      let clr = sv(k.st.r["clear"]).toLowerCase();
      if ((((clr === "left") || (clr === "right")) || (clr === "both"))) {
        let fb = floatBottom(clr);
        if ((fb > cur)) {
          cur = fb;
          prevMb = 0;
        }
      }
      let mt = orZero(px(k.st.r["margin-top"], k.st, w));
      if (((prevMb > 0) && (mt > 0))) {
        cur -= Math.min(prevMb, mt);
      }
      let d = k.st.display;
      let ov = sv(k.st.r["overflow"]).toLowerCase();
      let bfc = (((((d === "flex") || (d === "grid")) || (d === "table")) || (((ov !== "") && (ov !== "visible")))) || (sv(k.st.r["display"]) === "flow-root"));
      if ((bfc && (L.floats.length > 0))) {
        let band = bandAt(x, w, cur, 1);
        if ((((__rt.at(band, 1) - __rt.at(band, 0)) < (w - 0.5)) && ((__rt.at(band, 1) - __rt.at(band, 0)) >= 120))) {
          cur += layoutBlock(k, __rt.at(band, 0), cur, (__rt.at(band, 1) - __rt.at(band, 0)), out, (-1));
          prevMb = L.lastMb;
          continue;
        }
      }
      cur += layoutBlock(k, x, cur, w, out, (-1));
      prevMb = L.lastMb;
    }
    if ((run.length > 0)) {
      cur += layoutInline(run, n, x, cur, w, out);
    }
    for (let i = floatsBefore, __end13 = L.floats.length; i < __end13; i++) {
      __rt.guard();
      let f = L.floats[i];
      cur = Math.max(cur, (f.y + f.h));
    }
    return (cur - y);
  }
  function bandAt(x, w, y, h) {
    let left = x;
    let right = (x + w);
    for (const f of __rt.iter(L.floats)) {
      __rt.guard();
      if (((((f.y < (y + h)) && ((f.y + f.h) > y)) && (f.x < (x + w))) && ((f.x + f.w) > x))) {
        if (__rt.eq(f.side, "left")) {
          left = Math.max(left, (f.x + f.w));
        } else {
          right = Math.min(right, f.x);
        }
      }
    }
    return [left, Math.max(left, right)];
  }
  function floatBottom(side) {
    let b = 0;
    for (const f of __rt.iter(L.floats)) {
      __rt.guard();
      if (((side === "both") || __rt.eq(f.side, side))) {
        b = Math.max(b, (f.y + f.h));
      }
    }
    return b;
  }
  function placeFloat(p, x, w, y, out) {
    let fy = y;
    let tries = 0;
    let band = bandAt(x, w, fy, Math.max(1, p.h));
    while ((((__rt.at(band, 1) - __rt.at(band, 0)) < (p.w - 0.5)) && (tries < 40))) {
      __rt.guard();
      let next = 1000000000;
      for (const f of __rt.iter(L.floats)) {
        __rt.guard();
        if ((((f.y + f.h) > fy) && (f.y < (fy + Math.max(1, p.h))))) {
          next = Math.min(next, (f.y + f.h));
        }
      }
      if ((next >= 1000000000)) {
        break;
      }
      fy = next;
      band = bandAt(x, w, fy, Math.max(1, p.h));
      tries += 1;
    }
    let fx = (__rt.eq(p.float, "left") ? __rt.at(band, 0) : (__rt.at(band, 1) - p.w));
    shift(p.ops, fx, fy);
    append(out, p.ops);
    if (!__rt.eq(p.link, "")) {
      out.push(({"k": "h", "kind": "link", "x": fx, "y": fy, "w": p.w, "h": p.h, "href": p.link}));
    }
    L.floats.push(({"x": fx, "y": fy, "w": p.w, "h": p.h, "side": p.float}));
  }
  function layoutInline(nodes, block, x, y, w, out) {
    let pieces = [];
    let ctx = ({"anchor": "", "lastSpace": true, "ib": null, "raise": 0});
    let frames = L.frames;
    let before = ((frames.length > 0) ? __rt.at(frames, (frames.length - 1)).pending.length : 0);
    for (const n of __rt.iter(nodes)) {
      __rt.guard();
      if (isAbs(n)) {
        holdAbs(n, x, y);
        continue;
      }
      collect(n, pieces, L.link, ctx, w);
    }
    if ((frames.length > 0)) {
      let pend = __rt.at(frames, (frames.length - 1)).pending;
      for (let i = before, __end14 = pend.length; i < __end14; i++) {
        __rt.guard();
        if (nan(__rt.at(pend, i).sx)) {
          __rt.at(pend, i).sx = x;
          __rt.at(pend, i).sy = y;
        }
      }
    }
    if ((!pieces.some((p) => { return !__rt.eq(p.k, "s"); }))) {
      return 0;
    }
    let bst = block.st;
    let cur = y;
    let line = [];
    let lw = 0;
    let waiting = [];
    let band = bandAt(x, w, cur, bst.lh);
    let room = (__rt.at(band, 1) - __rt.at(band, 0));
    let hasText = false;
    let finish = (br) => { if (((line.length > 0) || br)) {   cur += placeLine(line, bst, __rt.at(band, 0), cur, room, out);   if ((line.length > 0)) {     hasText = true;   } } line = []; lw = 0; for (const f of __rt.iter(waiting)) {   __rt.guard();   placeFloat(f, x, w, cur, out); } waiting = []; band = bandAt(x, w, cur, bst.lh); room = (__rt.at(band, 1) - __rt.at(band, 0)); };
    for (const p0 of __rt.iter(pieces)) {
      __rt.guard();
      let p = p0;
      if (__rt.eq(p.k, "br")) {
        finish(true);
        continue;
      }
      if (!__rt.eq(p.float, null)) {
        if ((line.length === 0)) {
          placeFloat(p, x, w, cur, out);
          band = bandAt(x, w, cur, bst.lh);
          room = (__rt.at(band, 1) - __rt.at(band, 0));
        } else {
          waiting.push(p);
        }
        continue;
      }
      if (__rt.eq(p.k, "s")) {
        if (((line.length === 0) || __rt.eq(__rt.at(line, (line.length - 1)).k, "s"))) {
          continue;
        }
        line.push(p);
        lw += p.w;
        continue;
      }
      if (__rt.eq(p.k, "sp")) {
        line.push(p);
        lw += p.w;
        continue;
      }
      let guard = 0;
      while (((((line.length === 0) && (room < Math.min(p.w, 40))) && (room < w)) && (guard < 40))) {
        __rt.guard();
        let next = 1000000000;
        for (const f of __rt.iter(L.floats)) {
          __rt.guard();
          if ((((f.y + f.h) > cur) && (f.y < (cur + bst.lh)))) {
            next = Math.min(next, (f.y + f.h));
          }
        }
        if ((next >= 1000000000)) {
          break;
        }
        cur = next;
        band = bandAt(x, w, cur, bst.lh);
        room = (__rt.at(band, 1) - __rt.at(band, 0));
        guard += 1;
      }
      let last = ((line.length > 0) ? __rt.at(line, (line.length - 1)) : null);
      let canBreak = ((!__rt.eq(last, null) && (((__rt.eq(last.k, "s") || __rt.eq(last.k, "a")) || __rt.eq(p.k, "a")))) && (!((__rt.eq(last.k, "s") && __rt.eq(last.nb, true)))));
      if ((((lw + p.w) > (room + 0.01)) && canBreak)) {
        finish(false);
      }
      if ((((__rt.eq(p.k, "w") && (p.w > room)) && (room > 20)) && ((__rt.eq(p.st.brk, true) || (p.w > (VW * 0.9)))))) {
        if (((line.length > 0) && ((room - lw) <= 30))) {
          finish(false);
        }
        let chunks = splitWord(p, (room - lw), room);
        for (let i = 0, __end15 = chunks.length; i < __end15; i++) {
          __rt.guard();
          let c = __rt.at(chunks, i);
          if ((i > 0)) {
            finish(false);
          }
          line.push(c);
          lw += c.w;
        }
        continue;
      }
      line.push(p);
      lw += p.w;
    }
    if (((line.length > 0) || (waiting.length > 0))) {
      finish(false);
    }
    return (cur - y);
  }
  function splitWord(p, first, full) {
    let out = [];
    let s = p.s;
    let start = 0;
    let n = s.length;
    let room = first;
    while ((start < n)) {
      __rt.guard();
      let end = (start + 1);
      while (((end < n) && (measure(p.st.font, s.slice(start, (end + 1))) <= room))) {
        __rt.guard();
        end += 1;
      }
      let part = s.slice(start, end);
      let c = Object.assign(({}), p);
      c.s = part;
      c.w = measure(p.st.font, part);
      if ((start > 0)) {
        c.anchor = null;
      }
      out.push(c);
      start = end;
      room = full;
    }
    return out;
  }
  function collect(n, pieces, link, ctx, cw) {
    if ((n.tag === "#text")) {
      textPieces(n, pieces, link, ctx);
      return;
    }
    if ((n.tag === "br")) {
      pieces.push(({"k": "br"}));
      ctx.lastSpace = true;
      return;
    }
    let st = n.st;
    let id = n.attr("id");
    if ((id !== "")) {
      ctx.anchor = id;
    }
    if (((n.tag === "a") && (n.attr("name") !== ""))) {
      ctx.anchor = n.attr("name");
    }
    if (isAtom(n)) {
      let p = atom(n, cw, link);
      if (((((__rt.eq(st.float, "left") || __rt.eq(st.float, "right"))) && !__rt.eq(st.pos, "absolute")) && !__rt.eq(st.pos, "fixed"))) {
        p.float = st.float;
      }
      if (!__rt.eq(ctx.anchor, "")) {
        p.anchor = ctx.anchor;
        ctx.anchor = "";
      }
      pieces.push(p);
      ctx.lastSpace = false;
      return;
    }
    let ln = linkOf(n);
    let myLink = ((ln !== "") ? ln : link);
    let b = boxOf(st, cw);
    let oldIb = ctx.ib;
    let oldRaise = ctx.raise;
    let pfs = ((!__rt.eq(n.parent, null) && !__rt.eq(n.parent.st, null)) ? n.parent.st.fs : st.fs);
    if (__rt.eq(st.va, "super")) {
      ctx.raise = (ctx.raise + (pfs * 0.4));
    }
    if (__rt.eq(st.va, "sub")) {
      ctx.raise = (ctx.raise - (pfs * 0.2));
    }
    if ((!__rt.eq(st.bg, "") || (((((b.bt + b.bb) + b.bl) + b.br)) > 0))) {
      ctx.ib = ({"bg": st.bg, "st": st, "b": b});
    }
    let left = ((b.ml + b.bl) + b.pl);
    if ((left > 0)) {
      pieces.push(({"k": "sp", "w": left, "st": st, "link": myLink, "ib": ctx.ib}));
    }
    for (const k of __rt.iter(n.kids)) {
      __rt.guard();
      if (gone(k)) {
        continue;
      }
      if (isAbs(k)) {
        holdAbs(k, (0 / 0), (0 / 0));
        continue;
      }
      if (((k.tag !== "#text") && __rt.eq(k.st.display, "contents"))) {
        for (const kk of __rt.iter(flowKids(k))) {
          __rt.guard();
          collect(kk, pieces, myLink, ctx, cw);
        }
        continue;
      }
      if ((((k.tag !== "#text") && (!isInlineLevel(k))) && (!isAtom(k)))) {
        pieces.push(({"k": "br"}));
        let p = atom(k, cw, myLink);
        p.full = true;
        pieces.push(p);
        pieces.push(({"k": "br"}));
        continue;
      }
      collect(k, pieces, myLink, ctx, cw);
    }
    let right = ((b.mr + b.br) + b.pr);
    if ((right > 0)) {
      pieces.push(({"k": "sp", "w": right, "st": st, "link": myLink, "ib": ctx.ib}));
    }
    ctx.ib = oldIb;
    ctx.raise = oldRaise;
  }
  let WS_RE = RegExp("[ \\n\\t\\r\\f]+", "g");
  function textPieces(n, pieces, link, ctx) {
    let st = n.st;
    ctx.nid = (!__rt.eq(n.parent, null) ? n.parent.id : 0);
    if ((!st.vis)) {
    }
    let ws = st.ws;
    let ta = n.text;
    if ((((ws === "pre") || (ws === "pre-wrap")) || (ws === "pre-line"))) {
      let lines = ta.replace(RegExp("\\r\\n?", "g"), "\n").split("\n");
      for (let i = 0, __end16 = lines.length; i < __end16; i++) {
        __rt.guard();
        if ((i > 0)) {
          pieces.push(({"k": "br"}));
        }
        let line = lines[i];
        if ((ws === "pre")) {
          let t = line.replace(RegExp("\\t", "g"), "    ");
          if ((t !== "")) {
            pieces.push(wordPiece(t, st, link, ctx));
          }
        } else {
          let t = ((ws === "pre-line") ? line.replace(WS_RE, " ") : line.replace(RegExp("\\t", "g"), "    "));
          addWords(t, st, link, ctx, pieces, false);
        }
      }
      ctx.lastSpace = false;
      return;
    }
    let t = ta.replace(WS_RE, " ");
    addWords(t, st, link, ctx, pieces, (ws === "nowrap"));
  }
  function addWords(t, st, link, ctx, pieces, nowrap) {
    let parts = t.split(" ");
    for (let i = 0, __end17 = parts.length; i < __end17; i++) {
      __rt.guard();
      if ((i > 0)) {
        if ((!ctx.lastSpace)) {
          pieces.push(({"k": "s", "w": measure(st.font, " "), "st": st, "link": link, "ib": ctx.ib, "nb": nowrap, "raise": ctx.raise, "nid": (ctx.nid ?? 0)}));
          ctx.lastSpace = true;
        }
      }
      let wd = __rt.at(parts, i);
      if ((wd !== "")) {
        pieces.push(wordPiece(transform(wd, st.tt), st, link, ctx));
        ctx.lastSpace = false;
      }
    }
  }
  function wordPiece(t, st, link, ctx) {
    let p = ({"k": "w", "s": t, "w": measure(st.font, t), "st": st, "link": link, "ib": ctx.ib, "raise": ctx.raise, "nid": (ctx.nid ?? 0)});
    if (!__rt.eq(ctx.anchor, "")) {
      p.anchor = ctx.anchor;
      ctx.anchor = "";
    }
    return p;
  }
  function placeLine(items0, bst, x, y, w, out) {
    let items = items0;
    while (((items.length > 0) && __rt.eq(__rt.at(items, (items.length - 1)).k, "s"))) {
      __rt.guard();
      items = items.slice(0, (-1));
    }
    let asc = ((((bst.lh - bst.fs)) / 2) + (bst.fs * 0.8));
    let desc = (bst.lh - asc);
    let lw = 0;
    for (const p of __rt.iter(items)) {
      __rt.guard();
      lw += p.w;
      if ((__rt.eq(p.k, "w") || __rt.eq(p.k, "s"))) {
        let s = p.st;
        let a = ((((s.lh - s.fs)) / 2) + (s.fs * 0.8));
        asc = Math.max(asc, a);
        desc = Math.max(desc, (s.lh - a));
      } else if (__rt.eq(p.k, "a")) {
        if (__rt.eq(p.va, "middle")) {
          asc = Math.max(asc, ((p.h / 2) + (bst.fs * 0.3)));
          desc = Math.max(desc, ((p.h / 2) - (bst.fs * 0.3)));
        } else if ((__rt.eq(p.va, "top") || __rt.eq(p.va, "text-top"))) {
          desc = Math.max(desc, (p.h - asc));
        } else {
          asc = Math.max(asc, p.h);
        }
      }
    }
    if (((items.length === 0) && (bst.lh <= 0))) {
      return 0;
    }
    let lh = (asc + desc);
    let base = (y + asc);
    let sx = x;
    let ta = bst.ta;
    if ((ta === "center")) {
      sx = (x + Math.max(0, (((w - lw)) / 2)));
    }
    if ((ta === "right")) {
      sx = (x + Math.max(0, (w - lw)));
    }
    let cx = sx;
    let i = 0;
    while ((i < items.length)) {
      __rt.guard();
      let p = __rt.at(items, i);
      if ((!__rt.eq(p.anchor, null) && __rt.eq(L.anchors[p.anchor], null))) {
        L.anchors[p.anchor] = y;
      }
      if (__rt.eq(p.k, "a")) {
        let ay = (base - p.h);
        if (__rt.eq(p.va, "middle")) {
          ay = ((base - (p.h / 2)) - (bst.fs * 0.3));
        }
        if ((__rt.eq(p.va, "top") || __rt.eq(p.va, "text-top"))) {
          ay = y;
        }
        if (__rt.eq(p.full, true)) {
          ay = y;
        }
        shift(p.ops, cx, ay);
        append(out, p.ops);
        if (!__rt.eq(p.link, "")) {
          out.push(({"k": "h", "kind": "link", "x": cx, "y": ay, "w": p.w, "h": p.h, "href": p.link}));
        }
        cx += p.w;
        i += 1;
        continue;
      }
      if (__rt.eq(p.k, "sp")) {
        if ((!__rt.eq(p.ib, null) && !__rt.eq(p.ib.bg, ""))) {
          out.push(({"k": "r", "x": cx, "y": ((base - (p.ib.st.fs * 0.8)) - p.ib.b.pt), "w": p.w, "h": ((p.ib.st.fs + p.ib.b.pt) + p.ib.b.pb), "c": p.ib.bg, "rad": orZero(px(p.ib.st.r["border-radius"], p.ib.st, 0))}));
        }
        if (!__rt.eq(p.link, "")) {
          out.push(({"k": "h", "kind": "link", "x": cx, "y": y, "w": p.w, "h": lh, "href": p.link}));
        }
        cx += p.w;
        i += 1;
        continue;
      }
      let st = p.st;
      let parts = [(__rt.eq(p.k, "s") ? " " : p.s)];
      let rw = p.w;
      let j = (i + 1);
      while ((j < items.length)) {
        __rt.guard();
        let q = __rt.at(items, j);
        if ((((((((!__rt.eq(q.k, "w") && !__rt.eq(q.k, "s"))) || !__rt.eq(q.st, st)) || !__rt.eq(q.link, p.link)) || !__rt.eq(q.ib, p.ib)) || !__rt.eq(q.raise, p.raise)) || !__rt.eq(q.nid, p.nid))) {
          break;
        }
        if ((!__rt.eq(q.anchor, null) && __rt.eq(L.anchors[q.anchor], null))) {
          L.anchors[q.anchor] = y;
        }
        parts.push((__rt.eq(q.k, "s") ? " " : q.s));
        rw += q.w;
        j += 1;
      }
      let text = parts.join("");
      if ((!__rt.eq(p.ib, null) && !__rt.eq(p.ib.bg, ""))) {
        let ib = p.ib;
        out.push(({"k": "r", "x": cx, "y": ((base - (ib.st.fs * 0.8)) - ib.b.pt), "w": rw, "h": ((ib.st.fs + ib.b.pt) + ib.b.pb), "c": ib.bg, "rad": orZero(px(ib.st.r["border-radius"], ib.st, 0))}));
      }
      if ((st.vis && (text.trim() !== ""))) {
        out.push(({"k": "t", "x": cx, "y": (base - ((p.raise ?? 0))), "top": y, "h": lh, "s": text, "f": st.font, "c": st.color, "w": rw, "fs": st.fs, "ul": st.ul, "lt": st.lt, "nid": p.nid}));
      }
      if (!__rt.eq(p.link, "")) {
        out.push(({"k": "h", "kind": "link", "x": cx, "y": y, "w": rw, "h": lh, "href": p.link}));
      }
      cx += rw;
      i = j;
    }
    return lh;
  }
  function atom(n, cw, link) {
    let st = n.st;
    let ops = [];
    let oldLink = L.link;
    let oldFloats = L.floats;
    L.floats = [];
    L.link = link;
    let w = 0;
    let h = 0;
    if (__rt.eq(REPLACED[n.tag], true)) {
      let r = replaced(n, cw, ops);
      w = __rt.at(r, 0);
      h = __rt.at(r, 1);
    } else {
      let b = boxOf(st, cw);
      let sw = px(st.r["width"], st, cw);
      let bw = 0;
      if ((!nan(sw))) {
        bw = (__rt.eq(st.bs, "border-box") ? sw : (sw + hExtra(b)));
      } else {
        bw = ((Math.min(maxW(n, cw), cw) - b.ml) - b.mr);
        let mn = px(st.r["min-width"], st, cw);
        if ((!nan(mn))) {
          bw = Math.max(bw, (__rt.eq(st.bs, "border-box") ? mn : (mn + hExtra(b))));
        }
      }
      let mx = px(st.r["max-width"], st, cw);
      if ((!nan(mx))) {
        bw = Math.min(bw, (__rt.eq(st.bs, "border-box") ? mx : (mx + hExtra(b))));
      }
      bw = Math.max(0, Math.min(bw, ((cw - b.ml) - b.mr)));
      h = layoutBlock(n, 0, 0, cw, ops, bw);
      w = ((b.ml + bw) + b.mr);
    }
    L.link = oldLink;
    L.floats = oldFloats;
    let va = st.va;
    if (((n.tag === "img") || (n.tag === "svg"))) {
      if (((((va === "baseline") && !__rt.eq(n.parent, null)) && !__rt.eq(n.parent.st, null)) && (h <= (n.parent.st.lh * 1.2)))) {
        va = "middle";
      }
    }
    return ({"k": "a", "w": w, "h": h, "ops": ops, "link": link, "va": va, "st": st});
  }
  function imgUrl(n) {
    let src = n.attr("src");
    for (const k of __rt.iter(["data-src", "data-lazy-src", "data-original", "data-srcset", "data-lazy"])) {
      __rt.guard();
      let v = n.attr(k);
      if (((v !== "") && (((src === "") || src.startsWith("data:"))))) {
        src = __rt.at(__rt.at(v.split(" "), 0).split(","), 0);
      }
    }
    if ((src === "")) {
      let ss = n.attr("srcset");
      if ((ss !== "")) {
        src = __rt.at(ss.trim().split(" "), 0);
      }
    }
    if ((((src === "") && !__rt.eq(n.parent, null)) && __rt.eq(n.parent.tag, "picture"))) {
      for (const k of __rt.iter(n.parent.kids)) {
        __rt.guard();
        if ((__rt.eq(k.tag, "source") && !__rt.eq(k.attr("srcset"), ""))) {
          src = k.attr("srcset").trim().split(" ")[0];
          break;
        }
      }
    }
    return ((src === "") ? "" : L.doc.resolve(src));
  }
  function svgUrl(n) {
    let color = n.st.color;
    if (((n.svgUrl !== "") && (n.svgColor === color))) {
      return n.svgUrl;
    }
    let enc = window.encodeURIComponent(svgMarkup(n, color));
    n.svgUrl = ("data:image/svg+xml;charset=utf-8," + enc);
    n.svgColor = color;
    return n.svgUrl;
  }
  function replacedSize(n, cw) {
    let st = n.st;
    let sw = px(st.r["width"], st, cw);
    let sh = px(st.r["height"], st, VH);
    if (sv((st.r["height"] ?? "")).includes("%")) {
      sh = (0 / 0);
    }
    let b = boxOf(st, cw);
    if (__rt.eq(st.bs, "border-box")) {
      if ((!nan(sw))) {
        sw = (sw - hExtra(b));
      }
      if ((!nan(sh))) {
        sh = (sh - vExtra(b));
      }
    }
    let t = n.tag;
    let fs = st.fs;
    let nat = null;
    if ((t === "img")) {
      let u = imgUrl(n);
      nat = ((u === "") ? [0, 0] : L.img(u));
      if (__rt.eq(nat, null)) {
        L.need = true;
      }
    } else if ((t === "svg")) {
      let vb = n.attr("viewBox").trim().split(RegExp("[\\s,]+"));
      if (__rt.eq(vb.length, 4)) {
        nat = [__rt.float(vb[2]), __rt.float(vb[3])];
      }
      if ((((((nan(sw) && nan(sh)) && !__rt.eq(nat, null)) && (nat[0] > 0)) && (nat[0] <= 48)) && (nat[1] <= 48))) {
        sw = fs;
      }
    } else if ((t === "video")) {
      nat = [300, 150];
      let poster = n.attr("poster");
      if ((poster !== "")) {
        let pn = L.img(L.doc.resolve(poster));
        if ((!__rt.eq(pn, null) && (pn[0] > 0))) {
          nat = pn;
        }
      }
    } else if (((((t === "iframe") || (t === "canvas")) || (t === "embed")) || (t === "object"))) {
      nat = [300, 150];
    } else if ((t === "audio")) {
      nat = [300, 40];
    } else if (((t === "progress") || (t === "meter"))) {
      nat = [160, fs];
    } else if ((t === "textarea")) {
      let cols = window.parseInt(n.attr("cols"), 10);
      let rows = window.parseInt(n.attr("rows"), 10);
      nat = [(((((window.isNaN(cols) ? 20 : cols)) * fs) * 0.6) + 8), (((((window.isNaN(rows) ? 2 : rows)) * fs) * 1.25) + 8)];
    } else if ((t === "select")) {
      let best = 40;
      for (const o of __rt.iter(options(n))) {
        __rt.guard();
        best = Math.max(best, measure(st.font, o.t));
      }
      nat = [((best + (fs * 1.8)) + 8), ((fs * 1.3) + 6)];
    } else if ((t === "input")) {
      let ty = n.attr("type").toLowerCase();
      if (((ty === "checkbox") || (ty === "radio"))) {
        nat = [13, 13];
      } else if (((((ty === "submit") || (ty === "button")) || (ty === "reset")) || (ty === "image"))) {
        let label = inputValue(n);
        nat = [measure(st.font, label), (fs * 1.25)];
      } else if ((ty === "range")) {
        nat = [129, 16];
      } else if ((ty === "color")) {
        nat = [44, 23];
      } else if ((ty === "file")) {
        nat = [measure(st.font, "Choose file  No file chosen"), (fs * 1.3)];
      } else {
        let size = window.parseInt(n.attr("size"), 10);
        nat = [(((window.isNaN(size) ? (fs * 11.5) : ((size * fs) * 0.6))) + 8), ((fs * 1.3) + 6)];
      }
    }
    if ((L.forceRW >= 0)) {
      sw = L.forceRW;
      if (((((t === "input") || (t === "select")) || (t === "textarea")) || (t === "button"))) {
        sh = (nan(sh) ? ((!__rt.eq(nat, null) ? nat[1] : (fs * 1.3))) : sh);
      }
    }
    let w = 0;
    let h = 0;
    let nw = (!__rt.eq(nat, null) ? nat[0] : 0);
    let nh = (!__rt.eq(nat, null) ? nat[1] : 0);
    if (((!nan(sw)) && (!nan(sh)))) {
      w = sw;
      h = sh;
    } else if ((!nan(sw))) {
      w = sw;
      h = (__rt.eq(FORM_BOX[t], true) ? nh : (((nw > 0) ? ((sw * nh) / nw) : (((t === "svg") ? sw : 0)))));
    } else if ((!nan(sh))) {
      h = sh;
      w = (__rt.eq(FORM_BOX[t], true) ? nw : (((nh > 0) ? ((sh * nw) / nh) : (((t === "svg") ? sh : 0)))));
    } else if ((!__rt.eq(nat, null) && (((nw > 0) || (nh > 0))))) {
      w = nw;
      h = nh;
    } else if ((t === "svg")) {
      w = fs;
      h = fs;
    }
    let ar = sv((st.r["aspect-ratio"] ?? ""));
    if (((((ar !== "") && (ar !== "auto")) && (w > 0)) && nan(sh))) {
      let parts = ar.split("/");
      let a = __rt.float(window.parseFloat(parts[0]));
      let bb = ((parts.length > 1) ? __rt.float(window.parseFloat(parts[1])) : 1);
      if (((a > 0) && (bb > 0))) {
        h = ((w * bb) / a);
      }
    }
    let minH = px(st.r["min-height"], st, VH);
    if (((!nan(minH)) && (!sv(st.r["min-height"]).includes("%")))) {
      h = Math.max(h, (__rt.eq(st.bs, "border-box") ? (minH - vExtra(b)) : minH));
    }
    let maxH = px(st.r["max-height"], st, VH);
    if (((!nan(maxH)) && (!sv(st.r["max-height"]).includes("%")))) {
      h = Math.min(h, (__rt.eq(st.bs, "border-box") ? (maxH - vExtra(b)) : maxH));
    }
    let room = (((cw - b.ml) - b.mr) - hExtra(b));
    let mx = px(st.r["max-width"], st, cw);
    if ((!nan(mx))) {
      room = Math.min(room, mx);
    }
    if (((w > room) && (room > 0))) {
      if (((h > 0) && (w > 0))) {
        h = ((h * room) / w);
      }
      w = room;
    }
    return [Math.max(0, w), Math.max(0, h)];
  }
  function inputValue(n) {
    let v = L.doc.values[__rt.str(n.id)];
    if (!__rt.eq(v, null)) {
      return v;
    }
    let ty = n.attr("type").toLowerCase();
    if (n.hasAttr("value")) {
      return n.attr("value");
    }
    if (((ty === "submit") || (ty === "image"))) {
      return "Submit";
    }
    if ((ty === "reset")) {
      return "Reset";
    }
    return "";
  }
  function options(n) {
    let out = [];
    for (const o of __rt.iter(descendants(n))) {
      __rt.guard();
      if ((o.tag === "option")) {
        let t = o.textContent().trim();
        out.push(({"v": (o.hasAttr("value") ? o.attr("value") : t), "t": t, "sel": o.hasAttr("selected"), "id": o.id}));
      }
    }
    return out;
  }
  function descendants(n) {
    let out = [];
    for (const k of __rt.iter(n.kids)) {
      __rt.guard();
      out.push(k);
      for (const d of __rt.iter(descendants(k))) {
        __rt.guard();
        out.push(d);
      }
    }
    return out;
  }
  function formOf(n) {
    let fid = n.attr("form");
    if ((fid !== "")) {
      for (const d of __rt.iter(descendants(L.doc.root))) {
        __rt.guard();
        if (((d.tag === "form") && (d.attr("id") === fid))) {
          return d.id;
        }
      }
    }
    let p = n.parent;
    while (!__rt.eq(p, null)) {
      __rt.guard();
      if (__rt.eq(p.tag, "form")) {
        return p.id;
      }
      p = p.parent;
    }
    return 0;
  }
  function replaced(n, cw, ops) {
    let st = n.st;
    let b = boxOf(st, cw);
    let sz = replacedSize(n, cw);
    let w = __rt.at(sz, 0);
    let h = __rt.at(sz, 1);
    let bx = b.ml;
    let by = b.mt;
    let bw = (w + hExtra(b));
    let bh = (h + vExtra(b));
    let cx = ((bx + b.bl) + b.pl);
    let cy = ((by + b.bt) + b.pt);
    let t = n.tag;
    if (!__rt.eq(st.bg, "")) {
      ops.push(({"k": "r", "x": bx, "y": by, "w": bw, "h": bh, "c": st.bg, "rad": orZero(px(st.r["border-radius"], st, bw))}));
    }
    if ((((((b.bt + b.br) + b.bb) + b.bl)) > 0)) {
      ops.push(({"k": "b", "x": bx, "y": by, "w": bw, "h": bh, "bw": st.bw, "bc": st.bc, "bs": st.bstyle, "rad": orZero(px(st.r["border-radius"], st, bw))}));
    }
    if ((!st.vis)) {
      return [((bw + b.ml) + b.mr), ((bh + b.mt) + b.mb)];
    }
    if ((t === "img")) {
      let u = imgUrl(n);
      if (((w > 0) && (h > 0))) {
        ops.push(({"k": "i", "x": cx, "y": cy, "w": w, "h": h, "u": u, "alt": n.attr("alt"), "fit": sv((st.r["object-fit"] ?? "")), "rad": orZero(px(st.r["border-radius"], st, w)), "nid": n.id}));
      }
    } else if ((t === "svg")) {
      if (((w > 0) && (h > 0))) {
        ops.push(({"k": "i", "x": cx, "y": cy, "w": w, "h": h, "u": svgUrl(n), "alt": "", "nid": n.id}));
      }
    } else if (((((t === "video") || (t === "iframe")) || (t === "embed")) || (t === "object"))) {
      let src = L.doc.resolve(((n.attr("src") !== "") ? n.attr("src") : n.attr("data")));
      let poster = n.attr("poster");
      if (((t === "video") && (poster !== ""))) {
        ops.push(({"k": "i", "x": cx, "y": cy, "w": w, "h": h, "u": L.doc.resolve(poster), "alt": ""}));
      } else {
        ops.push(({"k": "r", "x": cx, "y": cy, "w": w, "h": h, "c": "#1f1f24", "rad": 0}));
      }
      let yt = youTube(src);
      let label = ((t === "video") ? "▶ Video" : (((yt !== "") ? "▶ Watch on YouTube" : "This part needs things Svizra can't show yet")));
      let lf = "600 14px system-ui, sans-serif";
      let lwid = measure(lf, label);
      ops.push(({"k": "t", "x": (cx + Math.max(8, (((w - lwid)) / 2))), "y": ((cy + (h / 2)) + 5), "top": cy, "h": h, "s": label, "f": lf, "c": "#f2f2f2", "w": lwid, "fs": 14}));
      if ((yt !== "")) {
        ops.push(({"k": "h", "kind": "link", "x": cx, "y": cy, "w": w, "h": h, "href": yt}));
      }
    } else if ((t === "audio")) {
      ops.push(({"k": "r", "x": cx, "y": cy, "w": w, "h": h, "c": "#f1f3f4", "rad": (h / 2)}));
      let lf = "13px system-ui, sans-serif";
      ops.push(({"k": "t", "x": (cx + 16), "y": ((cy + (h / 2)) + 5), "top": cy, "h": h, "s": "▶  Sound", "f": lf, "c": "#333", "w": 60, "fs": 13}));
    } else if (((t === "progress") || (t === "meter"))) {
      let v = __rt.float((window.parseFloat(n.attr("value")) || 0));
      let mx = __rt.float((window.parseFloat(n.attr("max")) || 1));
      ops.push(({"k": "r", "x": cx, "y": cy, "w": w, "h": h, "c": "#e6e6e6", "rad": (h / 2)}));
      ops.push(({"k": "r", "x": cx, "y": cy, "w": (w * __rt.clamp((v / mx), 0, 1)), "h": h, "c": "#3b82f6", "rad": (h / 2)}));
    } else if ((((t === "input") || (t === "select")) || (t === "textarea"))) {
      formBox(n, cx, cy, w, h, ops);
    }
    return [((bw + b.ml) + b.mr), ((bh + b.mt) + b.mb)];
  }
  function youTube(u) {
    let ua = u;
    let m = ua.match(RegExp(`youtube(-nocookie)?\\.com/embed/([A-Za-z0-9_-]${__rt.show(6)})`));
    if (!__rt.eq(m, null)) {
      return ("https://www.youtube.com/watch?v=" + m[2]);
    }
    return "";
  }
  function formBox(n, x, y, w, h, ops) {
    let st = n.st;
    let t = n.tag;
    let ty = n.attr("type").toLowerCase();
    let key = __rt.str(n.id);
    let form = formOf(n);
    if (((t === "input") && (((ty === "checkbox") || (ty === "radio"))))) {
      let onv = L.doc.checked[key];
      let checked = (!__rt.eq(onv, null) ? onv : n.hasAttr("checked"));
      let rad = ((ty === "radio") ? (w / 2) : 2);
      ops.push(({"k": "r", "x": x, "y": y, "w": w, "h": h, "c": (checked ? "#1a73e8" : "#ffffff"), "rad": rad}));
      ops.push(({"k": "b", "x": x, "y": y, "w": w, "h": h, "bw": [1, 1, 1, 1], "bc": [(checked ? "#1a73e8" : "#767676"), (checked ? "#1a73e8" : "#767676"), (checked ? "#1a73e8" : "#767676"), (checked ? "#1a73e8" : "#767676")], "bs": ["solid", "solid", "solid", "solid"], "rad": rad}));
      if (checked) {
        let mark = ((ty === "radio") ? "●" : "✓");
        let f = "bold 11px system-ui, sans-serif";
        ops.push(({"k": "t", "x": (x + 2), "y": ((y + h) - 2), "top": y, "h": h, "s": mark, "f": f, "c": "#ffffff", "w": 9, "fs": 11}));
      }
      ops.push(({"k": "h", "kind": "check", "x": x, "y": y, "w": w, "h": h, "id": n.id, "form": form}));
      return;
    }
    if (((t === "input") && (((((ty === "submit") || (ty === "button")) || (ty === "reset")) || (ty === "image"))))) {
      let label = inputValue(n);
      let lw = measure(st.font, label);
      ops.push(({"k": "t", "x": (x + Math.max(0, (((w - lw)) / 2))), "y": ((y + (h / 2)) + (st.fs * 0.35)), "top": y, "h": h, "s": label, "f": st.font, "c": st.color, "w": lw, "fs": st.fs}));
      ops.push(({"k": "h", "kind": "button", "x": x, "y": y, "w": w, "h": h, "id": n.id, "form": form, "submit": ((ty !== "button") && (ty !== "reset"))}));
      return;
    }
    let decls = (n.decls ?? []);
    let hasBorder = (((((st.bw[0] + st.bw[1]) + st.bw[2]) + st.bw[3]) > 0) || decls.some((d) => { return (sv(d[0]).startsWith("border") || sv(d[0]).endsWith("appearance")); }));
    let pad = (hasBorder ? 0 : 4);
    if ((!hasBorder)) {
      ops.push(({"k": "r", "x": x, "y": y, "w": w, "h": h, "c": (!__rt.eq(st.bg, "") ? st.bg : "#ffffff"), "rad": 3}));
      ops.push(({"k": "b", "x": x, "y": y, "w": w, "h": h, "bw": [1, 1, 1, 1], "bc": ["#767676", "#767676", "#767676", "#767676"], "bs": ["solid", "solid", "solid", "solid"], "rad": 3}));
    }
    let value = "";
    let gray = false;
    if ((t === "select")) {
      let opts = options(n);
      let v = L.doc.values[key];
      let pick = null;
      for (const o of __rt.iter(opts)) {
        __rt.guard();
        if ((((!__rt.eq(v, null) && __rt.eq(o.v, v))) || (((__rt.eq(v, null) && o.sel) && __rt.eq(pick, null))))) {
          pick = o;
        }
      }
      if ((__rt.eq(pick, null) && (opts.length > 0))) {
        pick = __rt.at(opts, 0);
      }
      value = (!__rt.eq(pick, null) ? pick.t : "");
      let arrow = "▾";
      ops.push(({"k": "t", "x": (((x + w) - st.fs) - pad), "y": ((y + (h / 2)) + (st.fs * 0.35)), "top": y, "h": h, "s": arrow, "f": st.font, "c": st.color, "w": st.fs, "fs": st.fs}));
    } else {
      let v = L.doc.values[key];
      value = (!__rt.eq(v, null) ? v : (((t === "textarea") ? n.textContent() : n.attr("value"))));
      if ((ty === "password")) {
        value = "•".repeat(value.length);
      }
      if ((value === "")) {
        value = n.attr("placeholder");
        gray = true;
      }
    }
    let room = ((w - (pad * 2)) - (((t === "select") ? (st.fs * 1.2) : 0)));
    let shown = __rt.at(value.split("\n"), 0);
    while (((shown.length > 1) && (measure(st.font, shown) > room))) {
      __rt.guard();
      shown = shown.slice(0, (-1));
    }
    if ((shown !== "")) {
      ops.push(({"k": "t", "x": (x + pad), "y": ((t === "textarea") ? ((y + pad) + st.fs) : ((y + (h / 2)) + (st.fs * 0.35))), "top": y, "h": h, "s": shown, "f": st.font, "c": (gray ? "#757575" : st.color), "w": measure(st.font, shown), "fs": st.fs}));
    }
    ops.push(({"k": "h", "kind": ((t === "select") ? "select" : "input"), "x": x, "y": y, "w": w, "h": h, "id": n.id, "form": form, "multi": (t === "textarea"), "type": ty, "font": st.font, "color": st.color}));
  }
  function flexItems(n, hold) {
    let out = [];
    for (const k of __rt.iter(flowKids(n))) {
      __rt.guard();
      if ((k.tag === "#text")) {
        if ((k.text.trim() === "")) {
          continue;
        }
        let anon = Node.make("#anon");
        anon.kids = [k];
        let st = freshStyle(n.st);
        st.display = "block";
        finishStyle(st);
        anon.st = st;
        anon.parent = n;
        out.push(anon);
        continue;
      }
      if (isAbs(k)) {
        if (hold) {
          holdAbs(k, (0 / 0), (0 / 0));
        }
        continue;
      }
      out.push(k);
    }
    let ordered = out.some((k) => { return !__rt.eq(k.st.r["order"], null); });
    if (ordered) {
      let keyed = out.map((k, i) => { return [k, __rt.int((window.parseInt((k.st.r["order"] ?? "0"), 10) || 0)), i]; });
      keyed.sort((a, b) => { return ((a[1] - b[1]) || (a[2] - b[2])); });
      out = keyed.map((x) => { return x[0]; });
    }
    return out;
  }
  function layoutFlex(n, x, y, w, out) {
    let st = n.st;
    let items = flexItems(n, true);
    let column = st.fd.startsWith("column");
    let gapC = orZero(px(st.r["column-gap"], st, w));
    let gapR = orZero(px(st.r["row-gap"], st, w));
    let ai = st.ai;
    if (column) {
      let cur = y;
      let first = true;
      for (const it of __rt.iter(items)) {
        __rt.guard();
        if ((!first)) {
          cur += gapR;
        }
        first = false;
        let al = (!__rt.eq(it.st.as, "auto") ? it.st.as : ai);
        let sw = px(it.st.r["width"], it.st, w);
        if ((((((((((al === "center") || (al === "flex-end")) || (al === "end")) || (al === "flex-start")) || (al === "start")) || (al === "baseline"))) && nan(sw)) && (!isAtomLike(it)))) {
          let b = boxOf(it.st, w);
          let bw = ((Math.min(maxW(it, w), w) - b.ml) - b.mr);
          let tmp = [];
          let h = layoutBlock(it, 0, 0, w, tmp, Math.max(0, bw));
          let used = ((bw + b.ml) + b.mr);
          let dx = 0;
          if ((al === "center")) {
            dx = (((w - used)) / 2);
          }
          if (((al === "flex-end") || (al === "end"))) {
            dx = (w - used);
          }
          shift(tmp, (x + dx), cur);
          append(out, tmp);
          cur += h;
        } else {
          cur += layoutBlock(it, x, cur, w, out, (-1));
        }
      }
      return (cur - y);
    }
    let basis = [];
    let outer = [];
    let mins = [];
    let boxes = [];
    for (const it of __rt.iter(items)) {
      __rt.guard();
      let ist = it.st;
      let b = boxOf(ist, w);
      boxes.push(b);
      let raw = String((ist.r["flex-basis"] ?? "auto"));
      let bp = px(((__rt.eq(raw, "auto") || __rt.eq(raw, "content")) ? ist.r["width"] : raw), ist, w);
      let bb = 0;
      if ((!nan(bp))) {
        bb = (__rt.eq(ist.bs, "border-box") ? Math.max(bp, hExtra(b)) : (bp + hExtra(b)));
      } else {
        bb = ((Math.min(maxW(it, w), w) - b.ml) - b.mr);
      }
      let mx = px(ist.r["max-width"], ist, w);
      if ((!nan(mx))) {
        bb = Math.min(bb, (__rt.eq(ist.bs, "border-box") ? mx : (mx + hExtra(b))));
      }
      let mn = px(ist.r["min-width"], ist, w);
      let minB = (nan(mn) ? Math.min(((minW(it, w) - b.ml) - b.mr), bb) : ((__rt.eq(ist.bs, "border-box") ? mn : (mn + hExtra(b)))));
      if ((!nan(mn))) {
        bb = Math.max(bb, minB);
      }
      if (((__rt.eq(ist.r["flex-basis"], "0%") || __rt.eq(ist.r["flex-basis"], "0")) || __rt.eq(ist.r["flex-basis"], "0px"))) {
        minB = Math.min(minB, Math.max(0, ((minW(it, w) - b.ml) - b.mr)));
      }
      basis.push(Math.max(0, bb));
      mins.push(Math.max(0, minB));
      outer.push(((Math.max(0, bb) + b.ml) + b.mr));
    }
    let lines = [];
    let cur = [];
    let used = 0;
    for (let i = 0, __end18 = items.length; i < __end18; i++) {
      __rt.guard();
      let need = (__rt.at(outer, i) + (((cur.length > 0) ? gapC : 0)));
      if (((st.wrap && (cur.length > 0)) && ((used + need) > (w + 0.5)))) {
        lines.push(cur);
        cur = [];
        used = 0;
        need = __rt.at(outer, i);
      }
      cur.push(i);
      used += need;
    }
    if ((cur.length > 0)) {
      lines.push(cur);
    }
    let explicitH = px(st.r["height"], st, VH);
    let minH = px(st.r["min-height"], st, VH);
    let boxH = 0;
    if (((!nan(explicitH)) && (!sv(st.r["height"]).includes("%")))) {
      boxH = (explicitH - ((__rt.eq(st.bs, "border-box") ? vExtra(boxOf(st, w)) : 0)));
    }
    if (((!nan(minH)) && (!sv(st.r["min-height"]).includes("%")))) {
      boxH = Math.max(boxH, (minH - ((__rt.eq(st.bs, "border-box") ? vExtra(boxOf(st, w)) : 0))));
    }
    let cy = y;
    let firstLine = true;
    for (const line0 of __rt.iter(lines)) {
      __rt.guard();
      let line = line0;
      if ((!firstLine)) {
        cy += gapR;
      }
      firstLine = false;
      let sizes = [];
      let total = (gapC * Math.max(0, (line.length - 1)));
      let growSum = 0;
      let shrinkSum = 0;
      for (const i of __rt.iter(line)) {
        __rt.guard();
        sizes.push(__rt.at(basis, i));
        total += __rt.at(outer, i);
        growSum += __rt.at(items, i).st.grow;
        shrinkSum += (__rt.at(items, i).st.shrink * __rt.at(basis, i));
      }
      let free = (w - total);
      if (((free > 0) && (growSum > 0))) {
        for (let j = 0, __end19 = line.length; j < __end19; j++) {
          __rt.guard();
          let i = __rt.at(line, j);
          sizes[j] += ((free * __rt.at(items, i).st.grow) / growSum);
          let mx = px(__rt.at(items, i).st.r["max-width"], __rt.at(items, i).st, w);
          if ((!nan(mx))) {
            sizes[j] = Math.min(__rt.at(sizes, j), (__rt.eq(__rt.at(items, i).st.bs, "border-box") ? mx : (mx + hExtra(__rt.at(boxes, i)))));
          }
        }
        free = 0;
      } else if (((free < 0) && (shrinkSum > 0))) {
        for (let j = 0, __end20 = line.length; j < __end20; j++) {
          __rt.guard();
          let i = __rt.at(line, j);
          sizes[j] = Math.max(__rt.at(mins, i), (__rt.at(sizes, j) + (((free * __rt.at(items, i).st.shrink) * __rt.at(basis, i)) / shrinkSum)));
        }
        free = 0;
      }
      let usedW = (gapC * Math.max(0, (line.length - 1)));
      for (let j = 0, __end21 = line.length; j < __end21; j++) {
        __rt.guard();
        usedW += ((__rt.at(sizes, j) + __rt.at(boxes, __rt.at(line, j)).ml) + __rt.at(boxes, __rt.at(line, j)).mr);
      }
      free = Math.max(0, (w - usedW));
      let autos = 0;
      for (const i of __rt.iter(line)) {
        __rt.guard();
        if (__rt.at(boxes, i).mlAuto) {
          autos += 1;
        }
        if (__rt.at(boxes, i).mrAuto) {
          autos += 1;
        }
      }
      let start = 0;
      let between = gapC;
      let jc = st.jc;
      if ((autos === 0)) {
        if ((jc === "center")) {
          start = (free / 2);
        }
        if ((((jc === "flex-end") || (jc === "end")) || (jc === "right"))) {
          start = free;
        }
        if (((jc === "space-between") && (line.length > 1))) {
          between = (gapC + (free / ((line.length - 1))));
        }
        if (((jc === "space-around") && (line.length > 0))) {
          between = (gapC + (free / line.length));
          start = ((free / line.length) / 2);
        }
        if (((jc === "space-evenly") && (line.length > 0))) {
          between = (gapC + (free / ((line.length + 1))));
          start = (free / ((line.length + 1)));
        }
      }
      let autoEach = ((autos > 0) ? (free / autos) : 0);
      let laid = [];
      let lineH = 0;
      for (let j = 0, __end22 = line.length; j < __end22; j++) {
        __rt.guard();
        let i = __rt.at(line, j);
        let tmp = [];
        let h = layoutBlock(__rt.at(items, i), 0, 0, w, tmp, __rt.at(sizes, j));
        laid.push(({"ops": tmp, "h": h, "bg": L.lastBg, "bd": L.lastBd}));
        lineH = Math.max(lineH, h);
      }
      if ((lines.length === 1)) {
        lineH = Math.max(lineH, boxH);
      }
      let cx = (x + start);
      let order = [];
      for (let j = 0, __end23 = line.length; j < __end23; j++) {
        __rt.guard();
        order.push(j);
      }
      if (__rt.eq(st.fd, "row-reverse")) {
        order.reverse();
      }
      for (const j of __rt.iter(order)) {
        __rt.guard();
        let i = __rt.at(line, j);
        let b = __rt.at(boxes, i);
        if (b.mlAuto) {
          cx += autoEach;
        }
        let it = __rt.at(laid, j);
        let al = (!__rt.eq(__rt.at(items, i).st.as, "auto") ? __rt.at(items, i).st.as : ai);
        let dy = 0;
        if ((al === "center")) {
          dy = (((lineH - it.h)) / 2);
        }
        if (((al === "flex-end") || (al === "end"))) {
          dy = (lineH - it.h);
        }
        if (((al === "stretch") || (al === "normal"))) {
          let grow = (lineH - it.h);
          if (((grow > 0) && nan(px(__rt.at(items, i).st.r["height"], __rt.at(items, i).st, VH)))) {
            if ((!__rt.eq(it.bg, null) && it.ops.includes(it.bg))) {
              it.bg.h += grow;
            }
            if ((!__rt.eq(it.bd, null) && it.ops.includes(it.bd))) {
              it.bd.h += grow;
            }
            if ((__rt.at(items, i).tag === "button")) {
              for (const op of __rt.iter(it.ops)) {
                __rt.guard();
                if ((!__rt.eq(op, it.bg) && !__rt.eq(op, it.bd))) {
                  op.y += (grow / 2);
                  if (!__rt.eq(op.top, null)) {
                    op.top += (grow / 2);
                  }
                }
              }
            }
          }
        }
        shift(it.ops, cx, (cy + dy));
        append(out, it.ops);
        cx += (((__rt.at(sizes, j) + b.ml) + b.mr) + between);
        if (b.mrAuto) {
          cx += autoEach;
        }
      }
      cy += lineH;
    }
    return (cy - y);
  }
  function isAtomLike(n) {
    return __rt.eq(REPLACED[n.tag], true);
  }
  function expandRepeat(t, w, gap, st) {
    let out = [];
    for (const tok of __rt.iter(words(t))) {
      __rt.guard();
      let tl = tok.toLowerCase();
      if (tl.startsWith("repeat(")) {
        let inner = tok.slice(7, (-1));
        let parts = splitTop(inner, ",");
        if ((parts.length < 2)) {
          continue;
        }
        let cnt = __rt.at(parts, 0).trim().toLowerCase();
        let rest = words(parts.slice(1).join(","));
        let times = 1;
        if (((cnt === "auto-fill") || (cnt === "auto-fit"))) {
          let each = 0;
          for (const r of __rt.iter(rest)) {
            __rt.guard();
            each += trackMin(r, st, w);
          }
          each = Math.max(each, 1);
          times = Math.max(1, Math.floor((((w + gap)) / ((each + (gap * rest.length))))));
        } else {
          times = Math.max(1, __rt.int((window.parseInt(cnt, 10) || 1)));
        }
        for (let k = 0, __end24 = Math.min(times, 60); k < __end24; k++) {
          __rt.guard();
          for (const r of __rt.iter(rest)) {
            __rt.guard();
            out.push(r);
          }
        }
      } else if ((!tl.startsWith("["))) {
        out.push(tok);
      }
    }
    return out;
  }
  function trackMin(t, st, w) {
    let tl = t.toLowerCase();
    if (tl.startsWith("minmax(")) {
      let parts = splitTop(t.slice(7, (-1)), ",");
      let a = px(__rt.at(parts, 0), st, w);
      if ((!nan(a))) {
        return a;
      }
      return 100;
    }
    let v = px(t, st, w);
    return (nan(v) ? 100 : v);
  }
  function gridKinds(n, w, gap) {
    let st = n.st;
    let raw = sv(st.r["grid-template-columns"]).trim();
    if (((((raw === "") || (raw === "none")) || (raw === "subgrid")) || raw.startsWith("masonry"))) {
      return [["fr", 1, 0]];
    }
    let tracks = expandRepeat(raw, w, gap, st);
    if ((tracks.length === 0)) {
      return [["fr", 1, 0]];
    }
    let kind = [];
    for (const t of __rt.iter(tracks)) {
      __rt.guard();
      let tl = t.toLowerCase();
      if (tl.endsWith("fr")) {
        kind.push(["fr", __rt.float((window.parseFloat(tl) || 1)), 0]);
      } else if (tl.startsWith("minmax(")) {
        let parts = splitTop(t.slice(7, (-1)), ",");
        let lo = px(__rt.at(parts, 0), st, w);
        let hi = ((__rt.at(parts, 1) ?? "1fr")).trim().toLowerCase();
        if (hi.endsWith("fr")) {
          kind.push(["fr", __rt.float((window.parseFloat(hi) || 1)), orZero(lo)]);
        } else if ((((hi === "auto") || (hi === "max-content")) || (hi === "min-content"))) {
          kind.push(["content", ((hi === "min-content") ? "min" : "auto"), (-1)]);
        } else {
          let hv = px(hi, st, w);
          if (nan(hv)) {
            kind.push(["px", orZero(lo)]);
          } else {
            kind.push(["range", orZero(lo), Math.max(orZero(lo), hv)]);
          }
        }
      } else if ((tl === "min-content")) {
        kind.push(["content", "min", (-1)]);
      } else if ((tl === "max-content")) {
        kind.push(["content", "max", (-1)]);
      } else if ((tl === "auto")) {
        kind.push(["content", "auto", (-1)]);
      } else if (tl.startsWith("fit-content(")) {
        let cap = px(t.slice(12, (-1)), st, w);
        kind.push(["content", "max", (nan(cap) ? (-1) : cap)]);
      } else {
        let v = px(t, st, w);
        if (nan(v)) {
          kind.push(["fr", 1, 0]);
        } else {
          kind.push(["px", v]);
        }
      }
    }
    return kind;
  }
  function gridSizes(kind, w, gap, needMax, needMin) {
    let nc = kind.length;
    let out = [];
    let cap = [];
    let fixed = (gap * Math.max(0, (nc - 1)));
    let frs = 0;
    for (let i = 0, __end25 = nc; i < __end25; i++) {
      __rt.guard();
      let k = __rt.at(kind, i);
      let v = 0;
      let c = 0;
      if (__rt.eq(k[0], "px")) {
        v = k[1];
        c = v;
      }
      if (__rt.eq(k[0], "content")) {
        let mode = k[1];
        v = ((mode === "max") ? __rt.at(needMax, i) : __rt.at(needMin, i));
        c = ((mode === "min") ? __rt.at(needMin, i) : __rt.at(needMax, i));
        if ((k[2] >= 0)) {
          v = Math.min(v, k[2]);
          c = Math.min(c, k[2]);
        }
        c = Math.max(c, v);
      }
      if (__rt.eq(k[0], "range")) {
        v = k[1];
        c = k[2];
      }
      if (__rt.eq(k[0], "fr")) {
        frs += k[1];
      }
      out.push(v);
      cap.push(c);
      fixed += v;
    }
    let room = (w - fixed);
    if ((room < 0)) {
      let give = 0;
      for (let i = 0, __end26 = nc; i < __end26; i++) {
        __rt.guard();
        if (__rt.eq(__rt.at(kind, i)[0], "content")) {
          give += Math.max(0, (__rt.at(out, i) - __rt.at(needMin, i)));
        }
      }
      if ((give > 0)) {
        let cut = Math.min((-room), give);
        for (let i = 0, __end27 = nc; i < __end27; i++) {
          __rt.guard();
          if (__rt.eq(__rt.at(kind, i)[0], "content")) {
            out[i] -= ((cut * Math.max(0, (__rt.at(out, i) - __rt.at(needMin, i)))) / give);
          }
        }
      }
      room = 0;
    }
    let rounds = 0;
    while (((room > 0.5) && (rounds < 12))) {
      __rt.guard();
      let growing = [];
      for (let i = 0, __end28 = nc; i < __end28; i++) {
        __rt.guard();
        if ((((__rt.eq(__rt.at(kind, i)[0], "content") || __rt.eq(__rt.at(kind, i)[0], "range"))) && (__rt.at(out, i) < (__rt.at(cap, i) - 0.5)))) {
          growing.push(i);
        }
      }
      if ((growing.length === 0)) {
        break;
      }
      let each = (room / growing.length);
      for (const i of __rt.iter(growing)) {
        __rt.guard();
        let add = Math.min(each, (__rt.at(cap, i) - __rt.at(out, i)));
        out[i] += add;
        room -= add;
      }
      rounds += 1;
    }
    if ((frs > 0)) {
      for (let i = 0, __end29 = nc; i < __end29; i++) {
        __rt.guard();
        if (__rt.eq(__rt.at(kind, i)[0], "fr")) {
          out[i] = Math.max(__rt.at(kind, i)[2], ((room * __rt.at(kind, i)[1]) / frs));
        }
      }
    } else if ((room > 0)) {
      let autos = [];
      for (let i = 0, __end30 = nc; i < __end30; i++) {
        __rt.guard();
        if ((__rt.eq(__rt.at(kind, i)[0], "content") && __rt.eq(__rt.at(kind, i)[1], "auto"))) {
          autos.push(i);
        }
      }
      for (const i of __rt.iter(autos)) {
        __rt.guard();
        out[i] += (room / autos.length);
      }
    }
    return out;
  }
  function gridAreas(n) {
    let raw = sv(n.st.r["grid-template-areas"]).trim();
    if (((raw === "") || (raw === "none"))) {
      return null;
    }
    let ra = raw;
    let rows = ra.match(RegExp("\"[^\"]*\"|'[^']*'", "g"));
    if (__rt.eq(rows, null)) {
      return null;
    }
    let map = ({});
    let cols = 0;
    for (let r = 0, __end31 = rows.length; r < __end31; r++) {
      __rt.guard();
      let line = String(rows[r]).slice(1, (-1));
      let names = words(line);
      cols = Math.max(cols, names.length);
      for (let c = 0, __end32 = names.length; c < __end32; c++) {
        __rt.guard();
        let nm = __rt.at(names, c);
        if (((nm === ".") || nm.startsWith(".."))) {
          continue;
        }
        let a = map[nm];
        if (__rt.eq(a, null)) {
          map[nm] = ({"r0": r, "r1": (r + 1), "c0": c, "c1": (c + 1)});
        } else {
          a.r0 = Math.min(a.r0, r);
          a.r1 = Math.max(a.r1, (r + 1));
          a.c0 = Math.min(a.c0, c);
          a.c1 = Math.max(a.c1, (c + 1));
        }
      }
    }
    return ({"map": map, "cols": cols, "rows": rows.length});
  }
  function lineSpan(v0, count) {
    let v = v0.trim().toLowerCase();
    if (((v === "") || (v === "auto"))) {
      return [(-1), 1];
    }
    let parts = v.split("/").map((x) => { return x.trim(); });
    let a = __rt.at(parts, 0);
    let b = ((parts.length > 1) ? __rt.at(parts, 1) : "");
    let num0 = (t) => { let ta = t; let m = ta.match(RegExp("^-?\\d+$")); if (__rt.eq(m, null)) {   return 0; } let k = __rt.int(window.parseInt(t, 10)); return ((k < 0) ? ((count + 2) + k) : k); };
    let spanOfText = (t) => { let ta = t; let m = ta.match(RegExp("span\\s+(\\d+)")); return (!__rt.eq(m, null) ? __rt.int(window.parseInt(m[1], 10)) : 0); };
    let start = num0(a);
    let span = spanOfText(a);
    if ((span === 0)) {
      span = 1;
    }
    if ((b !== "")) {
      let end = num0(b);
      let bs = spanOfText(b);
      if (((end > 0) && (start > 0))) {
        span = __rt.int(Math.max(1, (end - start)));
      } else if ((bs > 0)) {
        span = bs;
      } else if (((end > 0) && __rt.eq(start, 0))) {
        start = Math.max(1, (end - span));
      }
    }
    return [((start > 0) ? (start - 1) : (-1)), Math.max(1, span)];
  }
  function gridPlan(n, w, hold) {
    let st = n.st;
    let gapC = orZero(px(st.r["column-gap"], st, w));
    let gapR = orZero(px(st.r["row-gap"], st, w));
    let areas = gridAreas(n);
    let kinds = gridKinds(n, w, gapC);
    if ((!__rt.eq(areas, null) && (kinds.length < areas.cols))) {
      let given = sv(st.r["grid-template-columns"]).trim();
      if (((given === "") || (given === "none"))) {
        kinds = [];
      }
      while ((kinds.length < areas.cols)) {
        __rt.guard();
        kinds.push(["content", "auto", (-1)]);
      }
    }
    let nc = kinds.length;
    let items = flexItems(n, hold);
    let taken = ({});
    let isFree = (r, c, rs, cs) => { if (((c + cs) > nc)) {   return false; } for (let rr = r, __end33 = (r + rs); rr < __end33; rr++) {   __rt.guard();   for (let cc = c, __end34 = (c + cs); cc < __end34; cc++) {     __rt.guard();     if (__rt.eq(taken[((__rt.str(rr) + ",") + __rt.str(cc))], true)) {       return false;     }   } } return true; };
    let take = (r, c, rs, cs) => { for (let rr = r, __end35 = (r + rs); rr < __end35; rr++) {   __rt.guard();   for (let cc = c, __end36 = (c + cs); cc < __end36; cc++) {     __rt.guard();     taken[((__rt.str(rr) + ",") + __rt.str(cc))] = true;   } } };
    let places = [];
    let later = [];
    for (let i = 0, __end37 = items.length; i < __end37; i++) {
      __rt.guard();
      let it = __rt.at(items, i);
      let ist = it.st;
      let r = (-1);
      let c = (-1);
      let rs = 1;
      let cs = 1;
      let area = sv(ist.r["grid-area"]).trim();
      let named = (((!__rt.eq(areas, null) && (area !== "")) && (!area.includes("/"))) ? areas.map[area] : null);
      if (!__rt.eq(named, null)) {
        r = named.r0;
        c = named.c0;
        rs = (named.r1 - named.r0);
        cs = (named.c1 - named.c0);
      } else {
        let colRaw = sv(ist.r["grid-column"]);
        if (((colRaw === "") && !__rt.eq(ist.r["grid-column-start"], null))) {
          colRaw = (sv(ist.r["grid-column-start"]) + ((!__rt.eq(ist.r["grid-column-end"], null) ? (" / " + sv(ist.r["grid-column-end"])) : "")));
        }
        let rowRaw = sv(ist.r["grid-row"]);
        if (((rowRaw === "") && !__rt.eq(ist.r["grid-row-start"], null))) {
          rowRaw = (sv(ist.r["grid-row-start"]) + ((!__rt.eq(ist.r["grid-row-end"], null) ? (" / " + sv(ist.r["grid-row-end"])) : "")));
        }
        if (area.includes("/")) {
          let ap = area.split("/");
          rowRaw = (__rt.at(ap, 0) + (((ap.length > 2) ? (" / " + __rt.at(ap, 2)) : "")));
          colRaw = ((((ap.length > 1) ? __rt.at(ap, 1) : "")) + (((ap.length > 3) ? (" / " + __rt.at(ap, 3)) : "")));
        }
        let cl = lineSpan(colRaw, nc);
        let rl = lineSpan(rowRaw, 1000);
        c = __rt.at(cl, 0);
        cs = Math.min(__rt.at(cl, 1), nc);
        r = __rt.at(rl, 0);
        rs = __rt.at(rl, 1);
        if ((c >= nc)) {
          c = (-1);
        }
      }
      places.push([r, c, rs, cs]);
      if (((r >= 0) && (c >= 0))) {
        take(r, c, rs, cs);
      } else {
        later.push(i);
      }
    }
    let cr = 0;
    let cc = 0;
    for (const i of __rt.iter(later)) {
      __rt.guard();
      let p = __rt.at(places, i);
      let rs = p[2];
      let cs = p[3];
      if ((p[1] >= 0)) {
        let r = 0;
        while (((!isFree(r, p[1], rs, cs)) && (r < 2000))) {
          __rt.guard();
          r += 1;
        }
        p[0] = r;
      } else {
        let guard = 0;
        while (((!isFree(cr, cc, rs, cs)) && (guard < 20000))) {
          __rt.guard();
          cc += 1;
          if (((cc + cs) > nc)) {
            cc = 0;
            cr += 1;
          }
          guard += 1;
        }
        p[0] = cr;
        p[1] = cc;
      }
      take(p[0], p[1], rs, cs);
    }
    return ({"kinds": kinds, "items": items, "places": places, "nc": nc, "gapC": gapC, "gapR": gapR});
  }
  function layoutGrid(n, x, y, w, out) {
    let st = n.st;
    let plan = gridPlan(n, w, true);
    let kinds = plan.kinds;
    let items = plan.items;
    let places = plan.places;
    let nc = plan.nc;
    let gapC = plan.gapC;
    let gapR = plan.gapR;
    let needMax = [];
    let needMin = [];
    for (let k = 0, __end38 = nc; k < __end38; k++) {
      __rt.guard();
      needMax.push(0);
      needMin.push(0);
    }
    if (kinds.some((k) => { return __rt.eq(k[0], "content"); })) {
      for (let i = 0, __end39 = items.length; i < __end39; i++) {
        __rt.guard();
        let p = __rt.at(places, i);
        if ((__rt.eq(p[3], 1) && __rt.eq(__rt.at(kinds, p[1])[0], "content"))) {
          needMax[p[1]] = Math.max(__rt.at(needMax, p[1]), maxW(__rt.at(items, i), w));
          needMin[p[1]] = Math.max(__rt.at(needMin, p[1]), minW(__rt.at(items, i), w));
        }
      }
    }
    let cols = gridSizes(kinds, w, gapC, needMax, needMin);
    let nrows = 0;
    let laid = [];
    for (let i = 0, __end40 = items.length; i < __end40; i++) {
      __rt.guard();
      let it = __rt.at(items, i);
      let p = __rt.at(places, i);
      let c = p[1];
      let cs = p[3];
      let cw = (gapC * ((cs - 1)));
      for (let k = c, __end41 = Math.min(nc, (c + cs)); k < __end41; k++) {
        __rt.guard();
        cw += __rt.at(cols, k);
      }
      let tmp = [];
      let b = boxOf(it.st, cw);
      let sw = px(it.st.r["width"], it.st, cw);
      let js = sv(((it.st.r["justify-self"] ?? st.r["justify-items"]) ?? "stretch"));
      let bw = ((cw - b.ml) - b.mr);
      if ((!nan(sw))) {
        bw = Math.min(bw, (__rt.eq(it.st.bs, "border-box") ? sw : (sw + hExtra(b))));
      } else if ((((js === "center") || (js === "start")) || (js === "end"))) {
        bw = Math.min(bw, ((maxW(it, cw) - b.ml) - b.mr));
      }
      let mx = px(it.st.r["max-width"], it.st, cw);
      if ((!nan(mx))) {
        bw = Math.min(bw, (__rt.eq(it.st.bs, "border-box") ? mx : (mx + hExtra(b))));
      }
      let h = layoutBlock(it, 0, 0, cw, tmp, Math.max(0, bw));
      let dx = 0;
      if ((js === "center")) {
        dx = (((((cw - bw) - b.ml) - b.mr)) / 2);
      }
      if ((js === "end")) {
        dx = (((cw - bw) - b.ml) - b.mr);
      }
      let al = (!__rt.eq(it.st.as, "auto") ? it.st.as : st.ai);
      laid.push(({"ops": tmp, "h": h, "dx": dx, "bg": L.lastBg, "bd": L.lastBd, "al": al, "r": p[0], "c": c, "rs": p[2]}));
      nrows = __rt.int(Math.max(nrows, (p[0] + p[2])));
    }
    let rowH = [];
    for (let r = 0, __end42 = nrows; r < __end42; r++) {
      __rt.guard();
      rowH.push(0);
    }
    let fixedRows = words(sv(st.r["grid-template-rows"]));
    for (let r = 0, __end43 = Math.min(nrows, fixedRows.length); r < __end43; r++) {
      __rt.guard();
      let v = px(__rt.at(fixedRows, r), st, VH);
      if ((!nan(v))) {
        rowH[r] = v;
      }
    }
    for (const it of __rt.iter(laid)) {
      __rt.guard();
      if (__rt.eq(it.rs, 1)) {
        rowH[it.r] = Math.max(__rt.at(rowH, it.r), it.h);
      }
    }
    for (const it of __rt.iter(laid)) {
      __rt.guard();
      if ((it.rs > 1)) {
        let have = (gapR * ((it.rs - 1)));
        for (let r = it.r, __end44 = (it.r + it.rs); r < __end44; r++) {
          __rt.guard();
          have += __rt.at(rowH, r);
        }
        if ((it.h > have)) {
          rowH[((it.r + it.rs) - 1)] += (it.h - have);
        }
      }
    }
    let rowY = [];
    let cy = y;
    for (let r = 0, __end45 = nrows; r < __end45; r++) {
      __rt.guard();
      rowY.push(cy);
      cy += __rt.at(rowH, r);
      if (((r < (nrows - 1)) && (__rt.at(rowH, r) > 0))) {
        cy += gapR;
      }
    }
    for (const it of __rt.iter(laid)) {
      __rt.guard();
      let cellH = (gapR * ((it.rs - 1)));
      for (let r = it.r, __end46 = (it.r + it.rs); r < __end46; r++) {
        __rt.guard();
        cellH += __rt.at(rowH, r);
      }
      let dy = 0;
      if (__rt.eq(it.al, "center")) {
        dy = (((cellH - it.h)) / 2);
      }
      if ((__rt.eq(it.al, "end") || __rt.eq(it.al, "flex-end"))) {
        dy = (cellH - it.h);
      }
      if ((((__rt.eq(it.al, "stretch") || __rt.eq(it.al, "normal"))) && (cellH > it.h))) {
        if ((!__rt.eq(it.bg, null) && it.ops.includes(it.bg))) {
          it.bg.h += (cellH - it.h);
        }
        if ((!__rt.eq(it.bd, null) && it.ops.includes(it.bd))) {
          it.bd.h += (cellH - it.h);
        }
      }
      let cx = x;
      for (let k = 0, __end47 = it.c; k < __end47; k++) {
        __rt.guard();
        cx += (__rt.at(cols, k) + gapC);
      }
      shift(it.ops, (cx + it.dx), (__rt.at(rowY, it.r) + dy));
      append(out, it.ops);
    }
    return (cy - y);
  }
  function gridWidth(n, cw, widest) {
    let plan = gridPlan(n, cw, false);
    let kinds = plan.kinds;
    let total = (plan.gapC * Math.max(0, (plan.nc - 1)));
    for (let c = 0, __end48 = plan.nc; c < __end48; c++) {
      __rt.guard();
      let k = __rt.at(kinds, c);
      let need = 0;
      for (let i = 0, __end49 = plan.items.length; i < __end49; i++) {
        __rt.guard();
        let p = plan.places[i];
        if ((__rt.eq(p[1], c) && __rt.eq(p[3], 1))) {
          need = Math.max(need, (widest ? maxW(plan.items[i], cw) : minW(plan.items[i], cw)));
        }
      }
      if (__rt.eq(k[0], "px")) {
        total += k[1];
      } else if (__rt.eq(k[0], "range")) {
        total += (widest ? k[2] : k[1]);
      } else if (__rt.eq(k[0], "fr")) {
        total += (widest ? Math.max(need, k[2]) : k[2]);
      } else {
        total += ((k[2] >= 0) ? Math.min(need, k[2]) : need);
      }
    }
    return total;
  }
  function tableParts(t) {
    let rows = [];
    let caps = [];
    for (const k of __rt.iter(flowKids(t))) {
      __rt.guard();
      if ((k.tag === "#text")) {
        continue;
      }
      let d = k.st.display;
      if (((d === "table-row") || (k.tag === "tr"))) {
        rows.push(k);
      } else if (((((d.startsWith("table-") && d.endsWith("group")) || (k.tag === "tbody")) || (k.tag === "thead")) || (k.tag === "tfoot"))) {
        for (const r of __rt.iter(flowKids(k))) {
          __rt.guard();
          if ((r.tag !== "#text")) {
            rows.push(r);
          }
        }
      } else if (((d === "table-caption") || (k.tag === "caption"))) {
        caps.push(k);
      } else {
        caps.push(k);
      }
    }
    return ({"rows": rows, "caps": caps});
  }
  function cellsOf(r) {
    return flowKids(r).filter((c) => { return ((c.tag !== "#text") || (c.text.trim() !== "")); });
  }
  function colspan(c) {
    let v = window.parseInt(c.attr("colspan"), 10);
    return (window.isNaN(v) ? 1 : __rt.clamp(v, 1, 50));
  }
  function tableCols(t, cw) {
    let parts = tableParts(t);
    let nc = 0;
    for (const r of __rt.iter(parts.rows)) {
      __rt.guard();
      let c = 0;
      for (const cell of __rt.iter(cellsOf(r))) {
        __rt.guard();
        c += ((cell.tag === "#text") ? 1 : colspan(cell));
      }
      nc = Math.max(nc, c);
    }
    let mx = [];
    let mn = [];
    let fixed = [];
    for (let i = 0, __end50 = nc; i < __end50; i++) {
      __rt.guard();
      mx.push(0);
      mn.push(0);
      fixed.push((-1));
    }
    for (const r of __rt.iter(parts.rows)) {
      __rt.guard();
      let c = 0;
      for (const cell of __rt.iter(cellsOf(r))) {
        __rt.guard();
        let span = ((cell.tag === "#text") ? 1 : colspan(cell));
        if ((c >= nc)) {
          break;
        }
        let a = maxW(cell, cw);
        let b = minW(cell, cw);
        if ((span === 1)) {
          mx[c] = Math.max(__rt.at(mx, c), a);
          mn[c] = Math.max(__rt.at(mn, c), b);
          if ((cell.tag !== "#text")) {
            let sw = px(cell.st.r["width"], cell.st, cw);
            if ((!nan(sw))) {
              let ext = hExtra(boxOf(cell.st, cw));
              fixed[c] = Math.max(__rt.at(fixed, c), (__rt.eq(cell.st.bs, "border-box") ? sw : (sw + ext)));
            }
          }
        } else {
          let each = (a / span);
          let eachMin = (b / span);
          for (let k = c, __end51 = Math.min(nc, (c + span)); k < __end51; k++) {
            __rt.guard();
            mx[k] = Math.max(__rt.at(mx, k), each);
            mn[k] = Math.max(__rt.at(mn, k), eachMin);
          }
        }
        c += span;
      }
    }
    for (let i = 0, __end52 = nc; i < __end52; i++) {
      __rt.guard();
      if ((__rt.at(fixed, i) >= 0)) {
        mx[i] = Math.max(__rt.at(fixed, i), __rt.at(mn, i));
        mn[i] = Math.max(__rt.at(mn, i), Math.min(__rt.at(fixed, i), __rt.at(mx, i)));
      }
    }
    return ({"parts": parts, "nc": nc, "mx": mx, "mn": mn, "fixed": fixed});
  }
  function spacingOf(t, w) {
    if ((sv(t.st.r["border-collapse"]).toLowerCase() === "collapse")) {
      return 0;
    }
    let raw = String((t.st.r["border-spacing"] ?? "2px"));
    return orZero(px((__rt.at(words(raw), 0) ?? "0"), t.st, w));
  }
  function tableMax(t, cw) {
    let info = tableCols(t, cw);
    let sp = spacingOf(t, cw);
    let total = (sp * ((info.nc + 1)));
    for (const v of __rt.iter(info.mx)) {
      __rt.guard();
      total += v;
    }
    return total;
  }
  function layoutTable(t, x, y, w, out) {
    let info = tableCols(t, w);
    let sp = spacingOf(t, w);
    let nc = info.nc;
    let cur = y;
    for (const cap of __rt.iter(info.parts.caps)) {
      __rt.guard();
      cur += layoutBlock(cap, x, cur, w, out, (-1));
    }
    if ((nc === 0)) {
      return (cur - y);
    }
    let avail = Math.max(0, (w - (sp * ((nc + 1)))));
    let mx = info.mx;
    let mn = info.mn;
    let sumMax = 0;
    let sumMin = 0;
    for (let i = 0, __end53 = nc; i < __end53; i++) {
      __rt.guard();
      sumMax += __rt.at(mx, i);
      sumMin += __rt.at(mn, i);
    }
    let widths = [];
    let setW = (!nan(px(t.st.r["width"], t.st, w)));
    if ((sumMax <= avail)) {
      let extra = (avail - sumMax);
      for (let i = 0, __end54 = nc; i < __end54; i++) {
        __rt.guard();
        let add = 0;
        if (setW) {
          let flex = (info.fixed[i] < 0);
          let flexSum = 0;
          for (let k = 0, __end55 = nc; k < __end55; k++) {
            __rt.guard();
            if ((info.fixed[k] < 0)) {
              flexSum += __rt.at(mx, k);
            }
          }
          if (flex) {
            add = ((flexSum > 0) ? ((extra * __rt.at(mx, i)) / flexSum) : (extra / nc));
          }
        }
        widths.push((__rt.at(mx, i) + add));
      }
    } else if ((sumMin < avail)) {
      let extra = (avail - sumMin);
      let diff = (sumMax - sumMin);
      for (let i = 0, __end56 = nc; i < __end56; i++) {
        __rt.guard();
        widths.push((__rt.at(mn, i) + (((diff > 0) ? ((extra * ((__rt.at(mx, i) - __rt.at(mn, i)))) / diff) : 0))));
      }
    } else {
      for (let i = 0, __end57 = nc; i < __end57; i++) {
        __rt.guard();
        widths.push(((sumMin > 0) ? ((avail * __rt.at(mn, i)) / sumMin) : (avail / nc)));
      }
    }
    cur += sp;
    for (const r of __rt.iter(info.parts.rows)) {
      __rt.guard();
      let cells = cellsOf(r);
      let laid = [];
      let rowH = 0;
      let c = 0;
      let cx = (x + sp);
      let rowOps = [];
      if (!__rt.eq(r.st.bg, "")) {
        let bgOp = ({"k": "r", "x": (x + sp), "y": cur, "w": (w - (sp * 2)), "h": 0, "c": r.st.bg, "rad": 0});
        out.push(bgOp);
        rowOps.push(bgOp);
      }
      for (const cell of __rt.iter(cells)) {
        __rt.guard();
        if ((c >= nc)) {
          break;
        }
        let span = ((cell.tag === "#text") ? 1 : colspan(cell));
        let cw = (sp * ((span - 1)));
        for (let k = c, __end58 = Math.min(nc, (c + span)); k < __end58; k++) {
          __rt.guard();
          cw += __rt.at(widths, k);
        }
        let tmp = [];
        let h = 0;
        if ((cell.tag === "#text")) {
          h = layoutInline([cell], r, 0, 0, cw, tmp);
        } else {
          h = layoutBlock(cell, 0, 0, cw, tmp, cw);
        }
        let va = ((cell.tag === "#text") ? "middle" : cell.st.va);
        laid.push(({"ops": tmp, "h": h, "x": cx, "bg": L.lastBg, "bd": L.lastBd, "va": va}));
        rowH = Math.max(rowH, h);
        cx += (cw + sp);
        c += span;
      }
      let rh = px(r.st.r["height"], r.st, VH);
      if ((!nan(rh))) {
        rowH = Math.max(rowH, rh);
      }
      for (const it of __rt.iter(laid)) {
        __rt.guard();
        let dy = 0;
        if (__rt.eq(it.va, "middle")) {
          dy = (((rowH - it.h)) / 2);
        }
        if (__rt.eq(it.va, "bottom")) {
          dy = (rowH - it.h);
        }
        if ((!__rt.eq(it.bg, null) && it.ops.includes(it.bg))) {
          it.bg.h = rowH;
        }
        if ((!__rt.eq(it.bd, null) && it.ops.includes(it.bd))) {
          it.bd.h = rowH;
        }
        if ((!__rt.eq(it.bg, null) && it.ops.includes(it.bg))) {
          it.bg.y -= dy;
        }
        if ((!__rt.eq(it.bd, null) && it.ops.includes(it.bd))) {
          it.bd.y -= dy;
        }
        shift(it.ops, it.x, (cur + dy));
        append(out, it.ops);
      }
      for (const op of __rt.iter(rowOps)) {
        __rt.guard();
        op.h = rowH;
      }
      cur += (rowH + sp);
    }
    return (cur - y);
  }
  let LAST_W = (-1);
  function layoutDoc(doc, width, height, imgFn) {
    VW = width;
    VH = height;
    if (((!doc.styled) || (Math.abs((doc.mediaW - width)) > 0.5))) {
      MEDIA_W = width;
      MEDIA_H = height;
      doc.mediaW = width;
      styleDoc(doc);
    }
    STAMP += 1;
    L = ({"doc": doc, "img": imgFn, "link": "", "anchors": ({}), "need": false, "lastBg": null, "lastBd": null, "lastMb": 0, "lineW": width, "forceRW": (-1), "pageBg": null, "floats": [], "frames": [], "absAt": false, "boxes": (doc.root.attr("data-svz-js") !== "")});
    ROOT_FS = 16;
    computeAll(doc.root, baseStyle());
    let ops = [];
    let h = layoutBlock(doc.html, 0, 0, width, ops, (-1));
    let bg = doc.html.st.bg;
    if (((bg === "") && !__rt.eq(doc.body.st, null))) {
      bg = doc.body.st.bg;
    }
    if ((bg === "")) {
      bg = "#ffffff";
    }
    let pb = L.pageBg;
    if (!__rt.eq(pb, null)) {
      pb.x = 0;
      pb.y = 0;
      pb.w = width;
      pb.h = Math.max(h, height);
      pb.rad = 0;
      pb.page = true;
    }
    let hits = ops.filter((o) => { return __rt.eq(o.k, "h"); });
    let draw = ops.filter((o) => { return !__rt.eq(o.k, "h"); });
    let text = doc.body.textContent().trim();
    return ({"ops": draw, "hits": hits, "height": Math.max(h, 1), "bg": bg, "anchors": L.anchors, "need": L.need, "empty": ((text.length < 40) && (doc.scripts > 0))});
  }
  let PFONT = "";
  function paint(lay, ctx, sy, vw, vh, imgGet) {
    ctx.fillStyle = lay.bg;
    ctx.fillRect(0, 0, vw, vh);
    PFONT = "";
    ctx.textBaseline = "alphabetic";
    let top = sy;
    let bottom = (sy + vh);
    for (const op of __rt.iter(lay.ops)) {
      __rt.guard();
      let oy = (op.top ?? op.y);
      if (((oy > bottom) || ((oy + op.h) < top))) {
        continue;
      }
      let k = op.k;
      let y = (op.y - sy);
      if ((k === "t")) {
        if (!__rt.eq(PFONT, op.f)) {
          ctx.font = op.f;
          PFONT = op.f;
        }
        ctx.fillStyle = "#000";
        ctx.fillStyle = op.c;
        ctx.fillText(op.s, op.x, y);
        if ((__rt.eq(op.ul, true) || __rt.eq(op.lt, true))) {
          let th = Math.max(1, (op.fs / 15));
          if (__rt.eq(op.ul, true)) {
            ctx.fillRect(op.x, (y + Math.max(1, (op.fs * 0.12))), op.w, th);
          }
          if (__rt.eq(op.lt, true)) {
            ctx.fillRect(op.x, (y - (op.fs * 0.3)), op.w, th);
          }
        }
      } else if ((k === "r")) {
        if (!__rt.eq(op.c, "")) {
          ctx.fillStyle = "#000";
          ctx.fillStyle = op.c;
          fillBox(ctx, op.x, y, op.w, op.h, op.rad);
        }
        if (!__rt.eq(op.g, null)) {
          let gh = (__rt.eq(op.page, true) ? Math.min(op.h, Math.max(vh, 1)) : op.h);
          let gy = (__rt.eq(op.page, true) ? 0 : y);
          if ((__rt.eq(op.page, true) && (op.h > vh))) {
            gy = y;
          }
          ctx.fillStyle = gradient(ctx, op.g, op.x, gy, op.w, (__rt.eq(op.page, true) ? op.h : gh));
          fillBox(ctx, op.x, y, op.w, op.h, op.rad);
        }
        if (!__rt.eq(op.img, null)) {
          let im = imgGet(op.img);
          if (!__rt.eq(im, null)) {
            drawBg(ctx, im, op, y);
          }
        }
        if (!__rt.eq(op.mask, null)) {
          let im = imgGet(op.mask);
          if (!__rt.eq(im, null)) {
            drawMask(ctx, im, op, y);
          }
        }
      } else if ((k === "b")) {
        drawBorder(ctx, op, y);
      } else if ((k === "i")) {
        let im = imgGet(op.u);
        if (!__rt.eq(im, null)) {
          ctx.save();
          if (((!__rt.eq(op.rad, null) && (op.rad > 0)) && !__rt.eq(ctx.roundRect, null))) {
            ctx.beginPath();
            ctx.roundRect(op.x, y, op.w, op.h, op.rad);
            ctx.clip();
          }
          if ((__rt.eq(op.fit, "cover") || __rt.eq(op.fit, "contain"))) {
            let iw = im.naturalWidth;
            let ih = im.naturalHeight;
            let s = (__rt.eq(op.fit, "cover") ? Math.max((op.w / iw), (op.h / ih)) : Math.min((op.w / iw), (op.h / ih)));
            let dw = (iw * s);
            let dh = (ih * s);
            if (__rt.eq(op.fit, "cover")) {
              ctx.beginPath();
              ctx.rect(op.x, y, op.w, op.h);
              ctx.clip();
            }
            ctx.drawImage(im, (op.x + (((op.w - dw)) / 2)), (y + (((op.h - dh)) / 2)), dw, dh);
          } else {
            ctx.drawImage(im, op.x, y, op.w, op.h);
          }
          ctx.restore();
        } else {
          ctx.fillStyle = "rgba(128,128,128,0.12)";
          ctx.fillRect(op.x, y, op.w, op.h);
        }
      }
    }
  }
  function gradient(ctx, g, x, y, w, h) {
    let gr = null;
    if (g.radial) {
      gr = ctx.createRadialGradient((x + (w / 2)), (y + (h / 2)), 0, (x + (w / 2)), (y + (h / 2)), Math.max(1, (Math.max(w, h) / 2)));
    } else {
      let a = ((g.angle * 3.14159265) / 180);
      let sa = Math.sin(a);
      let ca = Math.cos(a);
      let len = (Math.abs((w * sa)) + Math.abs((h * ca)));
      let cx = (x + (w / 2));
      let cy = (y + (h / 2));
      let dx = ((sa * len) / 2);
      let dy = (((-ca) * len) / 2);
      gr = ctx.createLinearGradient((cx - dx), (cy - dy), (cx + dx), (cy + dy));
    }
    let stops = g.stops;
    let n = stops.length;
    let last = 0;
    for (let i = 0, __end59 = n; i < __end59; i++) {
      __rt.guard();
      let sp = __rt.at(stops, i);
      let pos = sp[1];
      if ((pos < 0)) {
        pos = ((n === 1) ? 0 : (i / ((n - 1))));
      }
      pos = __rt.clamp(Math.max(pos, last), 0, 1);
      last = pos;
      let c = sp[0];
      try {
        gr.addColorStop(pos, ((c === "") ? "rgba(0,0,0,0)" : c));
      } catch (e) {
      }
    }
    return gr;
  }
  let MASKS = ({});
  let MASK_COUNT = 0;
  function drawMask(ctx, im, op, y) {
    let w = op.w;
    let h = op.h;
    if (((w < 1) || (h < 1))) {
      return;
    }
    let scale = (window.devicePixelRatio ?? 1);
    let pw = Math.max(1, Math.round((w * scale)));
    let ph = Math.max(1, Math.round((h * scale)));
    let key = ((((((op.mask + "|") + op.mc) + "|") + __rt.str(pw)) + "x") + __rt.str(ph));
    let c = MASKS[key];
    if (__rt.eq(c, null)) {
      c = document.createElement("canvas");
      c.width = pw;
      c.height = ph;
      let g = c.getContext("2d");
      let iw = im.naturalWidth;
      let ih = im.naturalHeight;
      if (((iw <= 0) || (ih <= 0))) {
        iw = pw;
        ih = ph;
      }
      let s = Math.min((pw / iw), (ph / ih));
      let dw = (iw * s);
      let dh = (ih * s);
      g.drawImage(im, (((pw - dw)) / 2), (((ph - dh)) / 2), dw, dh);
      g.globalCompositeOperation = "source-in";
      g.fillStyle = "#000";
      g.fillStyle = op.mc;
      g.fillRect(0, 0, pw, ph);
      MASK_COUNT += 1;
      if ((MASK_COUNT > 400)) {
        MASKS = ({});
        MASK_COUNT = 0;
      }
      MASKS[key] = c;
    }
    ctx.drawImage(c, op.x, y, w, h);
  }
  function fillBox(ctx, x, y, w, h, rad) {
    if (((rad > 0) && !__rt.eq(ctx.roundRect, null))) {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, Math.min(rad, (Math.min(w, h) / 2)));
      ctx.fill();
    } else {
      ctx.fillRect(x, y, w, h);
    }
  }
  function drawBg(ctx, im, op, y) {
    let iw = im.naturalWidth;
    let ih = im.naturalHeight;
    if (((((iw <= 0) || (ih <= 0)) || (op.w <= 0)) || (op.h <= 0))) {
      return;
    }
    ctx.save();
    ctx.beginPath();
    if (((op.rad > 0) && !__rt.eq(ctx.roundRect, null))) {
      ctx.roundRect(op.x, y, op.w, op.h, op.rad);
    } else {
      ctx.rect(op.x, y, op.w, op.h);
    }
    ctx.clip();
    let size = (op.size ?? "");
    let dw = iw;
    let dh = ih;
    if (size.includes("cover")) {
      let s = Math.max((op.w / iw), (op.h / ih));
      dw = (iw * s);
      dh = (ih * s);
    } else if (size.includes("contain")) {
      let s = Math.min((op.w / iw), (op.h / ih));
      dw = (iw * s);
      dh = (ih * s);
    } else if (size.includes("100%")) {
      dw = op.w;
      dh = (size.includes("100% 100%") ? op.h : ((ih * op.w) / iw));
    }
    let posn = (op.posn ?? "");
    let dx = 0;
    let dy = 0;
    if (((posn.includes("center") || size.includes("cover")) || size.includes("contain"))) {
      dx = (((op.w - dw)) / 2);
      dy = (((op.h - dh)) / 2);
    }
    if (posn.includes("top")) {
      dy = 0;
    }
    if (posn.includes("left")) {
      dx = 0;
    }
    if (posn.includes("right")) {
      dx = (op.w - dw);
    }
    if (posn.includes("bottom")) {
      dy = (op.h - dh);
    }
    let rep = (op.rep ?? "");
    if (((rep.includes("no-repeat") || size.includes("cover")) || size.includes("contain"))) {
      ctx.drawImage(im, (op.x + dx), (y + dy), dw, dh);
    } else {
      let yy = (y + dy);
      let count = 0;
      while (((((yy - dh) > ((y + dy) - dh)) && (yy < (y + op.h))) && (count < 400))) {
        __rt.guard();
        let xx = (op.x + dx);
        while (((xx < (op.x + op.w)) && (count < 400))) {
          __rt.guard();
          ctx.drawImage(im, xx, yy, dw, dh);
          xx += dw;
          count += 1;
          if (rep.includes("repeat-y")) {
            break;
          }
        }
        yy += dh;
        if (rep.includes("repeat-x")) {
          break;
        }
      }
    }
    ctx.restore();
  }
  function drawBorder(ctx, op, y) {
    let bw = op.bw;
    let bc = op.bc;
    let x = op.x;
    let w = op.w;
    let h = op.h;
    let same = ((((((__rt.at(bw, 0) === __rt.at(bw, 1)) && (__rt.at(bw, 1) === __rt.at(bw, 2))) && (__rt.at(bw, 2) === __rt.at(bw, 3))) && (__rt.at(bc, 0) === __rt.at(bc, 1))) && (__rt.at(bc, 1) === __rt.at(bc, 2))) && (__rt.at(bc, 2) === __rt.at(bc, 3)));
    if ((((same && (op.rad > 0)) && !__rt.eq(ctx.roundRect, null)) && (__rt.at(bc, 0) !== ""))) {
      ctx.strokeStyle = "#000";
      ctx.strokeStyle = __rt.at(bc, 0);
      ctx.lineWidth = __rt.at(bw, 0);
      ctx.beginPath();
      ctx.roundRect((x + (__rt.at(bw, 0) / 2)), (y + (__rt.at(bw, 0) / 2)), Math.max(0, (w - __rt.at(bw, 0))), Math.max(0, (h - __rt.at(bw, 0))), Math.max(0, (Math.min(op.rad, (Math.min(w, h) / 2)) - (__rt.at(bw, 0) / 2))));
      ctx.stroke();
      return;
    }
    let sides = [[x, y, w, __rt.at(bw, 0)], [((x + w) - __rt.at(bw, 1)), y, __rt.at(bw, 1), h], [x, ((y + h) - __rt.at(bw, 2)), w, __rt.at(bw, 2)], [x, y, __rt.at(bw, 3), h]];
    for (let k = 0, __end60 = 4; k < __end60; k++) {
      __rt.guard();
      if (((__rt.at(bw, k) <= 0) || (__rt.at(bc, k) === ""))) {
        continue;
      }
      let s = __rt.at(sides, k);
      ctx.fillStyle = "#000";
      ctx.fillStyle = __rt.at(bc, k);
      let sty = op.bs[k];
      if (((sty === "dotted") || (sty === "dashed"))) {
        let step = ((sty === "dotted") ? (__rt.at(bw, k) * 2) : (__rt.at(bw, k) * 6));
        let along = ((k === 0) || (k === 2));
        let len = (along ? __rt.at(s, 2) : __rt.at(s, 3));
        let pos = 0;
        while ((pos < len)) {
          __rt.guard();
          let seg = Math.min((step / 2), (len - pos));
          if (along) {
            ctx.fillRect((__rt.at(s, 0) + pos), __rt.at(s, 1), seg, __rt.at(s, 3));
          } else {
            ctx.fillRect(__rt.at(s, 0), (__rt.at(s, 1) + pos), __rt.at(s, 2), seg);
          }
          pos += step;
        }
      } else {
        ctx.fillRect(__rt.at(s, 0), __rt.at(s, 1), __rt.at(s, 2), __rt.at(s, 3));
      }
    }
  }
  function hitAt(lay, x, y) {
    let hits = lay.hits;
    let i = (hits.length - 1);
    while ((i >= 0)) {
      __rt.guard();
      let h = __rt.at(hits, i);
      if (((((!__rt.eq(h.kind, "box") && (x >= h.x)) && (x <= (h.x + h.w))) && (y >= h.y)) && (y <= (h.y + h.h)))) {
        return h;
      }
      i -= 1;
    }
    return null;
  }
  function nodeAt(lay, x, y) {
    let ops = lay.ops;
    let i = (ops.length - 1);
    while ((i >= 0)) {
      __rt.guard();
      let o = __rt.at(ops, i);
      if (((!__rt.eq(o.nid, null) && (o.nid > 0)) && !__rt.eq(o.page, true))) {
        let top = (o.top ?? o.y);
        if (((((x >= o.x) && (x <= (o.x + o.w))) && (y >= top)) && (y <= (top + o.h)))) {
          return o.nid;
        }
      }
      i -= 1;
    }
    let hits = lay.hits;
    let j = (hits.length - 1);
    let best = 0;
    let bestArea = 1000000000000;
    while ((j >= 0)) {
      __rt.guard();
      let h = __rt.at(hits, j);
      if ((((((__rt.eq(h.kind, "box") && (x >= h.x)) && (x <= (h.x + h.w))) && (y >= h.y)) && (y <= (h.y + h.h))) && ((h.w * h.h) < bestArea))) {
        best = h.nid;
        bestArea = (h.w * h.h);
      }
      j -= 1;
    }
    return best;
  }
  function svzOf(doc, id) {
    let n = doc.node(id);
    while (!__rt.eq(n, null)) {
      __rt.guard();
      let s = sv(n.attrs["data-svz-id"]);
      if ((s !== "")) {
        return s;
      }
      n = n.parent;
    }
    return "";
  }
  function idBySvz(doc, sid) {
    if ((sid === "")) {
      return 0;
    }
    for (const d of __rt.iter(descendants(doc.root))) {
      __rt.guard();
      if (((d.tag !== "#text") && (sv(d.attrs["data-svz-id"]) === sid))) {
        return d.id;
      }
    }
    return 0;
  }
  function takeJsValues(doc) {
    for (const d of __rt.iter(descendants(doc.root))) {
      __rt.guard();
      if ((d.tag === "#text")) {
        continue;
      }
      let v = d.attrs["data-svz-value"];
      if (!__rt.eq(v, null)) {
        doc.values[__rt.str(d.id)] = v;
      }
      let c = d.attrs["data-svz-checked"];
      if (!__rt.eq(c, null)) {
        doc.checked[__rt.str(d.id)] = __rt.eq(c, "1");
      }
    }
  }
  function submitForm(doc, fromId) {
    let from = doc.node(fromId);
    if (__rt.eq(from, null)) {
      return null;
    }
    let form = (__rt.eq(from.tag, "form") ? from : null);
    if (__rt.eq(form, null)) {
      let fid = formOf(from);
      form = ((fid > 0) ? doc.node(fid) : null);
    }
    if (__rt.eq(form, null)) {
      return null;
    }
    let pairs = [];
    for (const el of __rt.iter(descendants(form))) {
      __rt.guard();
      let name = el.attr("name");
      if (((name === "") || el.hasAttr("disabled"))) {
        continue;
      }
      let key = __rt.str(el.id);
      if ((el.tag === "input")) {
        let ty = sv(el.attr("type")).toLowerCase();
        if ((((((ty === "submit") || (ty === "button")) || (ty === "reset")) || (ty === "image")) || (ty === "file"))) {
          if ((((el.id === fromId) && (ty !== "button")) && (ty !== "reset"))) {
            pairs.push([name, el.attr("value")]);
          }
          continue;
        }
        if (((ty === "checkbox") || (ty === "radio"))) {
          let onv = doc.checked[key];
          let checked = (!__rt.eq(onv, null) ? onv : el.hasAttr("checked"));
          if (checked) {
            pairs.push([name, (el.hasAttr("value") ? el.attr("value") : "on")]);
          }
          continue;
        }
        let v = doc.values[key];
        pairs.push([name, (!__rt.eq(v, null) ? v : el.attr("value"))]);
      } else if ((el.tag === "textarea")) {
        let v = doc.values[key];
        pairs.push([name, (!__rt.eq(v, null) ? v : el.textContent())]);
      } else if ((el.tag === "select")) {
        let v = doc.values[key];
        if (__rt.eq(v, null)) {
          let opts = options(el);
          let pick = (opts.find((o) => { return o.sel; }) ?? (((opts.length > 0) ? __rt.at(opts, 0) : null)));
          v = (!__rt.eq(pick, null) ? pick.v : "");
        }
        pairs.push([name, v]);
      } else if (((el.tag === "button") && (el.id === fromId))) {
        pairs.push([name, el.attr("value")]);
      }
    }
    let method = ((sv(form.attr("method")).toLowerCase() === "post") ? "post" : "get");
    let action = form.attr("action").trim();
    let target = (__rt.eq(action, "") ? doc.url : doc.resolve(action));
    let qs = [];
    for (const p of __rt.iter(pairs)) {
      __rt.guard();
      qs.push(((window.encodeURIComponent(p[0]) + "=") + String(window.encodeURIComponent(p[1])).replace(RegExp("%20", "g"), "+")));
    }
    let base = __rt.at(__rt.at(target.split("#"), 0).split("?"), 0);
    return ({"method": method, "url": ((method === "get") ? ((base + "?") + qs.join("&")) : target)});
  }
  function toggleCheck(doc, id) {
    let el = doc.node(id);
    if (__rt.eq(el, null)) {
      return;
    }
    let key = __rt.str(id);
    let onv = doc.checked[key];
    let checked = (!__rt.eq(onv, null) ? onv : el.hasAttr("checked"));
    if ((sv(el.attr("type")).toLowerCase() === "radio")) {
      let fid = formOf(el);
      let scope = ((fid > 0) ? doc.node(fid) : doc.root);
      for (const other of __rt.iter(descendants(scope))) {
        __rt.guard();
        if ((((other.tag === "input") && (sv(other.attr("type")).toLowerCase() === "radio")) && __rt.eq(other.attr("name"), el.attr("name")))) {
          doc.checked[__rt.str(other.id)] = false;
        }
      }
      doc.checked[key] = true;
    } else {
      doc.checked[key] = (!checked);
    }
  }
  function currentValue(doc, id) {
    let el = doc.node(id);
    if (__rt.eq(el, null)) {
      return "";
    }
    let v = doc.values[__rt.str(id)];
    if (!__rt.eq(v, null)) {
      return v;
    }
    if (__rt.eq(el.tag, "textarea")) {
      return el.textContent();
    }
    return el.attr("value");
  }
  function selectOptions(doc, id) {
    let el = doc.node(id);
    return (__rt.eq(el, null) ? [] : options(el));
  }
  window.SvizraEngine = ({"version": "1.0", "parse": (html, url) => { return parseHtml(html, url); }, "addStyle": (doc, text, href) => { let slot = doc.styles.find((s) => { return (__rt.eq(s.href, href) && __rt.eq(s.text, "")); }); if (!__rt.eq(slot, null)) {   slot.text = text; } else {   doc.styles.push(({"text": text, "base": href, "href": href, "order": doc.styles.length})); } doc.styled = false; }, "links": (doc) => { return doc.links; }, "layout": (doc, w, h, img) => { return layoutDoc(doc, w, h, img); }, "paint": (lay, ctx, sy, w, h, img) => { return paint(lay, ctx, sy, w, h, img); }, "hit": (lay, x, y) => { return hitAt(lay, x, y); }, "submit": (doc, id) => { return submitForm(doc, id); }, "toggle": (doc, id) => { return toggleCheck(doc, id); }, "value": (doc, id) => { return currentValue(doc, id); }, "setValue": (doc, id, v) => { doc.values[__rt.str(id)] = v; }, "options": (doc, id) => { return selectOptions(doc, id); }, "text": (doc) => { return doc.body.textContent(); }, "nodeAt": (lay, x, y) => { return nodeAt(lay, x, y); }, "svzOf": (doc, id) => { return svzOf(doc, id); }, "idBySvz": (doc, sid) => { return idBySvz(doc, sid); }, "takeJsValues": (doc) => { return takeJsValues(doc); }, "markJs": (doc) => { doc.root.attrs["data-svz-js"] = "1"; }, "widths": (n, cw) => { return [minW(n, cw), maxW(n, cw)]; }});
});
  })();
  var shell = (function () {
return (async function (__rt) {
"use strict";
  const self$ = __rt.self;
  let BRIDGE_V = "43838e2a69";
  let SV = window.SvizraEngine;
  let SERVER = "https://stick-hubs-server.stickmanx2015.workers.dev";
  let HOME = "svizra:home";
  let doc = null;
  let lay = null;
  let curUrl = "";
  let back = [];
  let fwd = [];
  let token = 0;
  let images = ({});
  let relayoutTimer = null;
  let painting = false;
  let jsOn = true;
  try {
    jsOn = !__rt.eq(window.localStorage.getItem("svizra-js"), "off");
  } catch (e) {
  }
  let frame = null;
  let frameUrl = "";
  let bridgeText = "";
  let cssCache = ({});
  let asks = ({});
  let askNo = 0;
  let pendingDom = null;
  let domTimer = null;
  let lastDomApply = 0;
  let LIBS = "https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://unpkg.com https://ajax.googleapis.com https://code.jquery.com";
  function el(id) {
    return document.getElementById(id);
  }
  let view = el("sv-view");
  let canvas = el("sv-canvas");
  let spacer = el("sv-spacer");
  let addr = el("sv-addr");
  let status = el("sv-status");
  let bar = el("sv-progress");
  let note = el("sv-note");
  let ctx = canvas.getContext("2d");
  function jsNew(cls, args) {
    return Reflect.construct(cls, args);
  }
  function esc(s) {
    let a = s;
    return a.replace(RegExp("&", "g"), "&amp;").replace(RegExp("<", "g"), "&lt;").replace(RegExp(">", "g"), "&gt;").replace(RegExp("\"", "g"), "&quot;");
  }
  function toUrl(text0) {
    let text = text0.trim();
    if ((text === "")) {
      return HOME;
    }
    if (text.startsWith("svizra:")) {
      return text;
    }
    let ta = text;
    if (!__rt.eq(ta.match(RegExp("^https?://", "i")), null)) {
      return text;
    }
    if (((!text.includes(" ")) && !__rt.eq(ta.match(RegExp("^[\\w-]+(\\.[\\w-]+)+(:\\d+)?(/.*)?$")), null))) {
      return ("https://" + text);
    }
    return ("svizra:search?q=" + window.encodeURIComponent(text));
  }
  function shownUrl(u) {
    if ((u === HOME)) {
      return "";
    }
    if (u.startsWith("svizra:search?q=")) {
      let ua = u;
      return window.decodeURIComponent(ua.slice(16).split("&")[0].replace(RegExp("\\+", "g"), " "));
    }
    return u;
  }
  function sameSite(u) {
    return u.startsWith((location.origin + "/"));
  }
  async function getPage(u) {
    if (sameSite(u)) {
      try {
        let r = (await fetch(u));
        if (((!r.ok) && __rt.eq(r.status, 404))) {
          return ({"error": "Svizra couldn't find this page.", "url": u});
        }
        let type = String((r.headers.get("content-type") ?? "")).toLowerCase();
        let kind = (type.includes("css") ? "css" : ((type.includes("json") ? "json" : ((type.includes("javascript") ? "js" : ((type.includes("text/plain") ? "text" : "html")))))));
        return ({"url": r.url, "kind": kind, "type": __rt.at(type.split(";"), 0).trim(), "status": r.status, "text": (await r.text())});
      } catch (e) {
        return ({"error": "Svizra couldn't reach this page.", "url": u});
      }
    }
    try {
      let r = (await fetch(((SERVER + "/svizra/get?url=") + window.encodeURIComponent(u))));
      if ((!r.ok)) {
        return ({"error": "Svizra's helper is busy. Try again in a minute.", "url": u});
      }
      return (await r.json());
    } catch (e) {
      return ({"error": "Svizra couldn't reach the internet. Check your connection.", "url": u});
    }
  }
  function withTimeout(p, ms) {
    return Promise.race([p, jsNew(Promise, [(ok) => { return setTimeout(() => { return ok(null); }, ms); }])]);
  }
  async function loadStyles(d, my, done) {
    let links = SV.links(d).filter((u) => { return (!done.includes(u)); }).slice(0, (20 - done.length));
    if ((links.length === 0)) {
      return;
    }
    for (const u of __rt.iter(links)) {
      await __rt.tick();
      done.push(u);
    }
    let jobs = [];
    for (const u of __rt.iter(links)) {
      await __rt.tick();
      jobs.push(withTimeout((await getPage(u)), 6000));
    }
    let got = (await Promise.all(jobs));
    if ((my !== token)) {
      return;
    }
    for (let i = 0, __end1 = links.length; i < __end1; i++) {
      await __rt.tick();
      let g = __rt.at(got, i);
      if (((!__rt.eq(g, null) && __rt.eq(g.kind, "css")) && !__rt.eq(g.text, null))) {
        cssCache[__rt.at(links, i)] = g.text;
        SV.addStyle(d, g.text, __rt.at(links, i));
      }
    }
  }
  function showProgress(busy) {
    bar.className = (busy ? "on" : "");
  }
  async function go(input) {
    (await navigate(toUrl(input), true, 0));
  }
  async function navigate(u, remember, scrollTo) {
    if ((remember && (curUrl !== ""))) {
      back.push(({"url": curUrl, "y": view.scrollTop}));
      fwd = [];
    }
    token += 1;
    let my = token;
    closeOverlays();
    stopScripts();
    addr.value = shownUrl(u);
    showProgress(true);
    note.hidden = true;
    let pg = null;
    if (u.startsWith("svizra:")) {
      pg = (await (await internal(u)));
    } else {
      pg = (await (await getPage(__rt.at(u.split("#"), 0))));
    }
    if ((my !== token)) {
      return;
    }
    if ((__rt.eq(pg.blocked, true) && __rt.eq(pg.unsafe, true))) {
      pg = ({"url": pg.url, "kind": "html", "text": page("Not for Svizra", "<div class=msg><h1>Svizra doesn't open this page</h1><p>This page isn't right for Stick Hubs, so Svizra won't show it. Try searching for something else.</p><p><a class=btn href=\"svizra:home\">Go home</a></p></div>"), "real": pg.url});
    } else if (__rt.eq(pg.blocked, true)) {
      pg = ({"url": pg.url, "kind": "html", "text": blockedPage(pg.url, (pg.host ?? "")), "real": pg.url});
    } else if (!__rt.eq(pg.error, null)) {
      pg = ({"url": (pg.url ?? u), "kind": "html", "text": errorPage((pg.url ?? u), pg.error), "real": (pg.url ?? u)});
    }
    let finalUrl = (pg.url ?? u);
    let text = (pg.text ?? "");
    if ((__rt.eq(pg.kind, "text") || __rt.eq(pg.kind, "css"))) {
      text = (("<pre>" + esc(text)) + "</pre>");
    }
    let d = SV.parse(text, (finalUrl.startsWith("svizra:") ? (location.origin + "/svizra/") : finalUrl));
    d.url = finalUrl;
    images = ({});
    let done = [];
    (await (await loadStyles(d, my, done)));
    if ((my !== token)) {
      return;
    }
    doc = d;
    curUrl = (pg.real ?? finalUrl);
    let hashIn = u.indexOf("#");
    if ((((hashIn >= 0) && (!curUrl.includes("#"))) && (!curUrl.startsWith("svizra:")))) {
      curUrl = (curUrl + u.slice(hashIn));
    }
    addr.value = shownUrl(curUrl);
    document.title = (((!__rt.eq(d.title, "") ? (d.title + " · ") : "")) + "Svizra");
    history.replaceState(null, "", ((curUrl === HOME) ? location.pathname : ((location.pathname + "?url=") + window.encodeURIComponent(curUrl))));
    relayout();
    (await (await loadStyles(d, my, done)));
    if (((my === token) && __rt.eq(doc, d))) {
      relayout();
    }
    showProgress(false);
    updateButtons();
    let hashAt = curUrl.indexOf("#");
    if ((scrollTo > 0)) {
      view.scrollTop = scrollTo;
    } else if ((hashAt >= 0)) {
      jumpTo(curUrl.slice((hashAt + 1)));
    } else {
      view.scrollTop = 0;
    }
    if (((!__rt.eq(lay, null) && lay.empty) && (!jsOn))) {
      showNote("This page is built with JavaScript, which is turned off in Svizra.");
    }
    paintNow();
    if ((((__rt.eq(pg.kind, "html") && __rt.eq(pg.real, null)) && (!curUrl.startsWith("svizra:"))) && (d.scripts > 0))) {
      (await startScripts((pg.text ?? ""), finalUrl));
    }
  }
  function jumpTo(id) {
    if (__rt.eq(lay, null)) {
      return;
    }
    let y = lay.anchors[window.decodeURIComponent(id)];
    if (!__rt.eq(y, null)) {
      view.scrollTop = Math.max(0, (y - 8));
    }
  }
  function showNote(t) {
    note.textContent = t;
    note.hidden = false;
  }
  function stopScripts() {
    if (!__rt.eq(frame, null)) {
      let f = frame;
      frame = null;
      f.remove();
    }
    if (!__rt.eq(domTimer, null)) {
      clearTimeout(domTimer);
      domTimer = null;
    }
    pendingDom = null;
    for (const k of __rt.iter(Object.keys(asks))) {
      __rt.guard();
      let r = asks[k];
      if (!__rt.eq(r, null)) {
        r(null);
      }
    }
    asks = ({});
  }
  async function startScripts(html, url) {
    stopScripts();
    if ((!jsOn)) {
      return;
    }
    if ((bridgeText === "")) {
      try {
        let r = (await fetch(("bridge.js?v=" + BRIDGE_V)));
        bridgeText = (await r.text());
      } catch (e) {
        return;
      }
    }
    if (((curUrl !== url) && (__rt.at(curUrl.split("#"), 0) !== __rt.at(url.split("#"), 0)))) {
      return;
    }
    let origin = jsNew(URL, [url]).origin;
    let csp = ((((((((("default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' " + origin) + " ") + LIBS) + "; style-src 'unsafe-inline' ") + origin) + " ") + LIBS) + "; img-src data: blob:; connect-src data: blob:; font-src 'none'; media-src 'none'; frame-src 'none'; object-src 'none'; worker-src 'none'; manifest-src 'none'; form-action 'none'; base-uri ") + origin);
    let top = (((((("<meta http-equiv=\"Content-Security-Policy\" content=\"" + csp) + "\"><base href=\"") + esc(url)) + "\"><script>") + bridgeText) + "</script>");
    let ha = html;
    let m = ha.match(RegExp("<head(\\s[^>]*)?>", "i"));
    let page = "";
    if (!__rt.eq(m, null)) {
      let at = (m.index + m[0].length);
      page = ((ha.slice(0, at) + top) + ha.slice(at));
    } else {
      let d = ha.match(RegExp("^\\s*<!doctype[^>]*>", "i"));
      let at = (!__rt.eq(d, null) ? d[0].length : 0);
      page = ((((ha.slice(0, at) + "<head>") + top) + "</head>") + ha.slice(at));
    }
    let f = document.createElement("iframe");
    f.setAttribute("sandbox", "allow-scripts");
    f.setAttribute("aria-hidden", "true");
    f.setAttribute("title", "Svizra script box");
    f.tabIndex = (-1);
    f.className = "sv-box";
    f.style.width = (__rt.str(view.clientWidth) + "px");
    f.style.height = (__rt.str(view.clientHeight) + "px");
    f.srcdoc = page;
    frame = f;
    frameUrl = url;
    document.body.appendChild(f);
  }
  function tellFrame(msg) {
    if (__rt.eq(frame, null)) {
      return;
    }
    try {
      frame.contentWindow.postMessage(msg, "*");
    } catch (e) {
    }
  }
  function askFrame(msg) {
    if (__rt.eq(frame, null)) {
      return Promise.resolve(null);
    }
    askNo += 1;
    let key = __rt.str(askNo);
    msg.ask = askNo;
    return jsNew(Promise, [(ok) => { asks[key] = ok; tellFrame(msg); setTimeout(() => { let r = asks[key]; if (!__rt.eq(r, null)) {   asks[key] = null;   r(null); } }, 1500); }]);
  }
  async function onMessage(ev) {
    if ((__rt.eq(frame, null) || !__rt.eq(ev.source, frame.contentWindow))) {
      return;
    }
    let m = ev.data;
    if (__rt.eq(m, null)) {
      return;
    }
    let kind = sv(m.svz);
    if ((kind === "dom")) {
      pendingDom = m;
      if (__rt.eq(domTimer, null)) {
        let wait = Math.max(0, (900 - ((window.performance.now() - lastDomApply))));
        domTimer = setTimeout(applyDom, wait);
      }
    } else if ((kind === "fetch")) {
      (await proxyFetch(m));
    } else if ((kind === "go")) {
      let u = sv(m.url);
      if ((u.startsWith("http:") || u.startsWith("https:"))) {
        (await navigate(u, true, 0));
      }
    } else if ((kind === "hash")) {
      let u = sv(m.url);
      let at = u.indexOf("#");
      if ((at >= 0)) {
        jumpTo(u.slice((at + 1)));
      }
    } else if ((kind === "alert")) {
      showNote(("This page says: " + sv(m.text).slice(0, 300)));
    } else if ((kind === "done")) {
      let key = sv(m.ask);
      let r = asks[key];
      if (!__rt.eq(r, null)) {
        asks[key] = null;
        r(m);
      }
    } else if ((kind === "log")) {
      window.console.log(sv(m.text));
    }
  }
  function sv(x) {
    return (__rt.eq(x, null) ? "" : String(x));
  }
  async function applyDom() {
    domTimer = null;
    let m = pendingDom;
    pendingDom = null;
    if ((__rt.eq(m, null) || __rt.eq(frame, null))) {
      return;
    }
    let html = sv(m.html);
    if ((html.length > 6000000)) {
      return;
    }
    let my = token;
    let d = SV.parse(html, frameUrl);
    d.url = curUrl;
    SV.markJs(d);
    let have = [];
    for (const u of __rt.iter(SV.links(d))) {
      await __rt.tick();
      let t = cssCache[u];
      if (!__rt.eq(t, null)) {
        SV.addStyle(d, t, u);
        have.push(u);
      }
    }
    let extra = (m.css ?? []);
    for (let i = 0, __end2 = Math.min(extra.length, 40); i < __end2; i++) {
      await __rt.tick();
      SV.addStyle(d, sv(__rt.at(extra, i)), ("svizra:script-style-" + __rt.str(i)));
    }
    SV.takeJsValues(d);
    doc = d;
    lastDomApply = window.performance.now();
    let title = sv(m.title);
    if ((title !== "")) {
      document.title = (title + " · Svizra");
    }
    relayout();
    if ((SV.links(d).length > have.length)) {
      (await (await loadStyles(d, my, have)));
      if (((my === token) && __rt.eq(doc, d))) {
        relayout();
      }
    }
  }
  function typeOf(g) {
    if ((!__rt.eq(g.type, null) && !__rt.eq(g.type, ""))) {
      return g.type;
    }
    let k = sv(g.kind);
    if ((k === "json")) {
      return "application/json";
    }
    if ((k === "js")) {
      return "text/javascript";
    }
    if ((k === "css")) {
      return "text/css";
    }
    if ((k === "text")) {
      return "text/plain";
    }
    return "text/html";
  }
  async function proxyFetch(m) {
    let u = sv(m.url);
    let f = frame;
    let id = m.id;
    if ((!((u.startsWith("http:") || u.startsWith("https:"))))) {
      tellFrame(({"svz": "fetched", "id": id, "ok": false, "status": 0, "text": "", "type": ""}));
      return;
    }
    let g = (await (await getPage(u)));
    if (!__rt.eq(frame, f)) {
      return;
    }
    let ok = (((!__rt.eq(g, null) && __rt.eq(g.error, null)) && !__rt.eq(g.blocked, true)) && !__rt.eq(g.text, null));
    tellFrame(({"svz": "fetched", "id": id, "ok": ok, "status": (ok ? ((g.status ?? 200)) : 0), "text": (ok ? g.text : ""), "type": (ok ? typeOf(g) : "")}));
  }
  function showJs() {
    let b = el("sv-js");
    b.setAttribute("aria-pressed", (jsOn ? "true" : "false"));
    b.title = (jsOn ? "JavaScript is on (click to turn it off)" : "JavaScript is off (click to turn it on)");
    b.className = (jsOn ? "sv-btn sv-js on" : "sv-btn sv-js");
  }
  async function toggleJs() {
    jsOn = (!jsOn);
    try {
      window.localStorage.setItem("svizra-js", (jsOn ? "on" : "off"));
    } catch (e) {
    }
    showJs();
    (await reload());
  }
  function imgSize(u) {
    if ((u === "")) {
      return [0, 0];
    }
    let e = images[u];
    if (__rt.eq(e, null)) {
      e = ({"state": 0, "img": null});
      images[u] = e;
      let im = jsNew(Image, []);
      im.referrerPolicy = "no-referrer";
      im.decoding = "async";
      im.onload = () => { e.state = 1; e.img = im; later(); };
      im.onerror = () => { e.state = 2; later(); };
      im.src = u;
      return null;
    }
    if (__rt.eq(e.state, 1)) {
      return [e.img.naturalWidth, e.img.naturalHeight];
    }
    if (__rt.eq(e.state, 2)) {
      return [0, 0];
    }
    return null;
  }
  function imgGet(u) {
    let e = images[u];
    if (__rt.eq(e, null)) {
      imgSize(u);
      return null;
    }
    return (__rt.eq(e.state, 1) ? e.img : null);
  }
  function later() {
    if (!__rt.eq(relayoutTimer, null)) {
      return;
    }
    relayoutTimer = setTimeout(() => { relayoutTimer = null; relayout(); }, 180);
  }
  function relayout() {
    if (__rt.eq(doc, null)) {
      return;
    }
    let w = view.clientWidth;
    let h = view.clientHeight;
    try {
      lay = SV.layout(doc, w, h, imgSize);
      window.__svLay = lay;
      window.__svDoc = doc;
    } catch (e) {
      window.console.error(e);
      showNote("Svizra had trouble with part of this page.");
      return;
    }
    spacer.style.height = (__rt.str(Math.max(0, Math.round((lay.height - view.clientHeight)))) + "px");
    if (!__rt.eq(frame, null)) {
      frame.style.width = (__rt.str(w) + "px");
      frame.style.height = (__rt.str(h) + "px");
    }
    paintNow();
  }
  function paintNow() {
    if (painting) {
      return;
    }
    painting = true;
    requestAnimationFrame(() => { painting = false; draw(); });
  }
  function draw() {
    let w = view.clientWidth;
    let h = view.clientHeight;
    let dpr = (window.devicePixelRatio ?? 1);
    let cw = Math.round((w * dpr));
    let ch = Math.round((h * dpr));
    if ((!__rt.eq(canvas.width, cw) || !__rt.eq(canvas.height, ch))) {
      canvas.width = cw;
      canvas.height = ch;
      canvas.style.width = (__rt.str(w) + "px");
      canvas.style.height = (__rt.str(h) + "px");
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (__rt.eq(lay, null)) {
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, w, h);
      return;
    }
    SV.paint(lay, ctx, view.scrollTop, w, h, imgGet);
  }
  function pageXY(ev) {
    let r = view.getBoundingClientRect();
    return [(ev.clientX - r.left), ((ev.clientY - r.top) + view.scrollTop)];
  }
  async function follow(href) {
    let ha = href;
    if (href.startsWith("svizra:open?url=")) {
      window.open(window.decodeURIComponent(ha.slice(16)), "_blank", "noopener");
      return;
    }
    if ((href.startsWith("mailto:") || href.startsWith("tel:"))) {
      showNote(("Svizra can't send emails or make calls. The address is: " + href.split(":").slice(1).join(":")));
      return;
    }
    let here = __rt.at(curUrl.split("#"), 0);
    let hashAt = href.indexOf("#");
    if (((hashAt >= 0) && (href.slice(0, hashAt) === here))) {
      curUrl = href;
      addr.value = href;
      jumpTo(href.slice((hashAt + 1)));
      return;
    }
    if ((!(((href.startsWith("http:") || href.startsWith("https:")) || href.startsWith("svizra:"))))) {
      showNote("Svizra can't open this kind of link.");
      return;
    }
    (await navigate(href, true, 0));
  }
  async function onClick(ev) {
    if (__rt.eq(lay, null)) {
      return;
    }
    let p = pageXY(ev);
    let h = SV.hit(lay, __rt.at(p, 0), __rt.at(p, 1));
    if (!__rt.eq(h, null)) {
      ev.preventDefault();
    }
    if ((!__rt.eq(frame, null) && !__rt.eq(doc, null))) {
      let nid = SV.nodeAt(lay, __rt.at(p, 0), __rt.at(p, 1));
      let sid = ((nid > 0) ? SV.svzOf(doc, nid) : "");
      if ((sid !== "")) {
        let boxClick = (!__rt.eq(h, null) && (((__rt.eq(h.kind, "input") || __rt.eq(h.kind, "select")) || __rt.eq(h.kind, "check"))));
        if (boxClick) {
          tellFrame(({"svz": "click", "id": sid, "x": __rt.at(p, 0), "y": (__rt.at(p, 1) - view.scrollTop)}));
        } else {
          let r = (await askFrame(({"svz": "click", "id": sid, "x": __rt.at(p, 0), "y": (__rt.at(p, 1) - view.scrollTop)})));
          if (((!__rt.eq(r, null) && __rt.eq(r.prevented, true)) && (((__rt.eq(h, null) || __rt.eq(h.kind, "link")) || __rt.eq(h.kind, "button"))))) {
            return;
          }
        }
      }
    }
    if (__rt.eq(h, null)) {
      return;
    }
    if (__rt.eq(h.kind, "link")) {
      (await follow(h.href));
    }
    if (__rt.eq(h.kind, "check")) {
      SV.toggle(doc, h.id);
      relayout();
    }
    if ((__rt.eq(h.kind, "button") && __rt.eq(h.submit, true))) {
      (await submit(h.id));
    }
    if (__rt.eq(h.kind, "input")) {
      typeBox(h);
    }
    if (__rt.eq(h.kind, "select")) {
      pickBox(h);
    }
  }
  async function submit(id) {
    let r = SV.submit(doc, id);
    if (__rt.eq(r, null)) {
      return;
    }
    if (__rt.eq(r.method, "get")) {
      (await navigate(r.url, true, 0));
    } else {
      showNote("Svizra can't send this kind of form yet.");
    }
  }
  let overlay = null;
  function closeOverlays() {
    if (!__rt.eq(overlay, null)) {
      let o = overlay;
      overlay = null;
      o.remove();
    }
  }
  let typing = null;
  async function onTypeKey(ev) {
    let h = typing;
    if ((__rt.eq(h, null) || __rt.eq(overlay, null))) {
      return;
    }
    if ((__rt.eq(ev.key, "Enter") && (!h.multi))) {
      ev.preventDefault();
      let id = typingId();
      SV.setValue(doc, id, overlay.value);
      closeOverlays();
      if ((!__rt.eq(frame, null) && !__rt.eq(h.sid, ""))) {
        askFrame(({"svz": "key", "id": h.sid, "key": "Enter"}));
        let r = (await askFrame(({"svz": "submit", "id": h.sid})));
        if ((!__rt.eq(r, null) && __rt.eq(r.prevented, true))) {
          return;
        }
      }
      (await submit(typingId()));
    }
    if (__rt.eq(ev.key, "Escape")) {
      closeOverlays();
      relayout();
    }
  }
  function typingId() {
    let h = typing;
    if (__rt.eq(h, null)) {
      return 0;
    }
    if ((!__rt.eq(h.sid, null) && !__rt.eq(h.sid, ""))) {
      let nid = SV.idBySvz(doc, h.sid);
      if ((nid > 0)) {
        return nid;
      }
    }
    return h.id;
  }
  function onTypeInput() {
    let h = typing;
    if ((__rt.eq(h, null) || __rt.eq(overlay, null))) {
      return;
    }
    SV.setValue(doc, typingId(), overlay.value);
    if ((!__rt.eq(frame, null) && !__rt.eq(h.sid, ""))) {
      tellFrame(({"svz": "input", "id": h.sid, "value": overlay.value}));
    }
  }
  function typeBox(h) {
    closeOverlays();
    let box = document.createElement((h.multi ? "textarea" : "input"));
    box.className = "sv-type";
    if ((!h.multi)) {
      box.type = (__rt.eq(h.type, "password") ? "password" : "text");
    }
    box.value = SV.value(doc, h.id);
    box.style.left = (__rt.str(h.x) + "px");
    box.style.top = (__rt.str(h.y) + "px");
    box.style.width = (__rt.str(h.w) + "px");
    box.style.height = (__rt.str(h.h) + "px");
    box.style.font = h.font;
    overlay = box;
    el("sv-pageui").appendChild(box);
    box.focus();
    typing = Object.assign(({}), h);
    typing.sid = (!__rt.eq(frame, null) ? SV.svzOf(doc, h.id) : "");
    box.addEventListener("input", onTypeInput);
    box.addEventListener("keydown", onTypeKey);
    box.addEventListener("blur", () => { if (__rt.eq(overlay, box)) {   closeOverlays();   relayout(); } });
  }
  function pickBox(h) {
    closeOverlays();
    let sel = document.createElement("select");
    sel.className = "sv-type";
    let cur = SV.value(doc, h.id);
    for (const o of __rt.iter(SV.options(doc, h.id))) {
      __rt.guard();
      let opt = document.createElement("option");
      opt.value = o.v;
      opt.textContent = o.t;
      if ((__rt.eq(o.v, cur) || ((__rt.eq(cur, "") && o.sel)))) {
        opt.selected = true;
      }
      sel.appendChild(opt);
    }
    sel.style.left = (__rt.str(h.x) + "px");
    sel.style.top = (__rt.str(h.y) + "px");
    sel.style.width = (__rt.str(h.w) + "px");
    sel.style.height = (__rt.str(h.h) + "px");
    overlay = sel;
    el("sv-pageui").appendChild(sel);
    sel.focus();
    try {
      sel.showPicker();
    } catch (e) {
    }
    let sid = (!__rt.eq(frame, null) ? SV.svzOf(doc, h.id) : "");
    sel.addEventListener("change", () => { SV.setValue(doc, h.id, sel.value); if ((sid !== "")) {   tellFrame(({"svz": "input", "id": sid, "value": sel.value})); } closeOverlays(); relayout(); });
    sel.addEventListener("blur", () => { if (__rt.eq(overlay, sel)) {   closeOverlays(); } });
  }
  function onMove(ev) {
    if (__rt.eq(lay, null)) {
      return;
    }
    let p = pageXY(ev);
    let h = SV.hit(lay, __rt.at(p, 0), __rt.at(p, 1));
    let cur = "default";
    if (!__rt.eq(h, null)) {
      cur = (__rt.eq(h.kind, "input") ? "text" : "pointer");
    }
    view.style.cursor = cur;
    if ((!__rt.eq(h, null) && __rt.eq(h.kind, "link"))) {
      status.textContent = (h.href.startsWith("svizra:open?url=") ? window.decodeURIComponent(h.href.slice(16)) : h.href);
      status.hidden = false;
    } else {
      status.hidden = true;
    }
  }
  async function goBack() {
    if ((back.length === 0)) {
      return;
    }
    let e = back.pop();
    fwd.push(({"url": curUrl, "y": view.scrollTop}));
    (await navigate(e.url, false, e.y));
  }
  async function goForward() {
    if ((fwd.length === 0)) {
      return;
    }
    let e = fwd.pop();
    back.push(({"url": curUrl, "y": view.scrollTop}));
    (await navigate(e.url, false, e.y));
  }
  async function reload() {
    (await navigate(((curUrl === "") ? HOME : curUrl), false, view.scrollTop));
  }
  function updateButtons() {
    el("sv-back").disabled = (back.length === 0);
    el("sv-fwd").disabled = (fwd.length === 0);
  }
  let PAGE_CSS = ["body { margin: 0; font-family: system-ui, \"Segoe UI\", Arial, sans-serif; color: #1d1d1f; background: #f6f5f2 }", "a { color: #b3261e; text-decoration: none }", ".wrap { max-width: 760px; margin: 0 auto; padding: 48px 24px }", ".logo { font-size: 44px; font-weight: 800; color: #1d1d1f; letter-spacing: -1px; text-align: center; margin: 24px 0 4px }", ".logo span { color: #d52b1e }", ".by { text-align: center; color: #6b6b6b; margin: 0 0 28px; font-size: 15px }", ".find { display: flex; gap: 8px; margin: 0 auto 36px; max-width: 560px }", ".find input { flex: 1; font-size: 17px; padding: 12px 16px; border: 2px solid #d8d4cc; border-radius: 26px; background: #fff }", ".find button { font-size: 16px; padding: 10px 20px; border: 0; border-radius: 26px; background: #d52b1e; color: #fff; font-weight: 700 }", ".tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 12px }", ".tile { display: block; background: #fff; border: 1px solid #e4e0d8; border-radius: 12px; padding: 14px 16px; color: #1d1d1f }", ".tile b { display: block; font-size: 16px; margin-bottom: 2px }", ".tile small { color: #6b6b6b; font-size: 13px }", "h2 { font-size: 15px; color: #6b6b6b; font-weight: 600; margin: 0 0 12px }", ".foot { margin-top: 40px; color: #6b6b6b; font-size: 13px; text-align: center; line-height: 1.6 }", ".res { background: #fff; border: 1px solid #e4e0d8; border-radius: 12px; padding: 14px 18px; margin: 0 0 10px }", ".res a { font-size: 18px; font-weight: 600 }", ".res .u { color: #2e7d32; font-size: 13px; margin: 2px 0 6px }", ".res p { margin: 0; color: #3d3d3d; line-height: 1.5; font-size: 14px }", ".msg { background: #fff; border: 1px solid #e4e0d8; border-radius: 14px; padding: 28px }", ".msg h1 { font-size: 24px; margin: 0 0 10px }", ".msg p { line-height: 1.6; margin: 0 0 12px; color: #3d3d3d }", ".btn { display: inline-block; background: #d52b1e; color: #fff; border-radius: 20px; padding: 8px 18px; font-weight: 700 }", ".small { font-size: 14px; color: #6b6b6b }"].join("\n");
  function page(title, body) {
    return (((((("<!doctype html><html><head><title>" + esc(title)) + "</title><style>") + PAGE_CSS) + "</style></head><body><div class=wrap>") + body) + "</div></body></html>");
  }
  let TILES = [["https://stick-hubs.github.io/", "Stick Hubs", "Games and more"], ["https://en.wikipedia.org/wiki/Main_Page", "Wikipedia", "The free encyclopedia"], ["https://spaceplace.nasa.gov/", "NASA Space Place", "Space for kids"], ["https://www.ducksters.com/", "Ducksters", "History and science"], ["https://www.mathsisfun.com/", "Maths is Fun", "Maths made easy"], ["https://www.bbc.co.uk/bitesize", "BBC Bitesize", "Learning help"], ["https://developer.mozilla.org/en-US/", "MDN", "Learn to make websites"], ["https://www.gutenberg.org/", "Project Gutenberg", "Free books"]];
  function homePage() {
    let tiles = [];
    for (const t of __rt.iter(TILES)) {
      __rt.guard();
      tiles.push((((((("<a class=tile href=\"" + __rt.at(t, 0)) + "\"><b>") + __rt.at(t, 1)) + "</b><small>") + __rt.at(t, 2)) + "</small></a>"));
    }
    return page("Home", ((((("<p class=logo>Sviz<span>ra</span></p><p class=by>by Helvetic Software</p>" + "<form class=find action=\"svizra:search\"><input name=q placeholder=\"Search with Swiss\"><button>Search</button></form>") + "<h2>Good places to start</h2><div class=tiles>") + tiles.join("")) + "</div>") + "<p class=foot>Svizra draws every page itself. It's written in Helvetic Script.<br>It opens Stick Hubs, Wikipedia and the websites Swiss trusts. <a href=\"svizra:about\">About Svizra</a></p>"));
  }
  async function searchPage(q) {
    let body = (("<form class=find action=\"svizra:search\"><input name=q value=\"" + esc(q)) + "\"><button>Search</button></form>");
    if ((q.trim() === "")) {
      return page("Search", body);
    }
    try {
      let r = (await fetch(((SERVER + "/swiss/search?q=") + window.encodeURIComponent(q))));
      let d = (await r.json());
      let list = (d.results ?? []);
      if ((list.length === 0)) {
        return page(q, (body + "<div class=msg><h1>Nothing found</h1><p>Swiss hasn't read a page about this yet. Try other words.</p></div>"));
      }
      let out = [];
      for (const res of __rt.iter(list)) {
        await __rt.tick();
        let snip = String(((res.snip ?? res.description) ?? ""));
        let clean = snip.replace(RegExp("[\\u0001\\u0002]", "g"), "");
        out.push((((((((("<div class=res><a href=\"" + esc(res.url)) + "\">") + esc((res.title ?? res.url))) + "</a><div class=u>") + esc(res.url)) + "</div><p>") + esc(clean)) + "</p></div>"));
      }
      return page((q + " - Search"), (body + out.join("")));
    } catch (e) {
      return page("Search", (body + "<div class=msg><h1>Swiss didn't answer</h1><p>Check your connection and try again.</p></div>"));
    }
  }
  function blockedPage(u, host) {
    return page("Not on the list", (((((((((("<div class=msg><h1>Svizra can't open this website yet</h1>" + "<p>To keep everyone safe, Svizra only opens Stick Hubs, Wikipedia and the websites that Swiss trusts. <b>") + esc(host)) + "</b> isn't one of them yet.</p>") + "<p>You can suggest it in Swiss, and the owner can add it.</p>") + "<p><a class=btn href=\"svizra:open?url=") + window.encodeURIComponent((location.origin + "/swiss/"))) + "\">Open Swiss</a></p>") + "<p class=small>") + esc(u)) + "</p></div>"));
  }
  function errorPage(u, why) {
    return page("Couldn't open", (((("<div class=msg><h1>Svizra couldn't open this page</h1><p>" + esc(why)) + "</p><p class=small>") + esc(u)) + "</p></div>"));
  }
  function aboutPage() {
    return page("About Svizra", (((((((((("<p class=logo>Sviz<span>ra</span></p><p class=by>Version " + SV.version) + " · by Helvetic Software</p>") + "<div class=msg><h1>A web engine made by Stick Hubs</h1>") + "<p>Svizra reads each web page's HTML and CSS and draws it all by itself: the words, boxes, colours and pictures. It doesn't use Chromium to draw the page. The engine is written in <b>Helvetic Script</b>.</p>") + "<p>What it can do: text, links, headings, lists, tables, pictures, flex boxes and grids, colours, fonts, icons and forms like search boxes.</p>") + "<p><b>JavaScript:</b> a page's scripts run in a locked, invisible script box that can't reach Stick Hubs, your sign-in or other websites' scripts. Svizra passes on your clicks and typing, and draws whatever the scripts change. The JS button turns it off.</p>") + "<p>Not yet: videos, and websites that aren't on Swiss's safe list.</p>") + "<p><a href=\"svizra:open?url=") + window.encodeURIComponent("https://github.com/stick-hubs/stick-hubs.github.io/tree/main/svizra/src")) + "\">See Svizra's Helvetic Script code</a></p></div>"));
  }
  async function internal(u) {
    let ua = u;
    let name = ua.slice(7).split("?")[0];
    let q = "";
    let qi = u.indexOf("?q=");
    if ((qi >= 0)) {
      q = window.decodeURIComponent(ua.slice((qi + 3)).split("&")[0].replace(RegExp("\\+", "g"), " "));
    }
    if ((name === "search")) {
      return ({"url": u, "kind": "html", "text": (await (await searchPage(q)))});
    }
    if ((name === "about")) {
      return ({"url": u, "kind": "html", "text": aboutPage()});
    }
    return ({"url": HOME, "kind": "html", "text": homePage()});
  }
  async function onGo(ev) {
    ev.preventDefault();
    addr.blur();
    (await go(addr.value));
  }
  async function onHome() {
    (await navigate(HOME, true, 0));
  }
  window.addEventListener("message", onMessage);
  el("sv-js").addEventListener("click", toggleJs);
  showJs();
  el("sv-form").addEventListener("submit", onGo);
  el("sv-back").addEventListener("click", goBack);
  el("sv-fwd").addEventListener("click", goForward);
  el("sv-reload").addEventListener("click", reload);
  el("sv-home").addEventListener("click", onHome);
  addr.addEventListener("focus", () => { return addr.select(); });
  view.addEventListener("scroll", () => { paintNow(); });
  view.addEventListener("click", onClick);
  view.addEventListener("mousemove", (ev) => { return onMove(ev); });
  view.addEventListener("mouseleave", () => { status.hidden = true; });
  note.addEventListener("click", () => { note.hidden = true; });
  async function onKeys(ev) {
    let k = ev.key;
    if ((((ev.ctrlKey || ev.metaKey)) && (k.toLowerCase() === "l"))) {
      ev.preventDefault();
      addr.focus();
    }
    if (((k === "F5") || ((((ev.ctrlKey || ev.metaKey)) && (k.toLowerCase() === "r"))))) {
      ev.preventDefault();
      (await reload());
    }
    if ((ev.altKey && (k === "ArrowLeft"))) {
      (await goBack());
    }
    if ((ev.altKey && (k === "ArrowRight"))) {
      (await goForward());
    }
  }
  window.addEventListener("keydown", onKeys);
  let ro = jsNew(ResizeObserver, [() => { if (!__rt.eq(relayoutTimer, null)) {   clearTimeout(relayoutTimer); } relayoutTimer = setTimeout(() => { relayoutTimer = null; relayout(); }, 120); }]);
  ro.observe(view);
  let start = jsNew(URL, [location.href]).searchParams.get("url");
  (await navigate(((!__rt.eq(start, null) && !__rt.eq(start, "")) ? toUrl(start) : HOME), false, 0));
});
  })();
  engine(rt).then(function () { return shell(rt); }).catch(function (e) {
    console.error(e);
    var p = document.getElementById('sv-note');
    if (p) { p.textContent = 'Svizra couldn\'t start: ' + (e && e.message); p.hidden = false; }
  });
})();
