import { fileURLToPath as localPath } from 'node:url';
// Usage: node table-d.mjs -- check D table: per cell earlier ms, core ms, ratio median [min, max], w from the three
// calibration runs (largest distance of any round's ratio from 1), verdict by the plan's rule, and reference ratios.
import { readFileSync, existsSync } from 'node:fs';
const d = localPath(new URL('../../out/legacy-traces/d', import.meta.url));
const rebuilt = { commit: [10.4, 25.7, 25.5], 'leaf-write': [4.97, 6.10, 6.06], 'subtree-reset': [6.95, 12.3, 21.7], load: [3.82, 5.13, 8.12], 'load-defaults': [47.2, 201, 1478], 'object-write': [7.02, 8.66, 10.4], 'context-change': [5.47, 6.64, 9.46] };
const bare = { commit: [0.143, null, 0.600], 'leaf-write': [0.070, null, 0.107], 'load-defaults': [0.227, null, 0.269], load: [0.094, null, 0.085], 'subtree-reset': [0.141, null, 0.447] };
const sizes = [64, 256, 1024, 4096];
const rows = [];
for (const sc of ['commit', 'leaf-write', 'object-write', 'load', 'load-defaults', 'context-change', 'subtree-reset']) for (const [i, n] of sizes.entries()) {
  const f = `${d}/core-${sc}-${n}-1.json`;
  if (!existsSync(f)) { rows.push(`| ${sc} | ${n} | not run |`); continue; }
  const c = JSON.parse(readFileSync(f, 'utf8'));
  if (c.unavailable) { rows.push(`| ${sc} | ${n} | unavailable: ${JSON.stringify(c.unavailable).slice(0, 80)} |`); continue; }
  let w = 0, calib = 0;
  for (const r of [1, 2, 3]) { const g = `${d}/calib-${sc}-${n}-${r}.json`; if (!existsSync(g)) continue; const j = JSON.parse(readFileSync(g, 'utf8')); if (j.samples) { calib++; for (const s of j.samples) w = Math.max(w, Math.abs(s.ratio - 1)); } }
  const m = c.ratioMedian;
  const verdict = calib === 0 ? 'no calibration' : m * (1 + w) <= 1.06 ? 'pass' : m * (1 - w) > 1.06 ? 'fail' : 'inconclusive';
  const rb = i < 3 ? rebuilt[sc]?.[i] : undefined; const bc = i < 3 ? bare[sc]?.[i] : undefined;
  rows.push(`| ${sc} | ${n} | ${c.earlierMs.toFixed(3)} | ${c.armMs.toFixed(3)} | ${m.toFixed(2)} [${c.ratioMin.toFixed(2)}, ${c.ratioMax.toFixed(2)}] | ${w.toFixed(3)} (${calib} runs) | ${verdict} | ${rb ?? '-'} | ${bc ?? '-'} | ${bc != null ? (m - bc).toFixed(2) : '-'} | ${c.operationsPerSlot[0]} |`);
}
console.log('| operation | n | earlier ms | core ms | ratio median [min, max] | w | verdict | rebuilt (ratio-1210) | bare core (probe C) | edge cost | ops/slot |');
console.log('|---|---|---|---|---|---|---|---|---|---|---|');
console.log(rows.join('\n'));
