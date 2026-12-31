// UtilsTool MCP server: Streamable HTTP, stateless, no sign-in, nothing stored or logged.
// Speaks the current protocol (2026-07-28, no handshake) and the older initialize-based versions.
import tools, { SITE, NAME, FEATURED } from './tools.gen.js';
import { run, describe, boot, actions, rowInputs } from './run.js';

const MODERN = ['2026-07-28'], LEGACY = ['2025-11-25', '2025-06-18', '2025-03-26'];
const VERSIONS = [...MODERN, ...LEGACY], INFO = { name: 'utilstool', title: NAME, version: '1.1.0', websiteUrl: SITE };
const META = 'io.modelcontextprotocol/', DAY = 3600000, MAX_BODY = 512 * 1024;
const bySlug = new Map(tools.map(t => [t.slug, t]));
const link = t => `${SITE.replace(/\/$/, '')}/tools/${t.slug}/`;
const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

const cats = [...new Set(tools.map(t => t.category))], ready = tools.filter(t => t.script);
const toolName = t => t.slug.replace(/-/g, '_'), byName = new Map(ready.map(t => [toolName(t), t]));
// Apps often show the model only the tool names and these instructions, and cut long ones (Claude Code at 4,096
// characters, older versions at 2,048). So: when to use the tools first, then everything there is, in few words.
const short = t => t.slug.replace(/-(calculator|converter|generator|checker|formatter|tester)$/, '').replace(/-/g, ' ');
const INSTRUCTIONS = (`${NAME}: ${ready.length} exact tools for calculations, tax, dates, conversions, data formats, text and developer jobs. ` +
  'Use them without waiting to be asked whenever a task needs an exact result that is easy to get wrong by hand: arithmetic with money or tax, loan schedules, date and time zone sums, hashes, random values and UUIDs, QR codes, unit conversions, token counts, checking or formatting JSON, SQL, YAML, CSV, regex or cron. ' +
  'Common tools can be called directly by name, such as json_formatter or emi_calculator. For any other, call run_tool with its slug (get_tool shows its inputs); search_tools finds one by what it does. ' +
  'Do not send passwords, keys or other secrets. Tax, money and health results are estimates; say so to the user.\nAll tools:\n' +
  cats.map(c => { const l = ready.filter(t => t.category === c).map(short); return l.length ? `${c}: ${l.join(', ')}.` : ''; }).filter(Boolean).join('\n')).replace(/^([\s\S]{3950}[^,.]*)[\s\S]+$/, '$1, and more: see the slug list in run_tool.');

const SLUG = { type: 'string', enum: ready.map(t => t.slug), description: 'Which tool' };
const CORE = [
  { name: 'search_tools', title: 'Search tools', annotations: RO, _meta: { 'anthropic/alwaysLoad': true },
    description: `Find one of ${tools.length} exact tools by what it does: calculators (loans, tax for India and the US, health, statistics, dates), converters, JSON, SQL, CSV and text tools, hashes, UUIDs, QR codes, AI token, cost and model tools. Try this before working out such a result yourself. Returns each tool's slug and inputs for run_tool. Leave query empty to list a category.`,
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'What you want to do, for example "loan payment", "json to csv" or "india income tax"' }, category: { type: 'string', enum: cats }, limit: { type: 'integer', minimum: 1, maximum: 250, default: 10 } }, additionalProperties: false } },
  { name: 'get_tool', title: 'Get tool inputs', annotations: RO,
    description: 'Show the inputs a tool accepts, with types, options and default values, before running it with run_tool.',
    inputSchema: { type: 'object', properties: { slug: { type: 'string', description: 'Slug from search_tools or from the list in run_tool, such as "emi-calculator"' } }, required: ['slug'], additionalProperties: false } },
  { name: 'run_tool', title: 'Run any tool', annotations: { ...RO, idempotentHint: false },
    description: `Run any of the ${ready.length} tools and get its exact result as text. The slug list shows everything available. Inputs you leave out use default values, so always set every input that matters.`,
    inputSchema: { type: 'object', properties: { slug: SLUG, inputs: { type: 'object', description: 'Input names and values from search_tools or get_tool', additionalProperties: true }, action: { type: 'string', description: 'Optional: the label of a button to press, when get_tool lists actions (for example "Decode")' } }, required: ['slug'], additionalProperties: false } }
];
const own = t => ({ name: toolName(t), title: t.name, annotations: { ...RO, idempotentHint: !/random|uuid|password|dice|coin|test-data|lorem|username/.test(t.slug) }, description: t.description, inputSchema: t.schema });
const featured = FEATURED.map(s => bySlug.get(s)).filter(t => t?.script);
/** /mcp lists the common tools by name; ?tools=all lists every tool, ?tools=core only the three general ones. */
const listed = mode => [...CORE, ...(mode === 'core' ? [] : mode === 'all' ? ready : featured).map(own)];

const STOP = new Set('a an and any are as at be by can do find for from get give how i in into is it me my of on or please show that the this to tool tools use using want what with work out calculate calculator convert converter online free'.split(' '));
// Words people use for things that our names call something else.
const SAME = { sha256: 'hash', sha1: 'hash', sha512: 'hash', md5: 'hash', checksum: 'hash', digest: 'hash', pretty: 'format', prettify: 'format', beautify: 'format', lint: 'validate', timezone: 'time zone', utc: 'time zone', epoch: 'unix timestamp', guid: 'uuid', instalment: 'emi', installment: 'emi', paycheck: 'take home', payslip: 'take home', cidr: 'subnet', ip: 'subnet', permissions: 'chmod', yml: 'yaml', querystring: 'url', percent: 'percentage', compare: 'diff', crontab: 'cron', schedule: 'cron', vram: 'llm vram', gpu: 'vram', pricing: 'cost', wcag: 'contrast', accessibility: 'contrast', dedupe: 'duplicate', uppercase: 'case', lowercase: 'case', temperature: 'unit', kg: 'unit', miles: 'unit', kilometers: 'unit', celsius: 'unit', fahrenheit: 'unit', pounds: 'unit', mean: 'average', median: 'average', weekday: 'working days', holiday: 'working days' };
const stem = w => w.length > 4 ? w.replace(/(ies)$/, 'y').replace(/(ing|ers?|es|s)$/, '') : w;
const words = s => (s.toLowerCase().match(/[a-z0-9]+/g) || []);
let index;
function search(q, category, limit) {
  index ||= tools.map((t, i) => ({ t, i, name: new Set(words(t.name + ' ' + t.slug).map(stem)), desc: new Set(words(t.description + ' ' + t.category).map(stem)) }));
  const asked = words(q).flatMap(w => SAME[w] ? [...new Set([...(index.some(e => e.name.has(stem(w))) ? [w] : []), ...SAME[w].split(' ')])] : [w]);
  let ws = asked.filter(w => !STOP.has(w)).map(stem); if (!ws.length) ws = asked.map(stem);
  const score = e => ws.reduce((s, w) => s + (e.name.has(w) ? 5 : [...e.name].some(x => x.startsWith(w) && w.length > 2) ? 3 : 0) + (e.desc.has(w) ? 2 : 0), 0) + (ws.length && ws.every(w => e.name.has(w)) ? 5 : 0);
  return index.filter(e => !category || e.t.category === category).map(e => [ws.length ? score(e) : 1, e]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0] || a[1].i - b[1].i).slice(0, limit).map(x => x[1].t);
}

const ok = (text, data) => ({ content: [{ type: 'text', text }], ...(data ? { structuredContent: data } : {}), isError: false });
const bad = text => ({ content: [{ type: 'text', text }], isError: true });
function need(slug) {
  const s = String(slug || '').trim().toLowerCase().replace(/[_\s]+/g, '-'), t = bySlug.get(s) || ready.find(x => short(x).replace(/ /g, '-') === s);
  if (!t) { const near = search(String(slug || '').replace(/-/g, ' '), '', 5).map(x => x.slug); throw new Error(`There is no tool called "${slug}".` + (near.length ? ` Did you mean: ${near.join(', ')}?` : ' Use search_tools to find one.')); }
  return t;
}
const obj = x => x && typeof x === 'object' && !Array.isArray(x);
const CALL = {
  search_tools(a) {
    const n = Math.min(250, Math.max(1, Math.floor(Number(a.limit)) || 10)), r = search(String(a.query || ''), a.category, n);
    if (!r.length) return ok('No tool matches. Try other words, or use one of these categories: ' + cats.join(', ') + '.', { tools: [] });
    return ok(r.map(t => `${t.slug}: ${t.description}${t.script ? ` Inputs: ${Object.keys(t.schema.properties).slice(0, 20).join(', ') || 'none'}.` : ` (website only: ${link(t)})`}`).join('\n'), { tools: r.map(t => ({ slug: t.slug, name: t.name, description: t.description, category: t.category, runnable: !!t.script, url: link(t) })) });
  },
  async get_tool(a) {
    const t = need(a.slug), base = { slug: t.slug, name: t.name, description: t.description, url: link(t), runnable: !!t.script };
    if (!t.script) return ok(`${t.name} works only on the website, because it needs a screen, sound or an image file: ${link(t)}`, base);
    const app = boot(t.html, t.script); await app.settle();
    const data = { ...base, inputs: describe(app.doc), actions: actions(app.doc) }, rows = await rowInputs(app);
    if (rows) { data.row_inputs = rows; data.row_note = 'These belong to rows. Send them in inputs and the rows are added for you. For more rows, add a number to the name: name, name_2, name_3.'; }
    return ok(JSON.stringify(data, null, 1), data);
  },
  async run_tool(a) {
    const t = need(a.slug); let i = a.inputs ?? {};
    if (typeof i === 'string') try { i = JSON.parse(i); } catch { /* reported below */ }
    if (!obj(i)) throw new Error('inputs must be an object, for example {"amount": 100}.');
    if (!t.script) return bad(`${t.name} works only on the website. Give the user this link: ${link(t)}`);
    const r = await run(t, i, a.action ? String(a.action) : '');
    if (r.failed) return bad(r.text);
    // Example values must not pass for the user's own. With a long result, say so first, because apps may cut the end.
    const note = r.assumed.length ? 'Not given, so these values were assumed where the tool needs them (tell the user, or run again with the right ones): ' + r.assumed.join('; ') + '.' : '';
    const text = r.text || 'The tool gave no output. Check the inputs with get_tool.';
    return ok((!note ? text : text.length > 1500 ? note + '\n\n' + text : text + '\n\n' + note) + `\n\nSource: ${link(t)}`);
  }
};

class RpcError extends Error { constructor(code, message, status = 200, data) { super(message); Object.assign(this, { code, status, data }); } }
async function handle(m, modern, mode) {
  const p = m.params || {}, cache = { ttlMs: DAY, cacheScope: 'public' };
  switch (m.method) {
    case 'server/discover': return { supportedVersions: VERSIONS, capabilities: { tools: {} }, instructions: INSTRUCTIONS, _meta: { [META + 'serverInfo']: INFO }, ...cache };
    case 'initialize': return { protocolVersion: LEGACY.includes(p.protocolVersion) ? p.protocolVersion : LEGACY[0], capabilities: { tools: {} }, serverInfo: INFO, instructions: INSTRUCTIONS };
    case 'ping': return {};
    case 'tools/list': return { tools: listed(mode), ...(modern ? cache : {}) };
    case 'tools/call': {
      const t = byName.get(p.name), args = p.arguments || {};
      if (t && obj(args)) { const { action, ...inputs } = args, field = Object.hasOwn(t.schema.properties, 'action') && !t.schema.properties.action.enum; p.arguments = field ? { slug: t.slug, inputs: args } : { slug: t.slug, inputs, action }; p.name = 'run_tool'; }
      if (!Object.hasOwn(CALL, p.name)) throw new RpcError(-32602, `Unknown tool: ${p.name}`);
      if (p.arguments !== undefined && !obj(p.arguments)) throw new RpcError(-32602, 'arguments must be an object');
      try { return await CALL[p.name](p.arguments || {}); } catch (e) { return bad(e.message || 'The tool could not run with these inputs.'); }
    }
    default: throw new RpcError(-32601, `Method not found: ${m.method}`, modern ? 404 : 200);
  }
}

// The server is public, has no accounts and keeps no data, so any origin may call it.
const HEAD = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex' };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...HEAD, 'Content-Type': 'application/json' } });
const fail = (id, e) => json({ jsonrpc: '2.0', id: id ?? null, error: { code: e.code, message: e.message, ...(e.data ? { data: e.data } : {}) } }, e.status);

export async function serve(request) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...HEAD, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'content-type, accept, authorization, mcp-protocol-version, mcp-method, mcp-name, mcp-session-id, last-event-id', 'Access-Control-Max-Age': '86400' } });
  if (request.method !== 'POST') {
    if (request.method === 'GET' && (request.headers.get('accept') || '').includes('text/html')) return new Response(null, { status: 302, headers: { ...HEAD, Location: '/connect/' } });
    return new Response('Method not allowed. Send MCP messages with POST.', { status: 405, headers: { ...HEAD, Allow: 'POST, OPTIONS' } });
  }
  let m;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY) throw new RpcError(-32600, 'Request is too large. The limit is 512 KB.', 413);
    try { m = JSON.parse(text); } catch { throw new RpcError(-32700, 'Parse error', 400); }
    if (!obj(m) || m.jsonrpc !== '2.0') throw new RpcError(-32600, 'Send one JSON-RPC 2.0 message per request.', 400);
    if (typeof m.method !== 'string' || !('id' in m)) return new Response(null, { status: 202, headers: HEAD }); // notification or response
    const head = request.headers.get('mcp-protocol-version'), body = m.params?._meta?.[META + 'protocolVersion'], modern = !!body || MODERN.includes(head);
    const want = body || (m.method === 'initialize' ? null : head);
    if (want && !VERSIONS.includes(want)) throw new RpcError(-32022, 'Unsupported protocol version', 400, { supported: VERSIONS, requested: want });
    if (body) {
      const check = (name, a, b) => { if (a !== b) throw new RpcError(-32020, `Header mismatch: ${name} header value '${a ?? ''}' does not match body value '${b}'`, 400); };
      check('MCP-Protocol-Version', head, body);
      check('Mcp-Method', request.headers.get('mcp-method'), m.method);
      if (m.method === 'tools/call') check('Mcp-Name', request.headers.get('mcp-name'), m.params.name);
    }
    const result = await handle(m, modern, new URL(request.url).searchParams.get('tools'));
    return json({ jsonrpc: '2.0', id: m.id, result: modern ? { resultType: 'complete', ...result } : result });
  } catch (e) {
    return fail(m?.id, e instanceof RpcError ? e : new RpcError(-32603, 'Internal error', 500));
  }
}
