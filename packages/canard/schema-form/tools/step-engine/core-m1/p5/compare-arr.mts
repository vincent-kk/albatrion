// Usage: node compare-arr.mts <new.jsonl> <product.jsonl> [max-reports]
// Payment 2, unit AH: compares trace-arr.mts traces (contract path against the product's engine, hook off), key order
// included. A disagreement kind is the differing property and the operation kind (verb, write, load...). Prints the
// first cases of each kind and, per kind, the earliest operation index (the smallest prefix that reproduces it).
import { readFileSync } from 'node:fs';
const [a, b, maxText] = process.argv.slice(2);
const A = readFileSync(a, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const B = readFileSync(b, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const names = ['path', 'value', 'outputValue', 'strategy', 'jsonSchema', 'source', 'extras', 'defaultValue', 'isRequired', 'isMisfit', 'isVisible', 'isReadOnly', 'isDisabled', 'isActive', 'type', 'schemaType', 'isNullable', 'misfits', 'isDivergent', 'watchValues', 'children', 'name', 'depth'];
const counts: Record<string, number> = {};
const first: Record<string, number> = {};
const shown: Record<string, number> = {};
const max = Number(maxText ?? 2);
const S = (v: unknown) => JSON.stringify(v);
const opKind = (label: any) => String(label?.[0]);
let compared = 0;
let firstDivergence = -1;
const report = (field: string, i: number, label: unknown, msg: string) => {
  const kind = `${field}@${opKind(label)}`;
  counts[kind] = (counts[kind] ?? 0) + 1;
  if (first[kind] === undefined) first[kind] = i;
  if (firstDivergence < 0) firstDivergence = i;
  if ((shown[kind] = (shown[kind] ?? 0) + 1) <= max) console.log(`DIFF ${kind}: op ${i} ${S(label).slice(0, 200)} ${msg.slice(0, 500)}`);
};
for (let i = 0; i < Math.max(A.length, B.length); i++) {
  const x = A[i], y = B[i];
  if (!x || !y) { report('lines', i, null, 'missing'); continue; }
  if (S(x.label) !== S(y.label)) { report('label', i, x.label, ''); break; }
  if (x.error !== y.error) report('error', i, x.label, `new=${x.error} product=${y.error}`);
  if (S(x.result) !== S(y.result)) report('result', i, x.label, `new=${S(x.result)} product=${S(y.result)}`);
  if (S(x.root) !== S(y.root)) report('root', i, x.label, `\n  new=${S(x.root)}\n  product=${S(y.root)}`);
  if (S(x.events) !== S(y.events)) report('events', i, x.label, `\n  new=${S(x.events).slice(0, 400)}\n  product=${S(y.events).slice(0, 400)}`);
  const nx = new Map((x.nodes ?? []).map((n: unknown[]) => [n[0], n]));
  const ny = new Map((y.nodes ?? []).map((n: unknown[]) => [n[0], n]));
  if (nx.size !== ny.size) report('nodeset', i, x.label, `new=${nx.size} product=${ny.size}`);
  for (const [path, n] of ny) {
    const m = nx.get(path) as unknown[] | undefined;
    if (!m) { report('nodeset', i, x.label, `new lacks ${path}`); continue; }
    for (let k = 1; k < names.length; k++) {
      compared++;
      if (S(m[k]) !== S((n as unknown[])[k])) report(names[k], i, x.label, `at ${path}: new=${S(m[k])} product=${S((n as unknown[])[k])}`);
    }
  }
}
const total = Object.values(counts).reduce((p, c) => p + c, 0);
console.log(`compare-arr ${a.split('/').pop()} lines=${A.length} compared=${compared} disagreements=${total} firstDivergence=${firstDivergence}`);
console.log(`kinds ${S(Object.fromEntries(Object.keys(counts).sort().map((k) => [k, [counts[k], first[k]]])))}`);
