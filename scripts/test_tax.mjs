// Known answers for every tax calculator (scripts/tax_tests.json). The tools run exactly as they do for MCP callers,
// so one run covers the website logic and the MCP server. Usage: node scripts/test_tax.mjs [--list-failures file]
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
execFileSync(process.execPath, [path.join(ROOT, 'scripts/build_mcp.mjs')], { stdio: 'ignore' });
const { run } = await import('../mcp/run.js'); const tools = (await import('../mcp/tools.gen.js')).default;
const suite = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/tax_tests.json'), 'utf8')).tests;
const bad = []; let n = 0;
for (const [slug, cases] of Object.entries(suite)) {
  const tool = tools.find(t => t.slug === slug);
  if (!tool) { bad.push(`${slug}: missing from the MCP server`); continue; }
  tool.html = tool.html.replaceAll(' data-mcp-zero', ''); // the known answers start from the example values on the website
  for (const { inputs, expect } of cases) {
    n++; let text; try { text = (await run(tool, inputs)).text; } catch (e) { text = 'ERROR ' + e.message; }
    const lines = text.split('\n').map(l => l.trim());
    for (const want of expect) if (!lines.includes(want)) bad.push(`${slug} ${JSON.stringify(inputs)}: expected "${want}", got "${lines.find(l => l.startsWith(want.split(':')[0])) || lines[0]}"`);
  }
}
for (const slug of tools.filter(t => t.category === 'Tax').map(t => t.slug)) if (!(suite[slug]?.length >= 3)) bad.push(`${slug}: needs at least 3 known answers`);
// The four US calculators each carry the same rate table. They must never drift apart.
const tables = ['us-income-tax-calculator', 'us-take-home-pay-calculator', 'self-employment-tax-calculator', 'us-capital-gains-tax-calculator'].map(s => (fs.readFileSync(path.join(ROOT, 'tools', s + '.html'), 'utf8').match(/function usData\(y\)\{[\s\S]*?\n(?=function|RT\()/) || [s])[0].trim());
if (new Set(tables).size !== 1) bad.push('The usData rate table differs between the US calculators');
const i = process.argv.indexOf('--list-failures'); if (i > 0) fs.writeFileSync(process.argv[i + 1], bad.map(b => '- ' + b).join('\n'));
if (bad.length) { console.error('TAX TESTS FAILED:\n  ' + bad.join('\n  ')); process.exitCode = 1; } else console.log(`Checked ${n} tax cases - OK`);
