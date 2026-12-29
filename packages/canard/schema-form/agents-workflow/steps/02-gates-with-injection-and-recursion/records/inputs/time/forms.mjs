// The forms and inputs both engines open. Every builder returns a new schema, so a first opening compiles it.
const num = { type: 'number' };
const keyed = (n, of, name = 'f') => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${name}${i}`, of(i)]));
const object = (properties, more = {}) => ({ type: 'object', properties, ...more });
const active = (text, more = {}) => ({ ...num, controls: { active: text }, ...more });
const row = (more = {}) => object({ a: num, b: num, c: num, ...more });
const rows = (n) => Array.from({ length: n }, (_, i) => ({ a: i, b: i, c: i }));
const write = (path, value) => (root) => { const node = root.find(path); return (i) => node.setValue(value(i)); };
const big = (i) => 1e6 + i;
const toggle = (i) => i % 2;
const middle = (n) => n >> 1;
export const forms = {
  plain: { schema: (n) => object(keyed(n, () => num)), value: (n) => keyed(n, (i) => i), inputs: { 'write a field': (n) => write(`/f${middle(n)}`, big), 'write the whole object': (n) => (root) => (i) => root.setValue(keyed(n, (k) => k + i)) } },
  defaults: { schema: (n) => object(keyed(n, (i) => ({ ...num, default: i }))), value: () => ({}), inputs: { 'write a field': (n) => write(`/f${middle(n)}`, big) } },
  conditions: { schema: (n) => object({ on: num, ...keyed(n, (i) => (i % 4 ? num : active('../on === 1'))) }), value: (n) => ({ on: 1, ...keyed(n, (i) => i) }), inputs: { 'write a field': (n) => write(`/f${middle(n) + 1}`, big), 'flip the condition': () => write('/on', toggle) } },
  fragments: { schema: (n) => object({ on: num, ...keyed(n >> 1, () => num) }, { allOf: [{ controls: { active: './on === 1' }, properties: keyed(n >> 1, () => num, 'g') }] }), value: (n) => ({ on: 1, ...keyed(n >> 1, (i) => i), ...keyed(n >> 1, (i) => i, 'g') }), inputs: { 'write a field': () => write('/f1', big), 'flip the condition': () => write('/on', toggle) } },
  tags: { schema: (n) => object({ kind: { type: 'string' } }, { controls: { discriminator: 'kind' }, oneOf: ['x', 'y'].map((tag) => ({ properties: { kind: { const: tag }, ...keyed(n >> 1, () => num, tag) } })) }), value: (n) => ({ kind: 'x', ...keyed(n >> 1, (i) => i, 'x') }), inputs: { 'write a field': () => write('/x1', big), 'change the tag': () => write('/kind', (i) => (i % 2 ? 'y' : 'x')) } },
  formulas: { schema: (n) => object({ ...keyed(n, () => num), ...keyed(5, (i) => ({ ...num, controls: { derived: `(../f${i}) + 1` } }), 'd') }), value: (n) => keyed(n, (i) => i), inputs: { 'write a source': () => write('/f1', big), 'write a field': (n) => write(`/f${n - 1}`, big) } },
  handler: { schema: (n) => object({ ...keyed(n, () => num), s: { ...num, controls: { inject: (value) => ({ '../t': value }) } }, t: num }), value: (n) => ({ ...keyed(n, (i) => i), s: 0, t: 0 }), inputs: { 'write the source': () => write('/s', big), 'write a field': (n) => write(`/f${middle(n)}`, big) } },
  references: { schema: (n) => object(keyed(n, () => ({ $ref: '#/$defs/D' })), { $defs: { D: num } }), value: (n) => keyed(n, (i) => i), inputs: { 'write a field': (n) => write(`/f${middle(n)}`, big) } },
  'object references': { schema: (n) => object(keyed(n >> 2, () => ({ $ref: '#/$defs/D' })), { $defs: { D: row() } }), value: (n) => keyed(n >> 2, (i) => ({ a: i, b: i, c: i })), inputs: { 'write a field': () => write('/f1/a', big) } },
  list: { schema: () => object({ rows: { type: 'array', items: row() } }), value: (n) => ({ rows: rows(n) }), inputs: { 'write a field': (n) => write(`/rows/${middle(n)}/a`, big), 'add and take a row': () => (root) => { const list = root.find('/rows'); return (i) => (i % 2 ? list.pop() : list.push({ a: 1, b: 2, c: 3 })); } } },
  'list with a condition': { schema: () => object({ rows: { type: 'array', items: row({ c: active('../a > 5') }) } }), value: (n) => ({ rows: rows(n) }), inputs: { 'write a field': (n) => write(`/rows/${middle(n)}/b`, big), 'flip the condition': (n) => write(`/rows/${middle(n)}/a`, (i) => (i % 2 ? 9 : 1)), 'add and take a row': () => (root) => { const list = root.find('/rows'); return (i) => (i % 2 ? list.pop() : list.push({ a: 9, b: 2, c: 3 })); } } },
};
