// Usage: node prof-agg.mjs <file.cpuprofile> -- self time by function (top 12), from sample hit counts.
import { readFileSync } from 'node:fs';
const p = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const dt = (p.endTime - p.startTime) / p.samples.length;
const by = new Map();
for (const n of p.nodes) {
  const key = `${n.callFrame.functionName || '(anon)'} ${n.callFrame.url.split('/').pop()}:${n.callFrame.lineNumber + 1}`;
  by.set(key, (by.get(key) ?? 0) + n.hitCount);
}
const total = p.samples.length;
for (const [k, v] of [...by].sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(`${(100 * v / total).toFixed(1)}%\t${(v * dt / 1000).toFixed(1)}ms\t${k}`);
