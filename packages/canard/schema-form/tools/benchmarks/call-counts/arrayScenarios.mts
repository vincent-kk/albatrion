// Array verb scenarios for tools/benchmarks/call-counts/counts.mts.
// Name: `arr-<verb>-m<m>-s<F0>`; the size argument is n, the item count. Schema: `rows`, an array of objects with m
// number fields, and with F0 = 1000 an unrelated sibling object `side` of 1,000 number fields. One verb per run.
const items = (m: number) => ({ type: 'object', properties: Object.fromEntries(Array.from({ length: m }, (_, j) => [`p${j}`, { type: 'number' }])) });
const item = (m: number, i: number) => Object.fromEntries(Array.from({ length: m }, (_, j) => [`p${j}`, i + j]));
const side = { type: 'object', properties: Object.fromEntries(Array.from({ length: 1000 }, (_, j) => [`s${j}`, { type: 'number' }])) };
const sideValue = () => Object.fromEntries(Array.from({ length: 1000 }, (_, j) => [`s${j}`, j]));
const VERBS: Record<string, (rows: any, n: number, m: number) => unknown> = {
  push: (rows, n, m) => rows.push(item(m, n)),
  insert0: (rows, n, m) => rows.insert(0, item(m, n)),
  insertMid: (rows, n, m) => rows.insert(n >> 1, item(m, n)),
  remove0: (rows) => rows.remove(0),
  update0: (rows, n, m) => rows.update(0, item(m, n + 7)),
  clear: (rows) => rows.clear(),
};
export const arrayScenarios: Record<string, (n: number) => unknown> = {};
for (const [verb, run] of Object.entries(VERBS))
  for (const m of [1, 8])
    for (const F0 of [0, 1000])
      arrayScenarios[`arr-${verb}-m${m}-s${F0}`] = (n: number) => ({
        description: `one ${verb} on an array of ${n} items of ${m} fields${F0 ? ', beside 1,000 unrelated fields' : ''}`,
        expectedDeliveries: 1,
        schema: { type: 'object', properties: { rows: { type: 'array', items: items(m) }, ...(F0 && { side }) } },
        initialValue: { rows: Array.from({ length: n }, (_, i) => item(m, i)), ...(F0 && { side: sideValue() }) },
        prepare(root: any) {
          const rows = root.find('/rows');
          return () => run(rows, n, m);
        },
      });
// `arr-show-m<m>-s0`: `rows` stands under a condition, and the run turns it from false to true. The place of the list then
// brings each row a condition that the row must not answer a second time.
for (const m of [1, 8])
  arrayScenarios[`arr-show-m${m}-s0`] = (n: number) => ({
    description: `show an array of ${n} items of ${m} fields that a condition hides`,
    expectedDeliveries: 1,
    schema: { type: 'object', properties: { on: { type: 'number' }, rows: { type: 'array', items: items(m), controls: { active: '../on === 1' } } } },
    initialValue: { on: 0, rows: Array.from({ length: n }, (_, i) => item(m, i)) },
    prepare(root: any) {
      const on = root.find('/on');
      return () => on.setValue(1);
    },
  });
