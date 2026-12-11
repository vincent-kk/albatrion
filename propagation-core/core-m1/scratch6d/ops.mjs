// node scratch6d/ops.mjs <instrument.jsonl> [pattern]: tests whose core roots hit a not-implemented operation, by file.
import { readFileSync } from 'node:fs';
const [p, pat = ''] = process.argv.slice(2);
const byFile = new Map();
for (const l of readFileSync(p, 'utf8').trim().split('\n')) {
  const j = JSON.parse(l);
  if (j.kind !== 'test') continue;
  const ops = Object.keys(j.opNotImplemented ?? {}).filter((k) => k.includes(pat));
  if (!ops.length) continue;
  const f = j.file.replace(/.*schema-form\//, '');
  byFile.set(f, [...(byFile.get(f) ?? []), `${ops.join(',')} :: ${j.name.slice(0, 90)}`]);
}
for (const [f, t] of byFile) { console.log(f); for (const x of t) console.log('   ' + x); }
