// Usage: node sum.mjs <compare.txt>...  Sums disagreement counts per property (the part before @) from compare-arr's kinds line.
import { readFileSync } from 'node:fs';
for (const f of process.argv.slice(2)) {
  const line = readFileSync(f, 'utf8').split('\n').find((l) => l.startsWith('kinds '));
  const head = readFileSync(f, 'utf8').split('\n').find((l) => l.startsWith('compare-arr')) ?? '';
  if (!line) { console.log(f, 'no kinds line'); continue; }
  const kinds = JSON.parse(line.slice(6));
  const sum = {};
  for (const [k, v] of Object.entries(kinds)) { const p = k.split('@')[0]; sum[p] = (sum[p] ?? 0) + v[0]; }
  console.log(f.split('/').pop(), head.match(/disagreements=\d+/)?.[0], JSON.stringify(sum));
}
