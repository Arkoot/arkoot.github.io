// A very small DOM, just enough to run the site's own tool scripts outside a browser.
// It has no network access and no storage. Only code from tools/*.html is ever run with it.
const VOID = new Set('area base br col embed hr img input link meta source track wbr'.split(' '));
const RAW = new Set(['script', 'style', 'textarea', 'title']);
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', copy: '©', times: '×', divide: '÷', minus: '−', ndash: '–', mdash: '—', hellip: '…', rarr: '→', larr: '←', uarr: '↑', darr: '↓', deg: '°', middot: '·', bull: '•', pound: '£', euro: '€', plusmn: '±', le: '≤', ge: '≥', ne: '≠', sup2: '²', sup3: '³', laquo: '«', raquo: '»', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', radic: '√', pi: 'π', sigma: 'σ', mu: 'μ', infin: '∞', asymp: '≈', check: '✓', zwnj: '\u200c', shy: '\u00ad' };
export const decode = s => s.includes('&') ? s.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (m, e) => {
  if (e[0] === '#') { const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '\ufffd'; }
  return ENT[e] ?? m;
}) : s;
const escT = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\u00a0/g, '&nbsp;');
const escA = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/\u00a0/g, '&nbsp;');
const camel = s => s.replace(/-([a-z])/g, (m, c) => c.toUpperCase());
const kebab = s => s.replace(/[A-Z]/g, c => '-' + c.toLowerCase());

export class Event {
  constructor(type, o = {}) { Object.assign(this, o); this.type = type; this.bubbles = !!o.bubbles; this.defaultPrevented = false; this.target = null; }
  preventDefault() { this.defaultPrevented = true; }
  stopPropagation() { this._stop = true; }
  stopImmediatePropagation() { this._stop = this._now = true; }
}
class Target {
  constructor() { this._on = {}; }
  addEventListener(t, f) { if (f) { const l = this._on[t] ||= []; if (!l.includes(f)) l.push(f); } }
  removeEventListener(t, f) { this._on[t] = (this._on[t] || []).filter(x => x !== f); }
  dispatchEvent(e) {
    e.target ||= this;
    for (let n = this; n; n = e.bubbles ? n.parentNode : null) {
      e.currentTarget = n;
      const own = n['on' + e.type];
      if (typeof own === 'function') own.call(n, e);
      for (const f of (n._on[e.type] || []).slice()) { if (e._now) break; typeof f === 'function' ? f.call(n, e) : f.handleEvent(e); }
      if (e._stop) break;
    }
    return !e.defaultPrevented;
  }
}
class Node extends Target {
  constructor(doc) { super(); this.ownerDocument = doc; this.childNodes = []; this.parentNode = null; }
  get parentElement() { return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null; }
  get firstChild() { return this.childNodes[0] || null; }
  get lastChild() { return this.childNodes[this.childNodes.length - 1] || null; }
  _sib(d) { const p = this.parentNode; return p ? p.childNodes[p.childNodes.indexOf(this) + d] || null : null; }
  get nextSibling() { return this._sib(1); }
  get previousSibling() { return this._sib(-1); }
  get children() { return this.childNodes.filter(n => n.nodeType === 1); }
  get childElementCount() { return this.children.length; }
  get firstElementChild() { return this.children[0] || null; }
  get lastElementChild() { return this.children.at(-1) || null; }
  get nextElementSibling() { let n = this; while ((n = n.nextSibling)) if (n.nodeType === 1) return n; return null; }
  get previousElementSibling() { let n = this; while ((n = n.previousSibling)) if (n.nodeType === 1) return n; return null; }
  hasChildNodes() { return this.childNodes.length > 0; }
  contains(n) { for (; n; n = n.parentNode) if (n === this) return true; return false; }
  get isConnected() { return this.ownerDocument ? this.ownerDocument.contains(this) : false; }
  insertBefore(n, ref) {
    if (n.nodeType === 11) { for (const c of n.childNodes.slice()) this.insertBefore(c, ref); return n; }
    if (n.parentNode) n.parentNode.removeChild(n);
    const i = ref ? this.childNodes.indexOf(ref) : -1;
    i < 0 ? this.childNodes.push(n) : this.childNodes.splice(i, 0, n);
    n.parentNode = this;
    return n;
  }
  appendChild(n) { return this.insertBefore(n, null); }
  removeChild(n) { const i = this.childNodes.indexOf(n); if (i >= 0) { this.childNodes.splice(i, 1); n.parentNode = null; } return n; }
  replaceChild(a, b) { this.insertBefore(a, b); this.removeChild(b); return b; }
  _n(x) { return x instanceof Node ? x : new Text(this.ownerDocument, String(x)); }
  append(...a) { for (const x of a) this.appendChild(this._n(x)); }
  prepend(...a) { const f = this.firstChild; for (const x of a) this.insertBefore(this._n(x), f); }
  replaceChildren(...a) { for (const c of this.childNodes) c.parentNode = null; this.childNodes = []; this.append(...a); }
  before(...a) { for (const x of a) this.parentNode.insertBefore(this._n(x), this); }
  after(...a) { const s = this.nextSibling; for (const x of a) this.parentNode.insertBefore(this._n(x), s); }
  replaceWith(...a) { const p = this.parentNode, s = this.nextSibling; this.remove(); for (const x of a) p.insertBefore(this._n(x), s); }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); }
  get textContent() { let s = ''; for (const c of this.childNodes) s += c.textContent; return s; }
  set textContent(v) { this.replaceChildren(); if (v !== null && v !== undefined && String(v) !== '') this.appendChild(new Text(this.ownerDocument, String(v))); }
  get innerText() { return this.textContent; }
  set innerText(v) { this.textContent = v; }
  *walk() { for (const c of this.childNodes) if (c.nodeType === 1) { yield c; yield* c.walk(); } }
  querySelectorAll(sel) { const m = compile(sel), r = []; for (const e of this.walk()) if (m(e)) r.push(e); r.item = i => r[i] || null; return r; }
  querySelector(sel) { const m = compile(sel); for (const e of this.walk()) if (m(e)) return e; return null; }
  getElementsByTagName(t) { return this.querySelectorAll(t); }
  getElementsByClassName(c) { return this.querySelectorAll('.' + c.trim().split(/\s+/).join('.')); }
}
class Text extends Node {
  constructor(doc, t) { super(doc); this.nodeType = 3; this.nodeName = '#text'; this.data = t; }
  get textContent() { return this.data; } set textContent(v) { this.data = String(v); }
  get nodeValue() { return this.data; } set nodeValue(v) { this.data = String(v); }
  cloneNode() { return new Text(this.ownerDocument, this.data); }
}
class Fragment extends Node { constructor(doc) { super(doc); this.nodeType = 11; this.nodeName = '#document-fragment'; } }

const cache = new Map();
function compile(sel) {
  let f = cache.get(sel);
  if (!f) { const alts = splitTop(sel, ',').map(one); f = e => alts.some(a => a(e)); cache.set(sel, f); }
  return f;
}
function splitTop(s, ch) {
  const r = []; let d = 0, q = '', cur = '';
  for (const c of s) { if (q) { if (c === q) q = ''; } else if (c === '"' || c === "'") q = c; else if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--; if (c === ch && !d && !q) { r.push(cur); cur = ''; } else cur += c; }
  r.push(cur); return r.map(x => x.trim());
}
function one(sel) {
  const parts = []; let comb = ' ';
  const re = /\s*([>+~])\s*|\s+|((?:[^\s>+~[\]():]|\[[^\]]*\]|:[a-z-]+(?:\([^)]*\))?)+)/gy; let m; re.lastIndex = 0;
  while (re.lastIndex < sel.length && (m = re.exec(sel))) { if (m[2]) { parts.push([comb, simple(m[2])]); comb = ' '; } else comb = m[1] || (parts.length ? comb : ' '); }
  const at = (e, i) => {
    if (!parts[i][1](e)) return false; if (!i) return true;
    const c = parts[i][0];
    if (c === '>') return !!e.parentElement && at(e.parentElement, i - 1);
    if (c === '+') { const p = e.previousElementSibling; return !!p && at(p, i - 1); }
    if (c === '~') { for (let p = e.previousElementSibling; p; p = p.previousElementSibling) if (at(p, i - 1)) return true; return false; }
    for (let p = e.parentElement; p; p = p.parentElement) if (at(p, i - 1)) return true;
    return false;
  };
  return e => at(e, parts.length - 1);
}
function simple(s) {
  const t = []; const re = /^([a-z][\w-]*|\*)|#([\w-]+)|\.([\w-]+)|\[\s*([\w-]+)\s*(?:([~^$*|]?=)\s*(?:"([^"]*)"|'([^']*)'|([^\]]*)))?\s*\]|:([a-z-]+)(?:\(([^)]*)\))?/gi; let m;
  while ((m = re.exec(s))) {
    const [, tag, id, cls, at, op, a, b, c, ps, arg] = m;
    if (tag) { if (tag !== '*') t.push(e => e.localName === tag.toLowerCase()); }
    else if (id) t.push(e => e.id === id);
    else if (cls) t.push(e => e.classList.contains(cls));
    else if (at) { const v = a ?? b ?? c; t.push(e => { const x = e.getAttribute(at); if (x === null) return false; if (!op) return true; return op === '=' ? x === v : op === '^=' ? x.startsWith(v) : op === '$=' ? x.endsWith(v) : op === '*=' ? x.includes(v) : op === '~=' ? x.split(/\s+/).includes(v) : x === v || x.startsWith(v + '-'); }); }
    else if (ps === 'checked') t.push(e => !!e.checked || (e.localName === 'option' && e.selected));
    else if (ps === 'disabled') t.push(e => e.disabled);
    else if (ps === 'not') { const n = compile(arg); t.push(e => !n(e)); }
    else if (ps === 'first-child') t.push(e => !e.previousElementSibling);
    else if (ps === 'last-child') t.push(e => !e.nextElementSibling);
    else if (ps === 'nth-child') t.push(e => e.parentNode.children.indexOf(e) + 1 === Number(arg));
    else t.push(() => false);
  }
  return e => t.every(f => f(e));
}

function makeStyle(el) {
  const v = {};
  const api = {
    setProperty(k, x) { v[camel(k)] = String(x); }, getPropertyValue(k) { return v[camel(k)] || ''; }, removeProperty(k) { delete v[camel(k)]; }
  };
  const css = s => { for (const k in v) delete v[k]; for (const d of splitTop(String(s), ';')) { const i = d.indexOf(':'); if (i > 0) v[camel(d.slice(0, i).trim())] = d.slice(i + 1).trim(); } };
  css(el._a.style || '');
  return new Proxy(v, {
    get: (o, k) => k === 'cssText' ? Object.entries(v).map(([a, b]) => kebab(a) + ': ' + b + ';').join(' ') : k in api ? api[k] : o[k] ?? '',
    set: (o, k, x) => { if (k === 'cssText') css(x); else o[k] = String(x); return true; }
  });
}
const REFLECT = ['id', 'title', 'name', 'type', 'href', 'src', 'placeholder', 'min', 'max', 'step', 'lang', 'dir', 'alt', 'download', 'role', 'scope', 'target', 'rel', 'accept'];
const SIZE = { width: 300, height: 150 };
const FLAGS = ['disabled', 'hidden', 'multiple', 'required', 'open', 'readOnly'];
class Element extends Node {
  constructor(doc, tag, attrs) { super(doc); this.nodeType = 1; this.localName = tag.toLowerCase(); this._a = attrs || {}; this.scrollTop = this.scrollHeight = this.clientWidth = this.clientHeight = this.offsetWidth = this.offsetHeight = 0; }
  get tagName() { return this.localName.toUpperCase(); }
  get nodeName() { return this.tagName; }
  get attributes() { return Object.entries(this._a).map(([name, value]) => ({ name, value })); }
  getAttribute(k) { k = k.toLowerCase(); return Object.hasOwn(this._a, k) ? this._a[k] : null; }
  setAttribute(k, v) { k = k.toLowerCase(); this._a[k] = String(v); if (k === 'style') this._st = null; }
  removeAttribute(k) { delete this._a[k.toLowerCase()]; }
  hasAttribute(k) { return Object.hasOwn(this._a, k.toLowerCase()); }
  toggleAttribute(k, on = !this.hasAttribute(k)) { on ? this.setAttribute(k, '') : this.removeAttribute(k); return on; }
  get style() { return this._st ||= makeStyle(this); } set style(v) { this.style.cssText = v; }
  get className() { return this._a.class || ''; } set className(v) { this._a.class = String(v); }
  get classList() {
    const e = this, get = () => e.className.split(/\s+/).filter(Boolean), put = l => { e.className = [...new Set(l)].join(' '); };
    return { contains: c => get().includes(c), add: (...c) => put([...get(), ...c]), remove: (...c) => put(get().filter(x => !c.includes(x))), toggle: (c, on = !get().includes(c)) => { put(on ? [...get(), c] : get().filter(x => x !== c)); return on; } };
  }
  get dataset() { const e = this; return new Proxy({}, { get: (o, k) => typeof k === 'string' ? e.getAttribute('data-' + kebab(k)) ?? undefined : undefined, set: (o, k, v) => { e.setAttribute('data-' + kebab(k), v); return true; } }); }
  get htmlFor() { return this._a.for || ''; } set htmlFor(v) { this._a.for = String(v); }
  matches(s) { return compile(s)(this); }
  closest(s) { const m = compile(s); for (let n = this; n && n.nodeType === 1; n = n.parentNode) if (m(n)) return n; return null; }
  get innerHTML() { return this.childNodes.map(ser).join(''); }
  set innerHTML(h) { this.replaceChildren(); parseInto(this, String(h), this.ownerDocument); }
  get outerHTML() { return ser(this); }
  insertAdjacentHTML(pos, h) { const f = new Fragment(this.ownerDocument); parseInto(f, h, this.ownerDocument); pos === 'beforeend' ? this.appendChild(f) : pos === 'afterbegin' ? this.insertBefore(f, this.firstChild) : pos === 'beforebegin' ? this.parentNode.insertBefore(f, this) : this.after(...f.childNodes.slice()); }
  cloneNode(deep) { const e = new Element(this.ownerDocument, this.localName, { ...this._a }); if (deep) for (const c of this.childNodes) e.appendChild(c.cloneNode(true)); return e; }
  // --- form controls
  get options() { return this.localName === 'select' ? this.querySelectorAll('option') : undefined; }
  get selected() { return this === this.closest('select')?._sel(); }
  set selected(v) { const s = this.closest('select'); if (v && s) s._cur = this; else if (!s && v) this._a.selected = ''; }
  _sel() { const o = this.options; if (this._cur && o.includes(this._cur)) return this._cur; if (this._cur === null) return null; return o.find(x => x.hasAttribute('selected')) || o.find(x => !x.disabled) || null; }
  get selectedIndex() { return this.options.indexOf(this._sel()); } set selectedIndex(i) { this._cur = this.options[i] || null; }
  get selectedOptions() { const s = this._sel(); return s ? [s] : []; }
  add(o) { this.appendChild(o); }
  get length() { return this.localName === 'select' ? this.options.length : undefined; }
  get text() { return this.textContent.trim(); } set text(v) { this.textContent = v; }
  get label() { return this.getAttribute('label') ?? this.textContent.trim(); } set label(v) { this.setAttribute('label', v); }
  get value() {
    const t = this.localName;
    if (t === 'select') return this._sel()?.value ?? '';
    if (t === 'option') return this.getAttribute('value') ?? this.textContent.trim();
    if (t === 'textarea') return this._v ?? this.textContent;
    if (t === 'input') { if (this._v !== undefined) return this._v; const d = this.getAttribute('value'); return d ?? (['checkbox', 'radio'].includes(this.type) ? 'on' : this.type === 'color' ? '#000000' : this.type === 'range' ? '50' : ''); }
    if (t === 'progress' || t === 'meter' || t === 'button' || t === 'li') return this.getAttribute('value') ?? '';
    if (t === 'output') return this.textContent;
    return this._v;
  }
  set value(v) {
    const t = this.localName; v = v === null ? '' : String(v); this._w = true; // lets run.js see that the tool wrote here
    if (t === 'select') this._cur = this.options.find(o => o.value === v) || null;
    else if (t === 'option' || t === 'progress' || t === 'meter' || t === 'button') this.setAttribute('value', v);
    else if (t === 'output') this.textContent = v;
    else if (t === 'input' && (this.type === 'number' || this.type === 'range')) this._v = /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(v.trim()) ? v.trim() : '';
    else if (t === 'input') this._v = this.type === 'date' && !/^\d{4,}-\d\d-\d\d$/.test(v) ? '' : v.replace(/[\r\n]/g, '');
    else this._v = v;
  }
  get valueAsNumber() { return this.value === '' ? NaN : this.type === 'date' ? Date.parse(this.value) : Number(this.value); } set valueAsNumber(n) { this.value = n; }
  get valueAsDate() { const d = new Date(this.value); return isNaN(d) ? null : d; }
  get defaultValue() { return this.localName === 'textarea' ? this.textContent : this.getAttribute('value') ?? ''; }
  get checked() { return this._c ?? this.hasAttribute('checked'); }
  set checked(v) { this._c = !!v; if (v && this.type === 'radio' && this.name) for (const r of this.ownerDocument.querySelectorAll('input[type=radio]')) if (r !== this && r.name === this.name) r._c = false; }
  get validity() { const bad = this.localName === 'input' && this.type === 'number' && !!this._bad; return { badInput: bad, valid: !bad }; }
  checkValidity() { return true; } reportValidity() { return true; } setCustomValidity() {}
  get files() { return []; }
  get form() { return this.closest('form'); }
  get elements() { return this.querySelectorAll('input,select,textarea,button'); }
  reset() { for (const e of this.elements) { e._v = undefined; e._c = undefined; e._cur = undefined; } }
  focus() {} blur() {} select() {} scrollIntoView() {} setSelectionRange(a, b) { this.selectionStart = a; this.selectionEnd = b; }
  click() {
    if (this.disabled) return;
    if (this.localName === 'input' && this.type === 'checkbox') this.checked = !this.checked; else if (this.localName === 'input' && this.type === 'radio') this.checked = true;
    this.dispatchEvent(new Event('click', { bubbles: true }));
    if (this.localName === 'input') { this.dispatchEvent(new Event('input', { bubbles: true })); this.dispatchEvent(new Event('change', { bubbles: true })); }
    else if (this.localName === 'button' && this.form && (this.getAttribute('type') || 'submit') === 'submit') this.form.dispatchEvent(new Event('submit', { bubbles: true }));
  }
  // --- canvas
  getContext(k) { return this.localName === 'canvas' && k === '2d' ? this._ctx ||= new Ctx(this) : null; }
  toBlob(f) { f(null); } toDataURL() { return 'data:,'; }
  // --- tables
  get rows() { return this.localName === 'textarea' ? Number(this.getAttribute('rows')) || 2 : this.querySelectorAll('tr'); }
  set rows(v) { this.setAttribute('rows', v); }
  get cells() { return this.children.filter(c => c.localName === 'td' || c.localName === 'th'); }
  get tBodies() { return this.children.filter(c => c.localName === 'tbody'); }
  get tHead() { return this.children.find(c => c.localName === 'thead') || null; }
  createTHead() { return this.tHead || this.insertBefore(new Element(this.ownerDocument, 'thead'), this.firstChild); }
  createTBody() { return this.appendChild(new Element(this.ownerDocument, 'tbody')); }
  insertRow(i = -1) { const h = this.localName === 'table' ? this.tBodies[0] || this.createTBody() : this; return h.insertBefore(new Element(this.ownerDocument, 'tr'), i < 0 ? null : h.rows[i]); }
  insertCell(i = -1) { return this.insertBefore(new Element(this.ownerDocument, 'td'), i < 0 ? null : this.cells[i]); }
  deleteRow(i) { this.rows.at(i)?.remove(); }
  getBoundingClientRect() { return { x: 0, y: 0, left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }; }
}
for (const k of REFLECT) if (!(k in Element.prototype)) Object.defineProperty(Element.prototype, k, { get() { return this.getAttribute(k) ?? (k === 'type' ? (this.localName === 'input' ? 'text' : this.localName === 'button' ? 'submit' : this.localName === 'select' ? 'select-one' : this.localName) : ''); }, set(v) { this.setAttribute(k, v); } });
for (const k in SIZE) Object.defineProperty(Element.prototype, k, { get() { return Number(this.getAttribute(k) ?? (this.localName === 'canvas' ? SIZE[k] : 0)); }, set(v) { v = Math.floor(v) || 0; this.setAttribute(k, v); if (this._ctx) { this._ctx.ops = []; this._ctx.other = false; } } });
for (const k of FLAGS) Object.defineProperty(Element.prototype, k, { get() { return this.hasAttribute(k); }, set(v) { this.toggleAttribute(k, !!v); } });

// Canvas: rectangles and text are recorded so QR codes and barcodes can be returned as SVG.
// Anything else (chart lines, images) marks the drawing as not exportable.
class Ctx {
  constructor(c) { this.canvas = c; this.fillStyle = '#000'; this.font = '10px sans-serif'; this.ops = []; this.other = false; }
  fillRect(x, y, w, h) { if (x <= 0 && y <= 0 && w >= this.canvas.width && h >= this.canvas.height) this.ops = []; this.ops.push([this.fillStyle, x, y, w, h]); }
  clearRect() { this.ops = []; }
  fillText(t, x, y) { this.ops.push([this.fillStyle, x, y, String(t), this.font, this.textAlign, this.textBaseline]); }
  measureText(t) { return { width: String(t).length * (parseFloat(/[\d.]+px/.exec(this.font)) || 10) * 0.6 }; }
  save() {} restore() {} scale() {} setTransform() {} resetTransform() {} beginPath() {} closePath() {} setLineDash() {}
  toSvg() {
    const { width: w, height: h } = this.canvas; if (this.other || this.ops.length < 5) return '';
    const by = []; let last;
    for (const o of this.ops) {
      if (typeof o[3] === 'string') { last = null; const mid = o[5] === 'center' ? ' text-anchor="middle"' : ''; by.push(`<text x="${+o[1].toFixed(2)}" y="${+o[2].toFixed(2)}" fill="${escA(String(o[0]))}" style="font:${escA(o[4])}"${mid}${o[6] && o[6] !== 'alphabetic' ? ` dominant-baseline="${o[6] === 'top' ? 'hanging' : o[6] === 'middle' ? 'middle' : 'auto'}"` : ''}>${escT(o[3])}</text>`); continue; }
      if (!last || last.c !== o[0]) by.push(last = { c: o[0], r: [] });
      const p = last.r.at(-1); if (p && p[1] === o[2] && p[3] === o[4] && p[0] + p[2] === o[1]) p[2] += o[3]; else last.r.push([o[1], o[2], o[3], o[4]]);
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges">` + by.map(b => typeof b === 'string' ? b : `<path fill="${escA(String(b.c))}" d="${b.r.map(r => `M${r[0]} ${r[1]}h${r[2]}v${r[3]}h${-r[2]}z`).join('')}"/>`).join('') + '</svg>';
  }
}
for (const k of ['stroke', 'fill', 'strokeRect', 'strokeText', 'moveTo', 'lineTo', 'arc', 'arcTo', 'rect', 'ellipse', 'bezierCurveTo', 'quadraticCurveTo', 'clip', 'drawImage', 'putImageData', 'translate', 'rotate', 'transform', 'roundRect']) Ctx.prototype[k] = function () { this.other = true; };
for (const k of ['createLinearGradient', 'createRadialGradient']) Ctx.prototype[k] = () => ({ addColorStop() {} });

function ser(n) {
  if (n.nodeType === 3) return escT(n.data);
  const a = { ...n._a }; if (n._st && n._st.cssText) a.style = n._st.cssText;
  const open = '<' + n.localName + Object.entries(a).map(([k, v]) => ` ${k}="${escA(v)}"`).join('') + '>';
  return VOID.has(n.localName) ? open : open + (RAW.has(n.localName) ? n.textContent : n.childNodes.map(ser).join('')) + `</${n.localName}>`;
}
const CLOSES = { li: ['li'], tr: ['tr', 'td', 'th'], td: ['td', 'th'], th: ['td', 'th'], option: ['option'], dt: ['dt', 'dd'], dd: ['dt', 'dd'], tbody: ['thead', 'tbody', 'tr', 'td', 'th'] };
export function parseInto(root, html, doc) {
  const re = /<!--[\s\S]*?-->|<!doctype[^>]*>|<\/([a-z][\w:-]*)\s*>|<([a-z][\w:-]*)((?:\s+[^\s=>/"']+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?|\s*\/(?!>))*)\s*(\/?)>/gi;
  let cur = root, last = 0, m;
  const text = s => { if (s) cur.appendChild(new Text(doc, decode(s))); };
  while ((m = re.exec(html))) {
    text(html.slice(last, m.index)); last = re.lastIndex;
    if (m[1]) { const t = m[1].toLowerCase(); for (let n = cur; n !== root; n = n.parentNode) if (n.localName === t) { cur = n.parentNode; break; } continue; }
    if (!m[2]) continue;
    const t = m[2].toLowerCase(), a = {};
    for (const x of m[3].matchAll(/([^\s=>/"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) a[x[1].toLowerCase()] ??= decode(x[2] ?? x[3] ?? x[4] ?? '');
    const cl = CLOSES[t]; while (cl && cur !== root && cl.includes(cur.localName)) cur = cur.parentNode;
    const e = new Element(doc, t, a); cur.appendChild(e);
    if (RAW.has(t)) { const i = html.toLowerCase().indexOf('</' + t, last), end = i < 0 ? html.length : i; let raw = html.slice(last, end); if (t === 'textarea') raw = raw.replace(/^\r?\n/, ''); if (raw) e.appendChild(new Text(doc, t === 'textarea' || t === 'title' ? decode(raw) : raw)); last = i < 0 ? html.length : html.indexOf('>', i) + 1; re.lastIndex = last; }
    else if (!VOID.has(t) && !m[4]) cur = e;
  }
  text(html.slice(last));
}

export function createDocument(html) {
  const doc = new Node(null); doc.nodeType = 9; doc.nodeName = '#document';
  doc.ownerDocument = doc;
  doc.documentElement = new Element(doc, 'html', { lang: 'en' }); doc.body = new Element(doc, 'body'); doc.head = new Element(doc, 'head');
  doc.appendChild(doc.documentElement); doc.documentElement.append(doc.head, doc.body);
  doc.getElementById = id => { id = String(id); for (const e of doc.walk()) if (e._a.id === id) return e; return null; };
  doc.createElement = t => new Element(doc, String(t)); doc.createElementNS = (n, t) => new Element(doc, String(t));
  doc.createTextNode = t => new Text(doc, String(t)); doc.createDocumentFragment = () => new Fragment(doc);
  doc.execCommand = () => false; doc.readyState = 'complete'; doc.hidden = false; doc.activeElement = doc.body; doc.title = '';
  parseInto(doc.body, html, doc);
  return doc;
}
export { Element, Node };
