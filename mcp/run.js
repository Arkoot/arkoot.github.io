// Runs one tool: fills in its form, lets its own script calculate, and reads the result back as text.
import { createDocument, Event, Element, Node } from './dom.js';

const MAX_OUT = 70000;
// Lines written for the website that are not true, or make no sense, over MCP.
const WEB_ONLY = /never leaves? your (browser|device|computer)|nothing is uploaded|\bdrag (a|your|and drop)\b/i;
const ONE_BOX = /^(input|in|text|value|data|content|json|code|string|source|body)$/i;
const SKIP_BUTTON = /copy|download|clear|reset|swap|share|print|save|remove|delete|sample|example|add |paste|stop|open/i;
const clean = s => s.replace(/\s+/g, ' ').trim();
const hiddenEl = e => { for (let n = e; n && n.nodeType === 1; n = n.parentNode) if (n.hidden || n.style.display === 'none') return true; return false; };

function labelOf(doc, e) {
  let l = e.id && doc.querySelectorAll('label').find(x => x.htmlFor === e.id);
  l ||= e.closest('label');
  let t = l ? clean(l.childNodes.map(function own(n) { return n.nodeType === 3 ? n.data : ['select', 'textarea', 'input', 'button'].includes(n.localName) ? '' : n.childNodes.map(own).join(''); }).join('')) : '';
  t ||= clean(e.getAttribute('aria-label') || '');
  // No label of its own: use the column heading of its table, or a loose label just before it.
  const td = !t && e.closest('td'); if (td) t = clean(td.closest('table').querySelector('tr')?.cells[td.parentNode.cells.indexOf(td)]?.textContent || '');
  const p = e.previousElementSibling; if (!t && p?.localName === 'label' && !p.htmlFor && !p.querySelector('input,select,textarea')) t = clean(p.textContent);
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
// The section heading above a box that has no label of its own.
const heading = (doc, e) => { let h = ''; for (const x of doc.querySelector('.tool').walk()) { if (x === e) return h; if (/^h[2-5]$/.test(x.localName)) h = clean(x.textContent); } return ''; };
/** A JSON Schema for the tool's inputs. Defaults are the values already on the page. */
export function describe(doc) {
  const properties = {};
  for (const f of fields(doc)) {
    const e = f.el, p = { description: f.label === e.id ? heading(doc, e) || f.label : f.label };
    if (f.type === 'checkbox') Object.assign(p, { type: 'boolean', default: e.checked });
    else if (f.type === 'number' || f.type === 'range') { p.type = 'number'; if (e.value !== '') p.default = Number(e.value); for (const [a, k] of [['min', 'minimum'], ['max', 'maximum']]) if (e.getAttribute(a) && isFinite(e.getAttribute(a))) p[k] = Number(e.getAttribute(a)); }
    else if (f.type === 'select' || f.type === 'radio') {
      const os = f.type === 'select' ? e.options.map(opt) : f.els.map(r => ({ value: r.value, label: labelOf(doc, r) }));
      p.type = 'string'; p.enum = os.map(o => o.value); p.default = f.type === 'select' ? e.value : f.els.find(r => r.checked)?.value;
      if (os.some(o => o.label !== o.value)) p.description += '. Options: ' + os.map(o => o.value + ' = ' + o.label).join('; ');
    } else { p.type = 'string'; if (e.value) p.default = e.value.length > 300 ? e.value.slice(0, 300) + '…' : e.value; if (f.type !== 'text' && f.type !== 'textarea') p.description += { date: ' (YYYY-MM-DD)', time: ' (HH:MM)', 'datetime-local': ' (YYYY-MM-DDTHH:MM)', color: ' (#rrggbb)' }[f.type] || ''; }
    if (e.placeholder && e.value === '' && p.type !== 'boolean') p.description += `. For example: ${e.placeholder.replace(/^e\.g\.\s*/i, '').slice(0, 200)}`;
    properties[f.name] = p;
  }
  return { type: 'object', properties, additionalProperties: false };
}
export const actions = doc => [...new Set((doc.querySelector('.tool')?.querySelectorAll('button') || []).filter(b => !hiddenEl(b) && !/copy|download|share|print|paste/i.test(b.textContent)).map(b => clean(b.textContent || b.getAttribute('aria-label') || '')).filter(Boolean))];

const addButton = doc => doc.querySelector('.tool')?.querySelectorAll('button').find(b => /^\+?\s*add\b/i.test(clean(b.textContent)) && !b.disabled && !hiddenEl(b));
/** Inputs that exist only after pressing an "Add row" button. Call this last: it changes the page. */
export async function rowInputs(app) {
  const b = addButton(app.doc); if (!b) return null;
  const old = new Set(fields(app.doc).map(f => f.name)); b.click(); await app.settle();
  const fresh = Object.entries(describe(app.doc).properties).filter(([k]) => !old.has(k));
  return fresh.length ? Object.fromEntries(fresh) : null;
}

/** Starts the tool's script with a private window. Nothing is shared between calls. */
export function boot(html, script) {
  const doc = createDocument(html), timers = [];
  // Example amounts marked data-mcp-zero (deductions and other optional amounts) are for website visitors, who can see them. A caller who leaves one out means 0.
  for (const e of doc.querySelectorAll('input')) if (e.getAttribute('data-mcp-zero') !== null) e.value = '0';
  let now = 0, id = 1;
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

function fill(f, v, given) {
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
  given.set(e, e.value); t._w = false; // from here on, a write comes from the tool and is a result
  for (const type of ['input', 'change']) t.dispatchEvent(new Event(type, { bubbles: true }));
}

function read(doc, given, before, notes = new Set()) {
  const root = doc.querySelector('.tool'), lines = [], names = new Map(fields(doc).map(f => [f.el, f]));
  const status = clean(doc.getElementById('status')?.textContent || '');
  const name = c => labelOf(doc, c).replace(/^(out|output|res|result)$/i, 'Result');
  const inline = (n, cell) => n.nodeType === 3 ? n.data : hiddenEl(n) || ['button', 'script', 'style', 'svg', 'canvas'].includes(n.localName) ? '' : n.localName === 'select' ? (cell === true ? clean(n.selectedOptions[0]?.textContent || '') : '')
    : n.localName === 'input' || n.localName === 'textarea' ? (n.readOnly || (cell === true && !['checkbox', 'radio', 'file'].includes(n.type)) ? n.value : '') : n.localName === 'br' ? '\n'
    // A line number next to a line of text is spaced apart by CSS on the page, so add the space here.
    : n.childNodes.map(c => { const t = inline(c, cell); return c.localName === 'span' && /^\d+$/.test(t) && c.nextSibling?.nodeType === 1 ? t + ' ' : t; }).join('');
  const BLOCK = 'div,p,ul,ol,li,table,pre,textarea,h2,h3,h4,h5,section,details,dl,fieldset,output,label,button,input,select,canvas,svg,dt,dd';
  // Some tools write the result back into the box the caller filled in (json-formatter does).
  const wrote = c => given.has(c) && c.value !== '' && (c.value !== given.get(c) || (c.localName === 'textarea' && c._w));
  const back = [...given.keys()].filter(c => ['input', 'textarea'].includes(c.localName) && !['checkbox', 'radio'].includes(c.type) && wrote(c));
  (function go(n) {
    for (const c of n.childNodes) {
      if (c.nodeType === 3) { const t = clean(c.data); if (t) lines.push(t); continue; }
      const t = c.localName;
      if (c.id === 'status' || ['button', 'script', 'style', 'legend'].includes(t) || c.hidden || c.style.display === 'none' || notes.has(c)) continue;
      if (t === 'dt') { const d = c.nextElementSibling, k = clean(inline(c)); lines.push(d?.localName === 'dd' ? k + ': ' + clean(inline(d)) : k); continue; }
      if (t === 'dd' && c.previousElementSibling?.localName === 'dt') continue;
      if (t === 'label' && !(c.querySelector('output,b,strong') && !c.querySelector('input,select,textarea'))) { if (c.querySelector('textarea')) go(c); continue; }
      if (t === 'textarea' || t === 'input') {
        if (c.type === 'file') continue;
        const changed = before.get(c) !== c.value && !given.has(c);
        if ((c.readOnly || changed) && c.value !== '') lines.push(name(c) + ':\n' + c.value);
        else if (back.includes(c)) lines.push((back.length === 1 ? 'Result' : name(c) + ' (result)') + ':\n' + c.value);
        continue;
      }
      if (t === 'select') { if (before.get(c) !== c.value && !given.has(c)) lines.push(labelOf(doc, c) + ': ' + c.value); continue; }
      if (t === 'canvas') { const g = c._ctx?.toSvg(); if (g) lines.push('SVG image:\n' + g); continue; }
      if (t === 'svg') { lines.push('SVG:\n' + c.outerHTML); continue; }
      if (t === 'pre') { if (c.textContent.trim()) lines.push(c.textContent.replace(/\s+$/, '')); continue; }
      if (t === 'table') { const cap = clean(c.querySelector('caption')?.textContent || ''); if (cap) lines.push(cap); for (const r of c.rows) { const x = r.cells.map(d => clean(inline(d, true))); if (x.some(Boolean)) lines.push('| ' + x.join(' | ') + ' |'); } continue; }
      if (c.classList.contains('stat')) { const b = clean(c.querySelector('b,strong')?.textContent || ''), s = clean(c.childNodes.filter(x => !['b', 'strong'].includes(x.localName)).map(inline).join(' ')); if (b) lines.push(s ? s + ': ' + b : b); continue; }
      if (c.querySelector(BLOCK)) go(c); else { const s = c.style.whiteSpace?.startsWith('pre') ? inline(c).trim() : clean(inline(c)); if (s) lines.push(s); }
    }
  })(root);
    // A converter that had nothing to change still owes the caller its values.
  if (!lines.length && !/\b(err|error|bad)\b/.test(doc.getElementById('status')?.className || '')) for (const c of given.keys()) if (['input', 'textarea'].includes(c.localName) && !['checkbox', 'radio'].includes(c.type) && c.value !== '' && !hiddenEl(c)) lines.push(labelOf(doc, c) + ':\n' + c.value);
  const fail = /\b(err|error|bad)\b/.test(doc.getElementById('status')?.className || '');
  let text = lines.join('\n'); if (status) text = fail && !text ? status : text + (text ? '\n' : '') + (fail ? 'Message: ' : 'Note: ') + status;
  if (text.length > MAX_OUT) text = text.slice(0, MAX_OUT) + `\n… (cut at ${MAX_OUT} characters)`;
  return { text, failed: fail && !lines.length };
}
/** What the tool used for every input the caller left out, so that no example value goes unnoticed. */
function assumed(doc, given, before) {
  const out = [];
  for (const f of fields(doc)) {
    const e = f.el; if (given.has(e) || hiddenEl(e) || (before.has(e) && before.get(e) !== e.value)) continue; // changed by the tool: a result
    let v = f.type === 'checkbox' ? (e.checked ? 'yes' : '') : f.type === 'select' ? clean(e.selectedOptions[0]?.textContent || '') : f.type === 'radio' ? (r => r ? labelOf(doc, r) : '')(f.els.find(r => r.checked)) : clean(e.value);
    if (v) out.push(`${f.name} = ${v.length > 80 ? v.slice(0, 77) + '...' : v}`);
  }
  return out.length > 40 ? [...out.slice(0, 40), `and ${out.length - 40} more`] : out;
}
const snapshot = doc => { const m = new Map(); for (const e of doc.querySelectorAll('input,select,textarea')) m.set(e, e.value); return m; };

export async function run(tool, inputs = {}, action) {
  const app = boot(tool.html, tool.script), { doc } = app;
  await app.settle();
  const given = new Map(), before = snapshot(doc), notes = new Set(doc.querySelectorAll('p,div,small,li').filter(e => !e.querySelector('input,select,textarea,button,div,p,table') && WEB_ONLY.test(e.textContent))); let left = Object.entries(inputs);
  // Some controls appear only after another one is set, so go round until nothing more matches.
  // Selects first: choosing a mode can change which other fields count.
  // When a tool has rows, press its Add button until there is room for every value (row 2 is name_2, and so on).
  for (let pass = 0, adds = 0; pass < 4 && left.length; pass++) {
    const fs = fields(doc), rest = [], now = [];
    for (const [k, v] of left) { const f = fs.find(x => x.name === k) || fs.find(x => x.el.id === k); f ? now.push([f, v]) : rest.push([k, v]); }
    now.sort((a, b) => (b[0].type === 'select' || b[0].type === 'radio') - (a[0].type === 'select' || a[0].type === 'radio'));
    for (const [f, v] of now) { if (!f.el.isConnected) { rest.push([f.name, v]); continue; } given.set(f.el, ''); fill(f, v, given); }
    // A later field may be reset by an earlier handler (unit converters do this), so set values once more.
    for (const [f, v] of now) if (['number', 'text', 'textarea'].includes(f.type) && f.el.isConnected && String(v) !== f.el.value && now.length > 1) fill(f, v, given);
    left = rest; await app.settle();
    if (now.length) { if (left.length && adds) pass = 0; continue; }
    const add = left.length && adds < 100 && addButton(doc), size = fields(doc).length;
    // After the first row, go on only while a name such as reach_2 still fits the rows.
    const base = k => k.replace(/_\d+$/, ''), known = new Set(fields(doc).map(f => base(f.name)));
    if (!add || (adds && !left.some(([k]) => known.has(base(k))))) break;
    add.click(); adds++; await app.settle(); if (fields(doc).length <= size) break;
    pass = 0;
  }
  // Callers often guess "input" or "text". With a single text box there is no doubt what they mean.
  if (left.length === 1 && ONE_BOX.test(left[0][0])) {
    const all = fields(doc), areas = all.filter(f => f.type === 'textarea'), box = areas.length ? areas : all.filter(f => f.type === 'text');
    if (box.length === 1 && !given.has(box[0].el)) { given.set(box[0].el, ''); fill(box[0], left[0][1], given); left = []; await app.settle(); }
  }
  if (left.length) throw new Error(`Unknown input: ${left.map(x => x[0]).join(', ')}. This tool accepts: ${fields(doc).map(f => f.name).join(', ') || 'no inputs'}.`);
  const buttons = doc.querySelector('.tool').querySelectorAll('button').filter(b => !hiddenEl(b));
  let pressed;
  // A tool can have two sections with a button each. Take the one closest to the values that were given.
  const far = x => { let d = 0; for (let n = x; n; n = n.parentNode, d++) if ([...given.keys()].some(e => n.contains(e))) return d; return 99; };
  const nearest = l => l.sort((x, y) => far(x) - far(y))[0];
  if (action) {
    const want = action.trim().toLowerCase(), same = buttons.filter(x => clean(x.textContent).toLowerCase() === want);
    const b = nearest(same) || buttons.find(x => clean(x.textContent).toLowerCase().startsWith(want));
    if (!b) throw new Error(`Unknown action: ${action}. This tool has: ${actions(doc).join(', ') || 'none'}.`);
    b.click();
  } else {
    pressed = nearest(buttons.filter(b => b.classList.contains('primary') && !b.disabled && !SKIP_BUTTON.test(b.textContent))); pressed?.click();
  }
  await app.settle();
  const r = read(doc, given, before, notes);
  if (!r.text && app.copied.length) r.text = app.copied.at(-1);
  // Say what else the tool can do, so the caller knows that, for example, Minify exists too.
  const more = pressed ? actions(doc).filter(a => a !== clean(pressed.textContent) && !SKIP_BUTTON.test(a)) : [];
  if (more.length && r.text && !r.failed) r.text += `\nButton used: ${clean(pressed.textContent)}. Other choices for "action": ${more.slice(0, 15).join(', ')}.`;
  r.assumed = assumed(doc, given, before);
  r.doc = doc;
  return r;
}
