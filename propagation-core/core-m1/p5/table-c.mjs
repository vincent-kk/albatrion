// Usage: node table-c.mjs -- probe 5b check C table: per cell earlier ms, core ms, ratio median [min, max], w from this
// probe's three calibration runs (largest distance of any round's ratio from 1), verdict by the plan's rule (a 15-round
// rerun, when present, decides an inconclusive cell), beside part 1's ratio (probe-core-6d/out5/d).
import { readFileSync, existsSync } from 'node:fs';
const d = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1/out5/d5b';
const p1 = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1/out5/d';
const read = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : undefined);
const verdictOf = (m, w) => (m * (1 + w) <= 1.06 ? 'pass' : m * (1 - w) > 1.06 ? 'fail' : 'inconclusive');
const rows = [];
for (const sc of ['commit', 'leaf-write', 'object-write', 'load-defaults', 'context-change', 'subtree-reset']) for (const n of [64, 256, 1024, 4096]) {
  const c = read(`${d}/core5-${sc}-${n}-1.json`);
  if (!c || c.unavailable) { rows.push(`| ${sc} | ${n} | ${c ? 'unavailable' : 'not run'} |`); continue; }
  let w = 0, runs = 0;
  for (const r of [1, 2, 3]) { const j = read(`${d}/calib5-${sc}-${n}-${r}.json`); if (j?.samples) { runs++; for (const s of j.samples) w = Math.max(w, Math.abs(s.ratio - 1)); } }
  let verdict = runs ? verdictOf(c.ratioMedian, w) : 'no calibration';
  const again = read(`${d}/core15-${sc}-${n}-1.json`);
  let note = '';
  if (verdict === 'inconclusive' && again) { verdict = `${verdictOf(again.ratioMedian, w)} at 15 rounds`; note = `; 15 rounds ${again.ratioMedian.toFixed(2)} [${again.ratioMin.toFixed(2)}, ${again.ratioMax.toFixed(2)}]`; }
  const part1 = read(`${p1}/core-${sc}-${n}-1.json`);
  rows.push(`| ${sc} | ${n} | ${c.earlierMs.toFixed(3)} | ${c.armMs.toFixed(3)} | ${c.ratioMedian.toFixed(2)} [${c.ratioMin.toFixed(2)}, ${c.ratioMax.toFixed(2)}]${note} | ${w.toFixed(3)} | ${verdict} | ${part1 ? part1.ratioMedian.toFixed(2) : '-'} |`);
}
console.log('| operation | n | earlier ms | core ms | ratio median [min, max] | w | verdict | part 1 |');
console.log('|---|---|---|---|---|---|---|---|');
console.log(rows.join('\n'));
