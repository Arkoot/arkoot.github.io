// Checks that everything a tool shows on the page also reaches the caller over MCP.
// Fills in every tool, presses every button, and compares the visible text with the text returned.
//   node scripts/check_mcp_output.mjs [--warn] [file.html ...]     default: all files in tools/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { run, boot, fields, actions } from '../mcp/run.js';

const args = process.argv.slice(2), warn = args.includes('--warn'), dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'tools');
const files = args.filter(a => !a.startsWith('--')); if (!files.length) files.push(...fs.readdirSync(dir).filter(f => f.endsWith('.html')).map(f => path.join(dir, f)));
const PARAMS = 'window,document,navigator,location,performance,setTimeout,setInterval,clearTimeout,clearInterval,requestAnimationFrame,cancelAnimationFrame,getComputedStyle,matchMedia,alert,confirm,prompt,Event,Blob,URL,fetch,globalThis,self,crypto,Option,DOMParser';
const norm = s => s.replace(/\s+/g, '').toLowerCase();
const SAMPLE = { number: 10, date: '2026-03-01', time: '09:30', 'datetime-local': '2026-03-01T09:30' };
const problems = []; let tools = 0, runs = 0;
await Promise.all(files.map(async file => {
  const src = fs.readFileSync(file, 'utf8'), name = path.basename(file, '.html');
  const code = [...src.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]).join('\n;\n');
  const html = src.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<section class="content">[\s\S]*$/, '');
  let tool, app; try { tool = { html, script: new Function(PARAMS, code) }; app = boot(html, tool.script); await app.settle(); } catch { return; } // needs a real browser
  const root = app.doc.querySelector('.tool'); if (!root) return;
  tools++;
  const start = norm(root.textContent), inputs = {};
  for (const f of fields(app.doc)) {
    if (['checkbox', 'select', 'radio', 'range', 'color'].includes(f.type)) continue;
    if (f.el.value === '') inputs[f.name] = SAMPLE[f.type] ?? (f.el.placeholder || 'Hello world 123').replace(/^(e\.g\.|example:)\s*/i, '');
    else if (['text', 'textarea'].includes(f.type)) inputs[f.name] = f.el.value;
  }
  const sent = norm(JSON.stringify(inputs));
  for (const action of ['', ...actions(app.doc)]) {
    let r; try { r = await run(tool, inputs, action); } catch { continue; }
    runs++; if (r.failed || r.text.includes('(cut at')) continue;
    const have = norm(r.text), lost = [], say = t => problems.push(`${name}${action ? ` (${action})` : ''}: ${t}`);
    if (!action && Object.keys(inputs).length && !r.text.split('\n').some(l => l && !/^(Note|Message|Button used): /.test(l))) say('returns only a message, not the result');
    (function go(e) {
      for (const c of e.childNodes) {
        if (c.nodeType === 3) { const t = norm(c.data); if (t && !have.includes(t) && !start.includes(t) && !sent.includes(t)) lost.push(c.data.trim()); continue; }
        if (['script', 'style', 'select', 'option', 'button', 'svg', 'canvas'].includes(c.localName) || c.hidden || c.style.display === 'none') continue;
        if (c.localName === 'textarea' || c.localName === 'input') { if (c.readOnly && c.value && !have.includes(norm(c.value))) lost.push(c.value); continue; }
        go(c);
      }
    })(r.doc.querySelector('.tool'));
    if (lost.length) say(`shown on the page but not returned: ${lost.slice(0, 3).join(' / ').slice(0, 200)}`);
  }
}));
for (const p of problems.sort()) console.log((warn && process.env.GITHUB_ACTIONS ? '::warning::' : '') + p);
console.log(`MCP output: ${tools} tools, ${runs} runs, ${problems.length} problems`);
if (problems.length && !warn) process.exitCode = 1;
