// Payment 1, C5 table: per cell the earlier bundle's and the contract path's median ms, the ratio median [min, max],
// w from probe-5c's report (its calibration where run, else part 2's), verdict by the plan's rule
// (pass when m(1+w) <= 1.06, fail when m(1-w) > 1.06, else inconclusive).
import { readFileSync } from 'node:fs';
const W = { commit: [0.041, 0.162, 0.027], 'leaf-write': [0.036, 0.069, 0.044], 'object-write': [0.028, 0.059, 0.053],
  'context-change': [0.031, 0.041, 0.037], 'subtree-reset': [0.046, 0.031, 0.034], 'load-defaults': [0.018, 0.024, 0.176] };
const verdictOf = (m, w) => (m * (1 + w) <= 1.06 ? 'pass' : m * (1 - w) > 1.06 ? 'fail' : 'inconclusive');
console.log('| operation | n | earlier ms | contract path ms | ratio median [min, max] | w | verdict |');
for (const [sc, ws] of Object.entries(W)) [64, 256, 1024].forEach((n, i) => {
  let j; try { j = JSON.parse(readFileSync(`${process.argv[2]}/core5-${sc}-${n}-1.json`, 'utf8')); } catch { console.log(`| ${sc} | ${n} | missing |`); return; }
  if (!j.samples) { console.log(`| ${sc} | ${n} | unavailable ${JSON.stringify(j.unavailable).slice(0, 80)} |`); return; }
  console.log(`| ${sc} | ${n} | ${j.earlierMs.toFixed(3)} | ${j.armMs.toFixed(3)} | ${j.ratioMedian.toFixed(2)} [${j.ratioMin.toFixed(2)}, ${j.ratioMax.toFixed(2)}] | ${ws[i]} | ${verdictOf(j.ratioMedian, ws[i])} |`);
});
