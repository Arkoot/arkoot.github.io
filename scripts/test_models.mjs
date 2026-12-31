// Checks the LLM Model Picker against sums worked out here from models.json, through the MCP runner.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
execFileSync(process.execPath, [path.join(ROOT, 'scripts/build_mcp.mjs')], { stdio: 'ignore' });
const { run } = await import('../mcp/run.js'); const tool = (await import('../mcp/tools.gen.js')).default.find(t => t.slug === 'llm-model-picker');
const { models } = JSON.parse(fs.readFileSync(path.join(ROOT, 'models.json'), 'utf8'));
let bad = 0, n = 0; const check = (name, ok, got) => { n++; if (!ok) { bad++; console.error('FAIL', name, String(got ?? '').slice(0, 300)); } };
const W = { balanced: [50, 30], quality: [80, 10], cheap: [30, 60] };
for (const [suite, prio, budget, inM, outM, usual, longest, cached] of [['chat', 'balanced', 500, 50, 10, 3000, 100000, 0], ['code', 'quality', 1000, 200, 20, 60000, 400000, 70], ['cost', 'cheap', 300, 400, 20, 1000, 8000, 0], ['chat', 'quality', 5000, 30, 5, 300000, 900000, 50]]) {
  const text = (await run(tool, { suite, prio, budget, inM, outM, usual, longest, cached })).text, key = suite === 'code' ? 'code' : 'chat', name = `${suite}/${prio}`;
  const best = Math.max(...models.map(m => m[key]?.rating ?? 0)), want = [];
  for (const m of models) {
    const p = m.long && usual > m.long.over ? m.long : m.price;
    const cost = inM * (1 - cached / 100) * p.input + inM * cached / 100 * p.cached + outM * p.output;
    if (cost > budget || m.context < longest || !m[key]) { check(`${name} leaves out ${m.name}`, text.includes(`| ${m.name} | `) && !new RegExp(`\\| \\d+ \\| ${m.name.replace('.', '\\.')} \\|`).test(text)); continue; }
    const q = 200 / (1 + 10 ** ((best - m[key].rating) / 400)), [a, b] = W[prio];
    want.push({ name: m.name, cost, total: (q * a + (100 - cost / budget * 100) * b) / (a + b) });
  }
  want.sort((x, y) => y.total - x.total || x.cost - y.cost);
  check(`${name} winner`, !want.length || text.includes(`Best match: ${want[0].name}\n`), text);
  want.forEach((w, i) => check(`${name} row ${i + 1}`, text.includes(`| ${i + 1} | ${w.name} | `) && text.includes('$' + w.cost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })), JSON.stringify(w)));
}
let t = (await run(tool, { open: true })).text; check('open weights only', models.filter(m => !m.open).every(m => t.includes(`| ${m.name} | `)) && t.includes('closed weights'), t);
t = (await run(tool, { own: `${models[0].name}, 100, 100\n${models[1].name}, 10, 10`, budget: 100000 })).text; check('own scores', t.includes(`Best match: ${models[0].name}`) && t.includes('100.0 (yours)'), t);
if (bad) process.exitCode = 1; console.log(`Model picker: ${n - bad} of ${n} checks passed`);
