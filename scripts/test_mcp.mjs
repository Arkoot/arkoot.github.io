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

let r = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } });
check('initialize keeps the client version', r.json.result?.protocolVersion === '2025-06-18' && r.type.includes('application/json'), r);
r = await rpc('initialize', { protocolVersion: '1999-01-01' }); check('initialize offers a known version', r.json.result?.protocolVersion === '2025-11-25', r);
r = await post({ jsonrpc: '2.0', method: 'notifications/initialized' }); check('notification gets 202', r.status === 202 && !r.json, r);
r = await rpc('ping'); check('ping', JSON.stringify(r.json.result) === '{}', r);
r = await rpc('tools/list'); check('three tools', r.json.result.tools.length === 3 && r.json.result.tools.every(t => t.inputSchema.type === 'object'), r);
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
x = await run('rice-score-calculator', { foo: 1 }); check('a wrong row input is explained briefly', x.isError && !/reach_3/.test(x.content[0].text), x);
const two = await Promise.all([run('emi-calculator', { loan_amount: 100000, annual_interest_rate: 0, tenure: 10 }), run('emi-calculator', { loan_amount: 240000, annual_interest_rate: 0, tenure: 10 })]);
check('calls do not mix', /833\.33/.test(two[0].content[0].text) && /2,?000/.test(two[1].content[0].text), two);
console.log(`MCP tests: ${n - bad} of ${n} passed${live ? ' on ' + live : ''}`); process.exitCode = bad ? 1 : 0;
