// Scenarios for tools/benchmarks/call-counts/growth.mts. n is the number of unrelated fields or rows.
// `touches: 'constant'` changes a fixed number of fields whatever n is, so no function may do work that grows with n.
// `touches: 'n'` loads or moves n of them, so work may grow as fast as sorting them (n log n) but not faster.
export interface GrowthScenario {
  touches: 'constant' | 'n';
  schema(n: number): unknown;
  value(n: number): unknown;
  /** Return one input; call i alternates two states so repeated inputs keep changing the form. Absent for a load. */
  input?(root: any, n: number, merge: number): (i: number) => void;
}

const num = { type: 'number' };
const row = { type: 'object', properties: { a: num, b: num, c: num } };
const active = (condition: string) => ({ controls: { active: condition } });
const keyed = (n: number, value: (i: number) => unknown) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`f${i}`, value(i)]));
const flat = (n: number, more: object = {}) => ({ type: 'object', properties: { ...keyed(n, () => num), ...more } });
const list = (items: object, more: object = {}) => ({ type: 'object', properties: { on: num, rows: { type: 'array', items }, ...more } });
const rows = (n: number, value: (i: number) => unknown) => ({ on: 1, rows: Array.from({ length: n }, (_, i) => value(i)) });
const fragmentRow = { type: 'object', properties: { k: num, a: num }, allOf: [{ ...active('./k === 1'), properties: { v: num, w: num } }] };
const branch = (kind: string, key: string) => ({ properties: { kind: { type: 'string', const: kind }, [key]: num } });
const taggedRow = { type: 'object', properties: { a: num }, controls: { discriminator: 'kind' }, oneOf: [branch('x', 'p'), branch('y', 'q')] };
const formulaRow = { type: 'object', properties: { a: num, d: { ...num, controls: { derived: '../a + 1' } } } };
const inject = { controls: { inject: (value: number) => ({ '../t': value + 1 }) } };
/** An object whose n fields stay hidden beside one that shows. */
const hiding = (n: number) => ({ type: 'object', properties: { on: num, p: { type: 'object', properties: { c: num, ...keyed(n, () => ({ ...num, ...active('/on === 1') })) } } } });
const middle = (n: number) => n >> 1;
const write = (path: (n: number) => string, value: (i: number) => unknown) => (root: any, n: number) => {
  const node = root.find(path(n));
  return (i: number) => node.setValue(value(i));
};

export const growthScenarios: Record<string, GrowthScenario> = {
  'field-in-flat-form': { touches: 'constant', schema: flat, value: (n) => keyed(n, (i) => i), input: write((n) => `/f${middle(n)}`, (i) => 1e6 + i) },
  'merge-one-key': { touches: 'constant', schema: flat, value: (n) => keyed(n, (i) => i), input: (root, _, merge) => (i) => root.setValue({ f0: 1e6 + i }, merge) },
  'formula-beside-fields': { touches: 'constant', schema: (n) => flat(n, { d: { ...num, controls: { derived: '../f0 + 1' } } }), value: (n) => keyed(n, (i) => i), input: write(() => '/f0', (i) => 1e6 + i) },
  'injection-beside-fields': { touches: 'constant', schema: (n) => flat(n, { s: { ...num, ...inject }, t: num }), value: (n) => ({ ...keyed(n, (i) => i), s: 1, t: 1 }), input: write(() => '/s', (i) => 1e6 + i) },
  'gate-beside-fields': { touches: 'constant', schema: (n) => flat(n, { on: num, g0: { ...num, ...active('../on === 1') }, g1: { ...num, ...active('../on === 1') } }), value: (n) => ({ ...keyed(n, (i) => i), on: 1, g0: 1, g1: 1 }), input: write(() => '/on', (i) => i % 2) },
  'gated-injection-beside-fields': { touches: 'constant', schema: (n) => flat(n, { on: num, s: { ...num, ...inject }, t: { ...num, ...active('../on === 1') } }), value: (n) => ({ ...keyed(n, (i) => i), on: 1, s: 1, t: 1 }), input: write(() => '/s', (i) => 1e6 + i) },
  'formula-reads-undeclared-name': { touches: 'constant', schema: (n) => flat(n, { d: { ...num, controls: { derived: '../m + 1' } } }), value: (n) => ({ ...keyed(n, (i) => i), m: 1 }), input: (root, _, merge) => (i) => root.setValue({ m: 1e6 + i }, merge) },
  'watch-reads-undeclared-name': { touches: 'constant', schema: (n) => flat(n, { d: { ...num, controls: { watch: '../m' } } }), value: (n) => ({ ...keyed(n, (i) => i), m: 1 }), input: (root, _, merge) => (i) => root.setValue({ m: 1e6 + i }, merge) },
  'overwrite-brings-hidden-fields': { touches: 'n', schema: hiding, value: () => ({}), input: (root, n) => { const p = { c: 1, ...keyed(n, (i) => i) }; return (i) => root.setValue(i % 2 ? {} : { p }); } },
  'merge-brings-hidden-fields': { touches: 'n', schema: hiding, value: () => ({}), input: (root, n, merge) => { const p = { c: 1, ...keyed(n, (i) => i) }; return (i) => root.setValue({ p: i % 2 ? undefined : p }, merge); } },
  'object-beside-rows': { touches: 'constant', schema: () => list(row, { o: { type: 'object', properties: { a: num, h: { ...num, ...active('/on === 2') } } } }), value: (n) => ({ ...rows(n, (i) => ({ a: i })), o: { a: 1 } }), input: write(() => '/o', (i) => ({ a: 1e6 + i })) },
  'field-in-one-row': { touches: 'constant', schema: () => list(row), value: (n) => rows(n, (i) => ({ a: i, b: i, c: i })), input: write((n) => `/rows/${middle(n)}/a`, (i) => 1e6 + i) },
  'formula-in-one-row': { touches: 'constant', schema: () => list(formulaRow), value: (n) => rows(n, (i) => ({ a: i })), input: write((n) => `/rows/${middle(n)}/a`, (i) => 1e6 + i) },
  'fragment-in-one-row': { touches: 'constant', schema: () => list(fragmentRow), value: (n) => rows(n, (i) => ({ k: i % 2, a: i })), input: write((n) => `/rows/${middle(n)}/k`, (i) => i % 2) },
  'branch-in-one-row': { touches: 'constant', schema: () => list(taggedRow), value: (n) => rows(n, (i) => ({ kind: i % 2 ? 'x' : 'y', a: i })), input: write((n) => `/rows/${middle(n)}/kind`, (i) => (i % 2 ? 'x' : 'y')) },
  'last-row': { touches: 'constant', schema: () => list(row), value: (n) => rows(n, (i) => ({ a: i })), input: (root) => { const node = root.find('/rows'); return (i) => (i % 2 ? node.pop() : node.push({ a: i })); } },
  'last-row-with-fragment': { touches: 'constant', schema: () => list(fragmentRow), value: (n) => rows(n, (i) => ({ k: 1, a: i })), input: (root) => { const node = root.find('/rows'); return (i) => (i % 2 ? node.pop() : node.push({ k: 1, v: 3 })); } },
  'first-row': { touches: 'n', schema: () => list(row), value: (n) => rows(n, (i) => ({ a: i })), input: (root) => { const node = root.find('/rows'); return (i) => (i % 2 ? node.remove(0) : node.insert(0, { a: i })); } },
  'load-fields': { touches: 'n', schema: flat, value: (n) => keyed(n, (i) => i) },
  'load-rows-with-fragment': { touches: 'n', schema: () => list(fragmentRow), value: (n) => rows(n, (i) => ({ k: i % 2, a: i })) },
};
