// Known-answer and protocol tests for the MCP server. Runs in the deploy, before publishing.
// With a URL argument it tests a live server: node scripts/test_mcp.mjs https://utilstool.pages.dev/mcp
const live = process.argv[2]; const send = live ? (o => fetch(live, o)) : (o => server.serve(new Request('http://localhost/mcp', o)));
const server = live ? null : await import('../mcp/server.js');
const V = '2026-07-28', META = 'io.modelcontextprotocol/protocolVersion';
let bad = 0, n = 0; const check = (name, ok, got) => { n++; if (!ok) { bad++; console.error('FAIL', name, got === undefined ? '' : JSON.stringify(got).slice(0, 400)); } };
const post = async (body, headers = {}) => { const r = await send({ method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) }); const t = await r.text(); return { status: r.status, type: r.headers.get('content-type'), json: t ? JSON.parse(t) : null }; };
const rpc = (method, params = {}, headers) => post({ jsonrpc: '2.0', id: 7, method, params }, headers);
const modern = (method, params = {}, h = {}) => rpc(method, { ...params, _meta: { [META]: V } }, { 'mcp-protocol-version': V, 'mcp-method': method, ...(params.name ? { 'mcp-name': params.name } : {}), ...h });
const run = async (slug, inputs, action) => (await rpc('tools/call', { name: 'run_tool', arguments: { slug, inputs, ...(action ? { action } : {}) } })).json.result;

const J = { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }) };
let r = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } });
check('initialize keeps the client version', r.json.result?.protocolVersion === '2025-06-18' && r.type.includes('application/json'), r);
r = await rpc('initialize', { protocolVersion: '1999-01-01' }); check('initialize offers a known version', r.json.result?.protocolVersion === '2025-11-25', r);
r = await post({ jsonrpc: '2.0', method: 'notifications/initialized' }); check('notification gets 202', r.status === 202 && !r.json, r);
r = await rpc('ping'); check('ping', JSON.stringify(r.json.result) === '{}', r);
r = await rpc('tools/list'); const T = r.json.result.tools, names = T.map(t => t.name);
check('common tools are listed by name', T.length > 25 && T.length < 45 && ['search_tools', 'get_tool', 'run_tool', 'json_formatter', 'emi_calculator'].every(x => names.includes(x)) && new Set(names).size === T.length, names);
const every = (await (live ? fetch(live + '?tools=all', J) : server.serve(new Request('http://localhost/mcp?tools=all', J))).then(x => x.json())).result.tools;
check('?tools=all lists every tool', every.length > 180 && T.every(t => every.some(x => x.name === t.name)), every.length);
check('names and inputs fit every client', every.every(t => /^[a-z0-9_]{1,48}$/.test(t.name) && t.description && t.inputSchema.type === 'object' && Object.keys(t.inputSchema.properties).every(k => /^[a-zA-Z0-9_.-]{1,64}$/.test(k))), every.find(t => !Object.keys(t.inputSchema.properties).every(k => /^[a-zA-Z0-9_.-]{1,64}$/.test(k)))?.name);
check('the list stays small', JSON.stringify(T).length < 48000, JSON.stringify(T).length);
r = await rpc('initialize', { protocolVersion: '2025-06-18' }); const how = r.json.result.instructions;
check('instructions name the tools and fit the 4,096 limit', how.length <= 4096 && /json/.test(how) && /india income tax/.test(how) && /cron/.test(how), how.length);
r = await rpc('tools/call', { name: 'json_formatter', arguments: { paste_your_json: '{ "a": 1 }', action: 'Minify' } }); check('a tool can be called by its own name', !r.json.result.isError && /\{"a":1\}/.test(r.json.result.content[0].text), r);
await Promise.all(Object.entries({ sha256: 'hash-generator', timezone: 'time-zone-converter', 'pretty print json': 'json-formatter', 'loan emi': 'emi-calculator', 'income tax india': 'india-income-tax-calculator', 'compare two texts': 'text-diff-checker', guid: 'uuid-generator', 'celsius to fahrenheit': 'unit-converter' }).map(async ([q, want]) => {
  const s = (await rpc('tools/call', { name: 'search_tools', arguments: { query: q, limit: 3 } })).json.result.structuredContent.tools.map(t => t.slug); check('search: ' + q, s.includes(want), s);
}));
r = await modern('server/discover'); check('discover', r.json.result?.resultType === 'complete' && r.json.result.supportedVersions.includes(V), r);
r = await modern('tools/list'); check('modern list has cache hints', r.json.result?.cacheScope === 'public' && r.json.result.resultType === 'complete', r);
r = await modern('tools/list', {}, { 'mcp-method': 'ping' }); check('header mismatch', r.status === 400 && r.json.error.code === -32020, r);
r = await rpc('tools/list', { _meta: { [META]: '1900-01-01' } }, { 'mcp-protocol-version': '1900-01-01' }); check('unsupported version', r.status === 400 && r.json.error.code === -32022 && r.json.error.data.supported.length > 1, r);
r = await modern('nope'); check('unknown method', r.status === 404 && r.json.error.code === -32601, r);
r = await post('{oops'); check('parse error', r.status === 400 && r.json.error.code === -32700, r);
r = await rpc('tools/call', { name: 'nope' }); check('unknown tool', r.json.error?.code === -32602, r);
const g = await send({ method: 'GET', headers: { accept: 'text/event-stream' } }); check('GET gives 405', g.status === 405, g.status);
r = await modern('tools/call', { name: 'search_tools', arguments: { query: 'json to csv' } }); check('search', r.json.result.structuredContent.tools[0].slug === 'json-csv-converter', r.json);

const cases = [
  ['emi-calculator', { loan_amount: 500000, annual_interest_rate: 8.5, tenure: 20 }, /4,?339\.12/],
  ['india-income-tax-calculator', { yearly_salary_before_tax: 1275000 }, /New regime tax: ₹0/],
  ['fast-ds-calculator', { undisclosed_foreign_assets_value_on_31_march_2026: 6000000, undisclosed_foreign_income: 2000000 }, /48,00,000/],
  ['hmac-generator', {}, /5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843/],
  ['qr-code-generator', {}, /<svg /],
  ['number-to-words', {}, /[a-z]{3}/]
];
for (const [slug, inputs, want] of cases) if (want) { const x = await run(slug, inputs); check(slug, !x.isError && want.test(x.content[0].text), x); }
let x = await run('emi-calculator', { nonsense: 1 }); check('unknown input is explained', x.isError && /accepts: loan_amount/.test(x.content[0].text), x);
x = await run('image-compressor', {}); check('website-only tool gives a link', x.isError && /tools\/image-compressor/.test(x.content[0].text), x);
// A tool that writes its result back into the input box must still return it, and every button and row must be reachable.
const gives = async (name, slug, inputs, action, want) => { const t = await run(slug, inputs, action); check(name, !t.isError && want.test(t.content[0].text), t); };
await Promise.all([
  gives('json-formatter returns the formatted JSON', 'json-formatter', { paste_your_json: '{"a":1,"b":[1]}' }, '', /\{\n  "a": 1,\n  "b": \[\n    1\n  \]\n\}/),
  gives('json-formatter: already formatted text', 'json-formatter', { paste_your_json: '{\n  "a": 1\n}' }, '', /Result:\n\{\n  "a": 1\n\}/),
  gives('json-formatter Minify', 'json-formatter', { input: '{ "a": 1 }' }, 'Minify', /Result:\n\{"a":1\}/),
  gives('json-error-finder returns the repair', 'json-error-finder', { paste_the_json_that_is_not_working: '{"a":[1,2,],}' }, 'Try auto-fix', /"a": \[\n    1,\n    2\n  \]/),
  gives('text-case-converter', 'text-case-converter', { your_text: 'hello world' }, 'Title Case', /Result:\nHello World/),
  gives('hashes are named', 'hash-generator', { text: 'abc' }, '', /SHA-256:\nba7816bf8f01cfea/),
  gives('the right one of two Convert buttons', 'unix-timestamp-converter', { dt: '2026-01-01T00:00:00Z' }, '', /1767225600/),
  gives('rows can be sent', 'rice-score-calculator', { feature: 'A', reach: 300, impact: '3', confidence: '0.5', effort: 4, feature_2: 'B', reach_2: 500, impact_2: '1', confidence_2: '0.8', effort_2: 1 }, '', /B: 400\nA: 112\.5/),
  gives('editable table cells are read', 'test-case-generator', { title: 'Login', title_2: 'Logout' }, '', /TC-001 \| Login[\s\S]*TC-002 \| Logout/)
]);
// Example values on a form must never pass for the user's own.
const noted = async (name, slug, inputs, want, not = /^$/) => { const t = await run(slug, inputs), s = t.content[0].text; check(name, !t.isError && want.test(s) && !not.test(s), t); };
await Promise.all([
  noted('tax: deductions that were not given count as 0', 'india-income-tax-calculator', { yearly_salary_before_tax: 1800000 }, /Not given[^\n]*80c_investments = 0; 80d_health_insurance = 0/),
  noted('tax: deductions that were given are not called assumed', 'india-income-tax-calculator', { yearly_salary_before_tax: 1800000, '80c_investments': 150000, '80d_health_insurance': 25000 }, /Old regime tax: ₹/, /Not given[^\n]*80c_inv/),
  noted('a missing main amount is reported', 'us-income-tax-calculator', { children_under_17: 1 }, /Not given[^\n]*wages_and_other_ordinary_income = 85000; pre_tax_401_ira_and_other_adjustments = 0/),
  noted('no hidden down payment', 'mortgage-calculator', {}, /Not given[^\n]*down_payment = 0/),
  noted('a long result starts with the note', 'emi-calculator', { loan_amount: 500000, annual_interest_rate: 8.5, tenure: 20, schedule_view: 'all' }, /^Not given[^\n]*tenure_unit = /),
  noted('no note when everything is given', 'hash-generator', { text: 'abc' }, /SHA-256/, /Not given/)
]);
{
  const old = async more => (await run('india-income-tax-calculator', { yearly_salary_before_tax: 1800000, ...more })).content[0].text.match(/Old regime tax: (\S+)/)?.[1];
  const [none, zero, some] = await Promise.all([old({}), old({ '80c_investments': 0, '80d_health_insurance': 0 }), old({ '80c_investments': 150000 })]);
  check('tax: leaving a deduction out equals 0, and giving it changes the tax', none && none === zero && some !== none, [none, zero, some]);
}
x = await run('rice-score-calculator', { foo: 1 }); check('a wrong row input is explained briefly', x.isError && !/reach_3/.test(x.content[0].text), x);
const two = await Promise.all([run('emi-calculator', { loan_amount: 100000, annual_interest_rate: 0, tenure: 10 }), run('emi-calculator', { loan_amount: 240000, annual_interest_rate: 0, tenure: 10 })]);
check('calls do not mix', /833\.33/.test(two[0].content[0].text) && /2,?000/.test(two[1].content[0].text), two);
console.log(`MCP tests: ${n - bad} of ${n} passed${live ? ' on ' + live : ''}`); process.exitCode = bad ? 1 : 0;
