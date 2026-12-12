// Item 4 summary: per scenario, calls by stage (basename -> stage from the directory it lives in) and growth class.
import { readFileSync, readdirSync, statSync } from 'node:fs';
const S = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15';
const stage = {};
const walk = (dir, name) => { for (const f of readdirSync(dir)) { const p = `${dir}/${f}`; if (statSync(p).isDirectory()) { if (f !== '__tests__') walk(p, name); } else stage[f] ??= name; } };
walk(`${S}/settle/propagation`, 'compute'); walk(`${S}/settle/publish`, 'publish'); walk(`${S}/settle/entries`, 'entries');
walk('/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/settle/publish', 'productPublish');
const cls = (a) => { const r1 = a[1] / a[0], r2 = a[2] / a[1]; if (a[2] - a[0] <= 4) return 'const'; if (r2 > 1.5 && a[2] > 4 * a[1] * 0.9 && a[2] > 2 * a[0]) return r2 > 6 ? 'superlinear' : 'linear-n'; return 'grows'; };
for (const f of readdirSync(`${S}/scratchAH/counts`).filter((f) => f.endsWith('.json')).sort()) {
  const { rows } = JSON.parse(readFileSync(`${S}/scratchAH/counts/${f}`, 'utf8'));
  const g = {};
  const growers = [];
  for (const [k, r] of Object.entries(rows)) {
    const st = stage[k.split('@')[1]] ?? 'other';
    g[st] ??= [0, 0, 0]; r.forEach((c, i) => (g[st][i] += c));
    if (r[2] - r[0] > 8 && st !== 'other') growers.push(`${k}:${r.join('/')}`);
  }
  growers.sort((a, b) => Number(b.split(':')[1].split('/')[2]) - Number(a.split(':')[1].split('/')[2]));
  console.log(f.replace('.json', ''), Object.entries(g).map(([s, a]) => `${s} ${a.join('/')}`).join('; '), '| growing:', growers.slice(0, 4).join(' '));
}
