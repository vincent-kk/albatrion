// Usage: node pick.mjs <dir> <name substrings comma list>: per counts file, the rows whose key contains a substring, and the total.
import { readFileSync, readdirSync } from 'node:fs';
const [dir, names] = process.argv.slice(2);
for (const f of readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
  const { rows } = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'));
  const total = Object.values(rows).reduce((s, r) => s.map((x, i) => x + r[i]), [0, 0, 0]);
  const picked = Object.entries(rows).filter(([k]) => names.split(',').some((n) => k.includes(n))).map(([k, r]) => `${k.split('@')[0]}=${r.join('/')}`);
  console.log(f.replace('.json', ''), 'total', total.join('/'), picked.join(' '));
}
