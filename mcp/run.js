// Runs one tool: fills in its form, lets its own script calculate, and reads the result back as text.
import { createDocument, Event, Element, Node } from './dom.js';

const MAX_OUT = 60000;
const SKIP_BUTTON = /copy|download|clear|reset|swap|share|print|save|remove|delete|sample|example|add |paste|stop|open/i;
const clean = s => s.replace(/\s+/g, ' ').trim();
const hiddenEl = e => { for (let n = e; n && n.nodeType === 1; n = n.parentNode) if (n.hidden || n.style.display === 'none') return true; return false; };

function labelOf(doc, e) {
  let l = e.id && doc.querySelectorAll('label').find(x => x.htmlFor === e.id);
  l ||= e.closest('label');
  let t = l ? clean(l.childNodes.map(function own(n) { return n.nodeType === 3 ? n.data : ['select', 'textarea', 'input', 'button'].includes(n.localName) ? '' : n.childNodes.map(own).join(''); }).join('')) : '';
  t ||= clean(e.getAttribute('aria-label') || '');
  return t || clean((e.id || '').replace(/([a-z])([A-Z])/g, '$1 $2')) || clean(e.placeholder || '') || e.id || e.name || 'value';
}
const snake = s => s.normalize('NFKD').replace(/[₹$€£]/g, '').replace(/\([^)]*\)/g, ' ').toLowerCase().replace(/%/g, ' percent ').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60).replace(/_+$/, '');

/** Every control a caller may set, with the name used in the MCP input. */
export function fields(doc) {
  const root = doc.querySelector('.tool'), used = new Set(), out = [], radios = new Map();
  if (!root) return out;
  for (const e of root.querySelectorAll('input,select,textarea')) {
    const type = e.localName === 'input' ? e.type : e.localName;
    if (e.readOnly || e.disabled || ['file', 'button', 'submit', 'reset', 'hidden'].includes(type)) continue;
    if (type === 'radio' && radios.has(e.name)) { radios.get(e.name).els.push(e); continue; }
    const text = type === 'radio' ? clean(e.closest('fieldset')?.querySelector('legend')?.textContent || e.name) : labelOf(doc, e);
    const base = snake(text) || snake(e.id) || 'value'; let name = base, i = 2; while (used.has(name)) name = base + '_' + i++; used.add(name);
    const f = { name, label: text, type, el: e }; if (type === 'radio') { f.els = [e]; radios.set(e.name, f); }
    out.push(f);
  }
  return out;
}
const opt = o => ({ value: o.value, label: clean(o.textContent) });
/** A JSON Schema for the tool's inputs. Defaults are the values already on the page. */
export function describe(doc) {
  const properties = {};
  for (const f of fields(doc)) {
    const e = f.el, p = { description: f.label };
    if (f.type === 'checkbox') Object.assign(p, { type: 'boolean', default: e.checked });
    else if (f.type === 'number' || f.type === 'range') { p.type = 'number'; if (e.value !== '') p.default = Number(e.value); for (const [a, k] of [['min', 'minimum'], ['max', 'maximum']]) if (e.getAttribute(a) && isFinite(e.getAttribute(a))) p[k] = Number(e.getAttribute(a)); }
    else if (f.type === 'select' || f.type === 'radio') {
      const os = f.type === 'select' ? e.options.map(opt) : f.els.map(r => ({ value: r.value, label: labelOf(doc, r) }));
      p.type = 'string'; p.enum = os.map(o => o.value); p.default = f.type === 'select' ? e.value : f.els.find(r => r.checked)?.value;
      if (os.some(o => o.label !== o.value)) p.description += '. Options: ' + os.map(o => o.value + ' = ' + o.label).join('; ');
    } else { p.type = 'string'; if (e.value) p.default = e.value.length > 300 ? e.value.slice(0, 300) + '…' : e.value; if (f.type !== 'text' && f.type !== 'textarea') p.description += { date: ' (YYYY-MM-DD)', time: ' (HH:MM)', 'datetime-local': ' (YYYY-MM-DDTHH:MM)', color: ' (#rrggbb)' }[f.type] || ''; }
    properties[f.name] = p;
  }
  return { type: 'object', properties, additionalProperties: false };
}
export const actions = doc => (doc.querySelector('.tool')?.querySelectorAll('button') || []).filter(b => !/copy|download|share|print|paste/i.test(b.textContent)).map(b => clean(b.textContent || b.getAttribute('aria-label') || '')).filter(Boolean);

/** Starts the tool's script with a private window. Nothing is shared between calls. */
export function boot(html, script) {
  const doc = createDocument(html), timers = []; let now = 0, id = 1;
  const set = (f, ms, every, a) => { timers.push({ id, at: now + (Number(ms) || 0), f, every: every ? Math.max(1, Number(ms) || 1) : 0, a, n: 0 }); return id++; };
  const clear = i => { const k = timers.findIndex(t => t.id === i); if (k >= 0) timers.splice(k, 1); };
  let busy = 0; const subtle = new Proxy({}, { get: (o, k) => async (...a) => { busy++; try { return await globalThis.crypto.subtle[k](...a); } finally { busy--; } } });
  const crypto = { subtle, getRandomValues: a => globalThis.crypto.getRandomValues(a), randomUUID: () => globalThis.crypto.randomUUID() };
  const copied = []; class Blobbed { constructor(p) { this.parts = p; } }
  const win = Object.assign(new (Object.getPrototypeOf(Node))(), {
    document: doc, Event, CustomEvent: Event, KeyboardEvent: Event, Element, HTMLElement: Element, Node, crypto, devicePixelRatio: 1, innerWidth: 1200, innerHeight: 800,
    navigator: { language: 'en-US', userAgent: 'UtilsTool MCP', clipboard: { writeText: async t => { copied.push(String(t)); } } },
    location: { hash: '', search: '', href: '', pathname: '/' }, performance: { now: () => now }, matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
    setTimeout: (f, ms, ...a) => set(f, ms, false, a), setInterval: (f, ms, ...a) => set(f, ms, true, a), clearTimeout: clear, clearInterval: clear,
    requestAnimationFrame: f => set(() => f(now), 16, false, []), cancelAnimationFrame: clear, requestIdleCallback: f => set(() => f({ timeRemaining: () => 50, didTimeout: false }), 1, false, []),
    Option: function (t = '', v, d, on) { const o = doc.createElement('option'); o.textContent = t; if (v !== undefined) o.value = v; if (d || on) o.setAttribute('selected', ''); return o; },
    DOMParser: class { parseFromString(h, type) { if (type && type !== 'text/html') throw new Error('This tool works only on the website.'); const d = createDocument(''), a = /<body[^>]*>([\s\S]*?)(<\/body>|$)/i.exec(h); d.body.innerHTML = a ? a[1] : h; return d; } },
    getComputedStyle: e => e.style, alert() {}, confirm: () => true, prompt: () => null, scrollTo() {}, getSelection: () => ({ removeAllRanges() {}, addRange() {}, toString: () => '' }),
    Blob: Blobbed, URL: Object.assign(class extends URL {}, { createObjectURL: () => 'blob:', revokeObjectURL() {} })
  });
  win.window = win.self = win; doc.defaultView = win;
  script(win, doc, win.navigator, win.location, win.performance, win.setTimeout, win.setInterval, clear, clear, win.requestAnimationFrame, win.cancelAnimationFrame, win.getComputedStyle, win.matchMedia, win.alert, win.confirm, win.prompt, Event, win.Blob, win.URL, undefined, win, win, win.crypto, win.Option, win.DOMParser);
  return {
    doc, copied,
    // Virtual clock for timers, plus real turns of the event loop for Web Crypto and promises.
    async settle() {
      let quiet = 0;
      for (let turn = 0; turn < 200 && quiet < 3; turn++) {
        await new Promise(r => globalThis.setTimeout(r, busy ? 5 : 0));
        if (busy) { quiet = 0; continue; }
        const due = timers.filter(t => t.at <= now + 3000 && t.n < 3).sort((a, b) => a.at - b.at)[0];
        if (!due) { quiet++; continue; }
        quiet = 0; now = Math.max(now, due.at); due.n++;
        if (due.every) due.at += due.every; else clear(due.id);
        due.f(...due.a);
      }
    }
  };
}

function fill(f, v) {
  const e = f.el; let t = e;
  if (f.type === 'checkbox') { if (typeof v !== 'boolean' && !/^(true|false)$/.test(String(v))) throw new Error(`${f.name} must be true or false.`); e.checked = v === true || v === 'true'; }
  else if (f.type === 'select' || f.type === 'radio') {
    const raw = String(v), s = raw.trim(), low = s.toLowerCase(), os = f.type === 'select' ? e.options.map(o => [o.value, clean(o.textContent), o]) : f.els.map(r => [r.value, labelOf(e.ownerDocument, r), r]);
    const hit = os.find(o => o[0] === raw) || os.find(o => o[0] === s && s) || os.find(o => low && (o[0].toLowerCase() === low || o[1].toLowerCase() === low));
    if (!hit) throw new Error(`${f.name} must be one of: ${os.map(o => o[0] === o[1] ? o[0] : `${/^\s*$/.test(o[0]) ? JSON.stringify(o[0]) : o[0]} (${o[1]})`).join(', ')}.`);
    if (f.type === 'select') e.value = hit[0]; else { t = hit[2]; t.checked = true; }
  } else if (f.type === 'number' || f.type === 'range') {
    if (v === '' || v === null) e.value = ''; else { const n = typeof v === 'string' ? Number(v.replace(/[,\s₹$€£]/g, '')) : v; if (typeof n !== 'number' || !isFinite(n)) throw new Error(`${f.name} must be a number.`); e.value = n; }
  } else {
    if (typeof v === 'object' && v !== null) v = JSON.stringify(v, null, 2);
    e.value = v; if (v && !e.value) throw new Error(`${f.name} is not in the right format${f.type === 'date' ? ' (use YYYY-MM-DD)' : ''}.`);
  }
  for (const type of ['input', 'change']) t.dispatchEvent(new Event(type, { bubbles: true }));
}

function read(doc, given, before) {
  const root = doc.querySelector('.tool'), lines = [], names = new Map(fields(doc).map(f => [f.el, f]));
  const status = clean(doc.getElementById('status')?.textContent || '');
  const inline = n => n.nodeType === 3 ? n.data : hiddenEl(n) || ['button', 'select', 'script', 'style', 'svg', 'canvas'].includes(n.localName) ? '' : n.localName === 'input' || n.localName === 'textarea' ? (n.readOnly ? n.value : '') : n.localName === 'br' ? '\n' : n.childNodes.map(inline).join('');
  const BLOCK = 'div,p,ul,ol,li,table,pre,textarea,h2,h3,h4,h5,section,details,dl,fieldset,output,label,button,input,select,canvas,svg';
  (function go(n) {
    for (const c of n.childNodes) {
      if (c.nodeType === 3) { const t = clean(c.data); if (t) lines.push(t); continue; }
      const t = c.localName;
      if (c.id === 'status' || ['button', 'script', 'style', 'legend'].includes(t) || c.hidden || c.style.display === 'none') continue;
      if (t === 'label' && !(c.querySelector('output,b,strong') && !c.querySelector('input,select,textarea'))) { if (c.querySelector('textarea')) go(c); continue; }
      if (t === 'textarea' || t === 'input') {
        if (c.type === 'file') continue;
        const changed = before.get(c) !== c.value && !given.has(c);
        if ((c.readOnly || changed) && c.value !== '') lines.push(labelOf(doc, c) + ':\n' + c.value);
        continue;
      }
      if (t === 'select') { if (before.get(c) !== c.value && !given.has(c)) lines.push(labelOf(doc, c) + ': ' + c.value); continue; }
      if (t === 'canvas') { const g = c._ctx?.toSvg(); if (g) lines.push('SVG image:\n' + g); continue; }
      if (t === 'svg') { lines.push('SVG:\n' + c.outerHTML); continue; }
      if (t === 'pre') { if (c.textContent.trim()) lines.push(c.textContent.replace(/\s+$/, '')); continue; }
      if (t === 'table') { for (const r of c.rows) { const x = r.cells.map(d => clean(inline(d))); if (x.some(Boolean)) lines.push('| ' + x.join(' | ') + ' |'); } continue; }
      if (c.classList.contains('stat')) { const b = clean(c.querySelector('b,strong')?.textContent || ''), s = clean(c.childNodes.filter(x => !['b', 'strong'].includes(x.localName)).map(inline).join(' ')); if (b) lines.push(s ? s + ': ' + b : b); continue; }
      if (c.querySelector(BLOCK)) go(c); else { const s = c.style.whiteSpace?.startsWith('pre') ? inline(c).trim() : clean(inline(c)); if (s) lines.push(s); }
    }
  })(root);
  const fail = /\b(err|error|bad)\b/.test(doc.getElementById('status')?.className || '');
  let text = lines.join('\n'); if (status) text = fail && !text ? status : text + (text ? '\n' : '') + (fail ? 'Message: ' : 'Note: ') + status;
  if (text.length > MAX_OUT) text = text.slice(0, MAX_OUT) + `\n… (cut at ${MAX_OUT} characters)`;
  return { text, failed: fail && !lines.length };
}
const snapshot = doc => { const m = new Map(); for (const e of doc.querySelectorAll('input,select,textarea')) m.set(e, e.value); return m; };

export async function run(tool, inputs = {}, action) {
  const app = boot(tool.html, tool.script), { doc } = app;
  await app.settle();
  const given = new Set(), before = snapshot(doc); let left = Object.entries(inputs);
  // Some controls appear only after another one is set, so go round until nothing more matches.
  // Selects first: choosing a mode can change which other fields count.
  for (let pass = 0; pass < 4 && left.length; pass++) {
    const fs = fields(doc), rest = [], now = [];
    for (const [k, v] of left) { const f = fs.find(x => x.name === k) || fs.find(x => x.el.id === k); f ? now.push([f, v]) : rest.push([k, v]); }
    now.sort((a, b) => (b[0].type === 'select' || b[0].type === 'radio') - (a[0].type === 'select' || a[0].type === 'radio'));
    for (const [f, v] of now) { given.add(f.el); fill(f, v); }
    // A later field may be reset by an earlier handler (unit converters do this), so set values once more.
    for (const [f, v] of now) if (['number', 'text', 'textarea'].includes(f.type) && f.el.isConnected && String(v) !== f.el.value && now.length > 1) fill(f, v);
    left = rest; await app.settle(); if (!now.length) break;
  }
  if (left.length) throw new Error(`Unknown input: ${left.map(x => x[0]).join(', ')}. This tool accepts: ${fields(doc).map(f => f.name).join(', ') || 'no inputs'}.`);
  const buttons = doc.querySelector('.tool').querySelectorAll('button').filter(b => !hiddenEl(b));
  if (action) {
    const want = action.trim().toLowerCase(), b = buttons.find(x => clean(x.textContent).toLowerCase() === want) || buttons.find(x => clean(x.textContent).toLowerCase().startsWith(want));
    if (!b) throw new Error(`Unknown action: ${action}. This tool has: ${actions(doc).join(', ') || 'none'}.`);
    b.click();
  } else buttons.find(b => b.classList.contains('primary') && !b.disabled && !SKIP_BUTTON.test(b.textContent))?.click();
  await app.settle();
  const r = read(doc, given, before);
  if (!r.text && app.copied.length) r.text = app.copied.at(-1);
  return r;
}
