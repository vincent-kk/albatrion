// Usage: node compare-b.mts <core.jsonl> <rebuilt.jsonl> [max-reports]
// Counts disagreements per property over every node of every line; prints the first cases of each kind.
import { readFileSync } from 'node:fs';
const [a, b, maxText] = process.argv.slice(2);
const A = readFileSync(a, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const B = readFileSync(b, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const names = ['path', 'value', 'outputValue', 'strategy', 'jsonSchema', 'source', 'extras', 'defaultValue', 'isRequired', 'isMisfit', 'isVisible', 'isReadOnly', 'isDisabled', 'isActive', 'type', 'schemaType', 'isNullable', 'misfits', 'isDivergent', 'watchValues', 'children'];
const counts: Record<string, number> = {};
const shown: Record<string, number> = {};
const max = Number(maxText ?? 3);
let compared = 0;
const report = (kind: string, msg: string) => {
  counts[kind] = (counts[kind] ?? 0) + 1;
  if ((shown[kind] = (shown[kind] ?? 0) + 1) <= max) console.log(`DIFF ${kind}: ${msg.slice(0, 600)}`);
};
// MODEL 63: containers compare structurally ignoring object key order; an order-only difference is counted apart.
const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon) : v !== null && typeof v === "object" ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as any)[k])])) : v;
// Probe 5b: with a 4th argument `order`, key order is compared too (raw JSON); keyOrderOnly still counts canon-equal pairs.
const C = (v: unknown) => JSON.stringify(canon(v));
const S = process.argv[5] === 'order' ? (v: unknown) => JSON.stringify(v) : C;
const RAW = JSON.stringify;
let orderOnly = 0;
for (let i = 0; i < Math.max(A.length, B.length); i++) {
  const x = A[i], y = B[i];
  if (!x || !y) { report('lines', `line ${i} missing`); continue; }
  if (S(x.label) !== S(y.label)) { report('label', `op ${i}`); break; }
  if (x.error !== y.error) report('error', `op ${i} ${S(x.label)} core=${x.error} rebuilt=${y.error}`);
  if (S(x.root) !== S(y.root)) report('root', `op ${i} ${S(x.label)}\n  core=${S(x.root)}\n  rebuilt=${S(y.root)}`);
  const ev = (e: [string, number][]) => S(e);
  if (ev(x.events) !== ev(y.events)) report('events', `op ${i} ${S(x.label)}\n  core=${ev(x.events)}\n  rebuilt=${ev(y.events)}`);
  const nx = new Map((x.nodes ?? []).map((n: unknown[]) => [n[0], n]));
  const ny = new Map((y.nodes ?? []).map((n: unknown[]) => [n[0], n]));
  if (nx.size !== ny.size) report('nodeset', `op ${i} ${S(x.label)} core=${nx.size} rebuilt=${ny.size}`);
  for (const [path, n] of ny) {
    const m = nx.get(path) as unknown[] | undefined;
    if (!m) { report('nodeset', `op ${i} missing ${path}`); continue; }
    for (let k = 1; k < names.length; k++) {
      compared++;
      if (C(m[k]) === C((n as unknown[])[k]) && RAW(m[k]) !== RAW((n as unknown[])[k])) orderOnly++;
      if (S(m[k]) !== S((n as unknown[])[k])) report(names[k], `op ${i} ${S(x.label)} at ${path}: core=${S(m[k])} rebuilt=${S((n as unknown[])[k])}`);
    }
  }
}
const total = Object.values(counts).reduce((p, c) => p + c, 0);
console.log(`compare-b ${a.split('/').pop()} lines=${A.length} compared=${compared} disagreements=${total} ${RAW(counts)} keyOrderOnly=${orderOnly}`);
