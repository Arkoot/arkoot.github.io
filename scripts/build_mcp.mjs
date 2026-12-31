// Builds the tool catalogue for the MCP server (functions/mcp.js) from tools.json and tools/*.html.
// Every tool is run once with its default values. One that cannot run without a browser is still
// listed, but as "website only", so a new tool can never break the server.
//   node scripts/build_mcp.mjs [--report]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { run, describe, boot, actions, rowInputs } from '../mcp/run.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8'));
const tools = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools.json'), 'utf8'));
const pop = new Map(config.popular.map((s, i) => [s, i]));
tools.sort((a, b) => (pop.get(a.slug) ?? 999) - (pop.get(b.slug) ?? 999));
// Need a screen, sound, a keyboard or a person: nothing useful to return as text.
const BROWSER_ONLY = new Set(['stopwatch-timer', 'typing-speed-test', 'reaction-time-test', 'keyboard-tester', 'online-metronome', 'text-to-speech', 'favicon-generator', 'svg-to-png-converter', 'screen-resolution-checker', 'pomodoro-timer',
  // Passwords should not be sent to a server, and XML needs a full XML parser.
  'aes-encrypt-decrypt', 'password-strength-checker', 'xml-formatter']);
const NEEDS_SCREEN = /accept="image|speechSynthesis|(text|application)\/xml/;
const PARAMS = 'window,document,navigator,location,performance,setTimeout,setInterval,clearTimeout,clearInterval,requestAnimationFrame,cancelAnimationFrame,getComputedStyle,matchMedia,alert,confirm,prompt,Event,Blob,URL,fetch,globalThis,self,crypto,Option,DOMParser';

// Descriptions are written for the website. Claims about the browser are not true here, so drop them.
const plain = d => {
  const claim = /\b(?:in|inside) (?:your|the) browser|\bupload(?:ed|s)?\b|\bsign-?up\b|\bprivate(?:ly)?\b|\binstall\b|\bstored\b/i;
  const parts = d.split(/(?<=[.!?])\s+/).filter((x, i) => i === 0 || !(claim.test(x) || /^(?:it'?s |100% )?free\b/i.test(x)));
  parts[0] = parts[0].replace(/[,:]?\s*(?:and |all |right |that )?(?:runs?|works?|made|done|entirely|calculated|processed)?\s*(?:privately |locally |entirely |right )*in your browser\b/gi, '').replace(/,?\s*(?:and |with )?(?:no sign-?up(?: needed)?|no uploads?|nothing (?:is )?uploaded)/gi, '').replace(/^free,? (?:and )?(?:private |online )*(\w)/i, (m, c) => c.toUpperCase()).replace(/,? free and private\b/gi, '').replace(/[.,;:\s]*$/, '.');
  return parts.join(' ');
};
const webOnly = [];
// The schema shown when a tool is listed under its own name. Defaults taken from today's date would be stale tomorrow, so drop them.
const THIS_YEAR = String(new Date().getUTCFullYear()), NOW = String(Math.floor(Date.now() / 1e7));
function schemaFor(props, acts, rows) {
  const properties = {}, fixed = v => typeof v !== 'string' || !(v.includes(THIS_YEAR) || v.startsWith(NOW) || v.length > 80);
  for (const [k, p] of Object.entries({ ...props, ...rows })) { const { default: d, ...q } = p; properties[k] = d !== undefined && fixed(d) ? { ...q, default: d } : q; if (q.description?.length > 300) properties[k].description = q.description.slice(0, 297) + '...'; }
  const choices = acts.filter(a => !/^(clear|reset|swap|load|add|remove|delete|start|stop|show|use )/i.test(a) && !/sample|example/i.test(a));
  if (choices.length > 1 && choices.length < 16 && !properties.action) properties.action = { type: 'string', enum: choices, description: 'What to do. Leave out for the usual result.' };
  return { type: 'object', properties, additionalProperties: !!rows };
}
const entries = await Promise.all(tools.map(async t => {
  const src = fs.readFileSync(path.join(ROOT, 'tools', t.slug + '.html'), 'utf8');
  const code = [...src.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]).join('\n;\n');
  const html = src.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<section class="content">[\s\S]*$/, '').trim();
  const e = { slug: t.slug, name: t.name, description: plain(t.description), category: t.category, code: null, html: null };
  let why = BROWSER_ONLY.has(t.slug) || NEEDS_SCREEN.test(src) ? 'needs a screen' : '';
  if (!why) {
    try {
      const script = new Function(PARAMS, code);
      await run({ html, script }, {});
      const app = boot(html, script); await app.settle();
      const props = describe(app.doc).properties, acts = actions(app.doc);
      if (!Object.keys(props).length && !acts.length) why = 'no inputs';
      else Object.assign(e, { html, code, schema: schemaFor(props, acts, await rowInputs(app)) });
    } catch (err) { why = 'error: ' + err.message; }
  }
  if (why) webOnly.push([t.slug, why]);
  return e;
}));
const body = entries.map(e => `  { slug: ${JSON.stringify(e.slug)}, name: ${JSON.stringify(e.name)}, description: ${JSON.stringify(e.description)}, category: ${JSON.stringify(e.category)}` +
  (e.code ? `,\n    schema: ${JSON.stringify(e.schema)},\n    html: ${JSON.stringify(e.html)},\n    script: function (${PARAMS}) {\n${e.code}\n    } }` : ' }')).join(',\n');
fs.writeFileSync(path.join(ROOT, 'mcp', 'tools.gen.js'), `// Generated by scripts/build_mcp.mjs. Do not edit.\nexport const SITE = ${JSON.stringify(process.env.SITE_URL || config.site_url || 'https://utilstool.pages.dev/')};\nexport const NAME = ${JSON.stringify(config.site_name)};\nexport const FEATURED = ${JSON.stringify(config.mcp_tools)};\nexport default [\n${body}\n];\n`);
if (process.argv.includes('--count')) console.log(entries.length - webOnly.length); else console.log(`MCP: ${entries.length - webOnly.length} of ${entries.length} tools can run; ${webOnly.length} are website only`);
if (process.argv.includes('--report')) for (const [s, w] of webOnly) console.log(`  ${s}: ${w}`);
const lost = config.mcp_tools.filter(s => !entries.find(e => e.slug === s)?.code);
if (lost.length) { console.error('mcp_tools in config.json lists tools that cannot run: ' + lost.join(', ')); process.exit(1); }
if (entries.length - webOnly.length < entries.length * 0.6) { console.error('Too few tools can run. Something is broken in mcp/dom.js or mcp/run.js.'); process.exit(1); }
