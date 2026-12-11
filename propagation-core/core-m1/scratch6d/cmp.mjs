// node scratch6d/cmp.mjs <before.json> <after.json> [files only in after]: tests whose status changed, with category.
import { readFileSync } from 'node:fs';
const [a, b] = process.argv.slice(2);
const load = (p) => { const m = new Map(); for (const f of JSON.parse(readFileSync(p, 'utf8')).testResults) for (const t of f.assertionResults) m.set(f.name.replace(/.*schema-form\//, '') + ' :: ' + t.fullName, { s: t.status, msg: (t.failureMessages?.[0] ?? '').split('\n')[0].slice(0, 200) }); return m; };
const A = load(a), B = load(b), base = load('out6d/base.json');
let up = 0, down = 0;
for (const [k, v] of B) {
  const w = A.get(k);
  if (!w || w.s === v.s) continue;
  if (v.s === 'passed') up++; else down++;
  console.log(`${w.s} -> ${v.s} [base ${base.get(k)?.s}] ${k.slice(0, 200)}${v.s === 'failed' ? '\n      ' + v.msg : ''}`);
}
console.log(`up ${up} down ${down}`);
