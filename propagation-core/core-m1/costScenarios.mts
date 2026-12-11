// Two cost scenarios in the harness's `Scenario` form, merged into the harness's `scenarios` map at runtime by
// driver.mts, counts.mts and values.mts (no harness file changes). Each has n unrelated number leaves beside it.
// active-toggle: one write switches one field off or on (alternating). branch-switch: one write switches one
// union host between two branches of four fields (alternating).
const H = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const F = `${H}/src/core/engine/__tests__/scale-table/fixtures/scenarios`;
const { createFlatSchema } = await import(`${F}/createFlatSchema.ts`);
const { createFlatValue } = await import(`${F}/createFlatValue.ts`);
const { requireNode } = await import(`${F}/requireNode.ts`);

const alternate = (node: { setValue(v: unknown): void }, on: unknown, off: unknown) => {
  let flip = false;
  return () => node.setValue((flip = !flip) ? on : off);
};

/** A 4-field object item: two sources, one with a default, one derived from its siblings. */
const objectItems = {
  type: 'array',
  items: { type: 'object', properties: {
    a: { type: 'number' }, b: { type: 'number' }, c: { type: 'number', default: 1 },
    d: { type: 'number', controls: { derived: '../a + ../b' } },
  } },
};
const objectList = () => Array.from({ length: 32 }, (_, i) => ({ a: i, b: 1, c: 2 }));

const recursiveNode = {
  type: 'object',
  properties: {
    amount: { type: 'number' },
    total: { type: 'number', controls: { derived: '../amount + 1' } },
    kids: { type: 'array', items: { $ref: '#/$defs/node' } },
  },
};
/** Item 2: an object item of 32 defaults where field k's gate reads pending field k + 1 (each waits on the next). */
const chainedDefaults = {
  type: 'array',
  items: { type: 'object', properties: Object.fromEntries(Array.from({ length: 32 }, (_, k) => [`f${k}`,
    k < 31 ? { type: 'number', default: k, controls: { active: `../f${k + 1} !== 99` } } : { type: 'number', default: k }])) },
};
// Item 3c: the probe takes the host's `if` predicate; the same function the differentials give both arms.
(await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1/engine.ts')).setConditionPredicate(
  (await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1/scratchc/predicate.mts')).predicate);
/** C2 item 1: K items { price, percent }; total sums the K positions' prices; percent reads its price and total. */
const crossItems = (K: number) => ({
  items: { type: 'array', items: { type: 'object', properties: {
    price: { type: 'number' },
    percent: { type: 'number', controls: { derived: '../../../total === 0 ? 0 : ../price * 100 / ../../../total' } } } } },
  total: { type: 'number', controls: { derived: Array.from({ length: K }, (_, i) => `((../items)[${i}] === undefined ? 0 : ((../items)[${i}])["price"])`).join(' + ') } },
});
const crossList = (K: number) => Array.from({ length: K }, (_, i) => ({ price: i + 1 }));
const crossScenarios: Record<string, (n: number) => unknown> = {};
for (const K of [16, 64, 256]) {
  crossScenarios[`xloop-price-${K}`] = (n: number) => ({
    description: `n unrelated number leaves; one price write in a ${K}-item array whose total and percents form a loop.`,
    expectedDeliveries: 1,
    schema: createFlatSchema(n, { type: 'number' }, crossItems(K)),
    initialValue: { items: crossList(K), ...createFlatValue(n, 1) },
    prepare(root: any, _engine: unknown, listener: () => void) {
      root.subscribe(listener);
      return alternate(requireNode(root, '/items/1/price'), 50, 2);
    },
  });
  crossScenarios[`xloop-insert-${K}`] = (n: number) => ({
    description: `n unrelated number leaves; alternately insert(0) and remove(0) on a ${K}-item array of the same loop.`,
    expectedDeliveries: 1,
    schema: createFlatSchema(n, { type: 'number' }, crossItems(K)),
    initialValue: { items: crossList(K), ...createFlatValue(n, 1) },
    prepare(root: any, _engine: unknown, listener: () => void) {
      root.subscribe(listener);
      const list = requireNode(root, '/items');
      let flip = false;
      return () => ((flip = !flip) ? list.insert(0, { price: 7 }) : list.remove(0));
    },
  });
}
/** C2 item 4: a tuple of prefix [number, string, object] and a 4-field object tail, 32 tail items. */
const tupleArray = {
  type: 'array',
  prefixItems: [{ type: 'number' }, { type: 'string' }, { type: 'object', properties: { k: { type: 'number' } } }],
  items: objectItems.items,
};
const tupleValue = () => [1, 'a', { k: 2 }, ...objectList()];
/** C2 item 5: the waiting-insert workload at chain lengths 8, 16 and 64 (32 is 'waiting-insert'). */
const chainOf = (L: number) => ({
  type: 'array',
  items: { type: 'object', properties: Object.fromEntries(Array.from({ length: L }, (_, k) => [`f${k}`,
    k < L - 1 ? { type: 'number', default: k, controls: { active: `../f${k + 1} !== 99` } } : { type: 'number', default: k }])) },
});
for (const L of [8, 16, 64]) crossScenarios[`waiting-insert-${L}`] = (n: number) => ({
  description: `n unrelated number leaves; insert (then remove) an item of ${L} chained waiting defaults at the front of 4 items.`,
  expectedDeliveries: 1,
  schema: createFlatSchema(n, { type: 'number' }, { rows: chainOf(L) }),
  initialValue: { rows: [{}, {}, {}, {}], ...createFlatValue(n, 1) },
  prepare(root: any, _engine: unknown, listener: () => void) {
    root.subscribe(listener);
    const rows = requireNode(root, '/rows');
    let on = false;
    return () => ((on = !on) ? rows.insert(0, {}) : rows.remove(0));
  },
});
export const costScenarios = {
  ...crossScenarios,
  'tuple-remove': (n: number) => ({
    description: 'n unrelated number leaves; alternately remove(0) and insert(0) on a tuple of 3 prefix places and 32 object items.',
    expectedDeliveries: 1,
    schema: createFlatSchema(n, { type: 'number' }, { tup: tupleArray }),
    initialValue: { tup: tupleValue(), ...createFlatValue(n, 1) },
    prepare(root: any, _engine: unknown, listener: () => void) {
      root.subscribe(listener);
      const list = requireNode(root, '/tup');
      let flip = false;
      return () => ((flip = !flip) ? list.remove(0) : list.insert(0, 9));
    },
  }),
  'gate-loop-toggle': (n: number) => ({
    description: 'n unrelated number leaves; one write to a source read by a loop of a gate and a derived field.',
    expectedDeliveries: 1,
    schema: createFlatSchema(n, { type: 'number' }, {
      s: { type: 'number' },
      a: { type: 'number', controls: { active: '../b !== 1' } },
      b: { type: 'number', controls: { derived: '../a === undefined ? ../s : 2' } },
    }),
    initialValue: { s: 1, a: 5, ...createFlatValue(n, 1) },
    prepare(root: any, _engine: unknown, listener: () => void) {
      root.subscribe(listener);
      return alternate(requireNode(root, '/s'), 3, 1);
    },
  }),
  'if-switch': (n: number) => ({
    description: 'n unrelated number leaves; one write switches an if/then/else host between branches of two fields.',
    expectedDeliveries: 1,
    schema: createFlatSchema(n, { type: 'number' }, {
      h: { type: 'object', properties: { sel: { type: 'number' } }, if: { properties: { sel: { const: 0 } } },
        then: { properties: { x: { type: 'number', default: 1 }, y: { type: 'number' } } },
        else: { properties: { p: { type: 'number', default: 2 }, q: { type: 'number' } } } },
    }),
    initialValue: { h: { sel: 0 }, ...createFlatValue(n, 1) },
    prepare(root: any, _engine: unknown, listener: () => void) {
      root.subscribe(listener);
      return alternate(requireNode(root, '/h/sel'), 1, 0);
    },
  }),
  'waiting-insert': (n: number) => ({
    description: 'n unrelated number leaves; insert (then remove) an item of 32 chained waiting defaults at the front of 4 items.',
    expectedDeliveries: 1,
    schema: createFlatSchema(n, { type: 'number' }, { rows: chainedDefaults }),
    initialValue: { rows: [{}, {}, {}, {}], ...createFlatValue(n, 1) },
    prepare(root: any, _engine: unknown, listener: () => void) {
      root.subscribe(listener);
      const rows = requireNode(root, '/rows');
      let on = false;
      return () => ((on = !on) ? rows.insert(0, {}) : rows.remove(0));
    },
  }),
  'container-read-write': (n: number) => ({
    description: 'n unrelated number leaves; one write to a leaf of a 4-field object that a formula and a gate read whole.',
    expectedDeliveries: 1,
    schema: createFlatSchema(n, { type: 'number' }, {
      box: { type: 'object', properties: { a: { type: 'number' }, b: { type: 'number' }, c: { type: 'number' }, d: { type: 'number' } } },
      sum: { type: 'number', controls: { derived: '(../box)["a"] + (../box)["b"]' } },
      seen: { type: 'number', controls: { active: '(../box)["a"] > 0' } },
    }),
    initialValue: { box: { a: 1, b: 2, c: 3, d: 4 }, seen: 1, ...createFlatValue(n, 1) },
    prepare(root: any, _engine: unknown, listener: () => void) {
      root.subscribe(listener);
      return alternate(requireNode(root, '/box/a'), 5, 1);
    },
  }),
  'group-write': (n: number) => ({
    description: 'n unrelated number leaves; one write to a virtual group of three members (alternating tuples).',
    expectedDeliveries: 1,
    schema: { ...createFlatSchema(n, { type: 'number' }, { a: { type: 'number' }, b: { type: 'string' }, c: { type: 'number' } }), options: { virtual: { grp: { fields: ['a', 'b', 'c'] } } } },
    initialValue: { a: 1, b: 'x', c: 2, ...createFlatValue(n, 1) },
    prepare(root: any, _engine: unknown, listener: () => void) {
      root.subscribe(listener);
      return alternate(requireNode(root, '/grp'), [5, 'y', 6], [1, 'x', 2]);
    },
  }),
  'item-inject-write': (n: number) => ({
    description: 'n unrelated number leaves; one write to a leaf of one of 32 items whose rule writes its sibling.',
    expectedDeliveries: 1,
    schema: createFlatSchema(n, { type: 'number' }, {
      rows: { type: 'array', items: { type: 'object', properties: {
        a: { type: 'number', controls: { injectTo: (v: unknown) => ({ '../b': v }) } }, b: { type: 'number' },
      } } },
    }),
    initialValue: { rows: Array.from({ length: 32 }, (_, i) => ({ a: i, b: i })), ...createFlatValue(n, 1) },
    prepare(root: any, _engine: unknown, listener: () => void) {
      root.subscribe(listener);
      return alternate(requireNode(root, '/rows/16/a'), 100, 16);
    },
  }),
  'disc-switch': (n: number) => ({
    description: 'n unrelated number leaves; one write switches a discriminated union between two branches of four fields.',
    expectedDeliveries: 1,
    schema: createFlatSchema(n, { type: 'number' }, {
      host: {
        type: 'object',
        properties: { kind: { type: 'string' } },
        controls: { discriminator: 'kind' },
        oneOf: [
          { properties: { kind: { const: 'a' }, a0: { type: 'number' }, a1: { type: 'number' }, a2: { type: 'string' }, a3: { type: 'number', default: 1 } } },
          { properties: { kind: { const: 'b' }, b0: { type: 'number' }, b1: { type: 'number' }, b2: { type: 'string' }, b3: { type: 'number', default: 1 } } },
        ],
      },
    }),
    initialValue: { host: { kind: 'a', a0: 1, a1: 2, a2: 'x', b0: 1, b1: 2, b2: 'y' }, ...createFlatValue(n, 1) },
    prepare(root: any, _engine: unknown, listener: () => void) {
      root.subscribe(listener);
      return alternate(requireNode(root, '/host/kind'), 'b', 'a');
    },
  }),
  'batch-8': (n: number) => ({
    description: 'n unrelated number leaves; one batch of 8 writes to 8 of them (alternating values).',
    expectedDeliveries: 1,
    schema: createFlatSchema(n, { type: 'number' }),
    initialValue: createFlatValue(n, 0),
    prepare(root: any, _engine: unknown, listener: () => void) {
      root.subscribe(listener);
      const members = Array.from({ length: 8 }, (_, i) => requireNode(root, `/v${i}`));
      let flip = false;
      if (!root.batch) throw new Error('Synchronous batch is unavailable');
      return () => {
        flip = !flip;
        root.batch(() => { for (const m of members) m.setValue(flip ? 1 : 0); });
      };
    },
  }),
  'recursive-insert': (n: number) => ({
    description: 'n unrelated number leaves; insert at the front of a recursive list, then remove it (alternating).',
    expectedDeliveries: 1,
    schema: { ...createFlatSchema(n, { type: 'number' }, { tree: { $ref: '#/$defs/node' } }), $defs: { node: recursiveNode } },
    initialValue: { tree: { amount: 1, kids: Array.from({ length: 8 }, (_, i) => ({ amount: i, kids: [{ amount: 1 }] })) }, ...createFlatValue(n, 1) },
    prepare(root: any, _engine: unknown, listener: () => void) {
      root.subscribe(listener);
      const kids = requireNode(root, '/tree/kids');
      let flip = false;
      return () => ((flip = !flip) ? kids.insert!(0, { amount: 5, kids: [{ amount: 2 }] } as any) : (kids as any).remove(0));
    },
  }),
  'type-misfit-write': (n: number) => ({
    description: 'n unrelated number leaves; one number field written alternately with a string it cannot read and a number.',
    expectedDeliveries: 1,
    schema: createFlatSchema(n, { type: 'number' }, { t: { type: 'number' }, s: { type: 'string', controls: { derived: '../t === undefined ? "none" : "some"' } } }),
    initialValue: { t: 1, ...createFlatValue(n, 1) },
    prepare(root: any, _engine: unknown, listener: () => void) {
      root.subscribe(listener);
      return alternate(requireNode(root, '/t'), 'x', 2);
    },
  }),
  'departure-toggle': (n: number) => ({
    description: 'n unrelated number leaves; one write switches a field with an inactiveValue off or on.',
    expectedDeliveries: 1,
    schema: createFlatSchema(n, { type: 'number' }, { on: { type: 'number' }, f: { type: 'number', controls: { active: '../on > 0', inactiveValue: 7 } } }),
    initialValue: { on: 1, f: 3, ...createFlatValue(n, 1) },
    prepare(root: any, _engine: unknown, listener: () => void) {
      root.subscribe(listener);
      return alternate(requireNode(root, '/on'), 0, 1);
    },
  }),
  'inject-write': (n: number) => ({
    description: 'n unrelated number leaves; one write to a field whose injectTo writes one target.',
    expectedDeliveries: 1,
    schema: createFlatSchema(n, { type: 'number' }, {
      src: { type: 'number', controls: { injectTo: (v: unknown) => ({ '../dst': v }) } },
      dst: { type: 'number' },
    }),
    initialValue: { src: 1, dst: 1, ...createFlatValue(n, 1) },
    prepare(root: any, _engine: unknown, listener: () => void) {
      root.subscribe(listener);
      return alternate(requireNode(root, '/src'), 2, 1);
    },
  }),
  'cycle-write': (n: number) => ({
    description: 'n unrelated number leaves; one write to the source of a converging 3-member loop (two sweeps).',
    expectedDeliveries: 1,
    schema: createFlatSchema(n, { type: 'number' }, {
      src: { type: 'number' },
      a: { type: 'number', controls: { derived: '../c * 0 + ../src' } },
      b: { type: 'number', controls: { derived: '../a' } },
      c: { type: 'number', controls: { derived: '../b' } },
    }),
    initialValue: { src: 1, a: 1, b: 1, c: 1, ...createFlatValue(n, 1) },
    prepare(root: any, _engine: unknown, listener: () => void) {
      root.subscribe(listener);
      return alternate(requireNode(root, '/src'), 2, 1);
    },
  }),
  'object-item-insert': (n: number) => ({
    description: 'n unrelated number leaves; one insert at the front of a 32-item array of 4-field objects.',
    expectedDeliveries: 1,
    schema: createFlatSchema(n, { type: 'number' }, { list: objectItems }),
    initialValue: { list: objectList(), ...createFlatValue(n, 1) },
    prepare(root: any, _engine: unknown, listener: () => void) {
      root.subscribe(listener);
      const list = requireNode(root, '/list');
      return () => list.insert(0, { a: 5, b: 6 });
    },
  }),
  'object-item-remove': (n: number) => ({
    description: 'n unrelated number leaves; alternately remove(0) and insert(0) on a 32-item array of 4-field objects.',
    expectedDeliveries: 1,
    schema: createFlatSchema(n, { type: 'number' }, { list: objectItems }),
    initialValue: { list: objectList(), ...createFlatValue(n, 1) },
    prepare(root: any, _engine: unknown, listener: () => void) {
      root.subscribe(listener);
      const list = requireNode(root, '/list');
      let flip = false;
      return () => ((flip = !flip) ? list.remove(0) : list.insert(0, { a: 5, b: 6 }));
    },
  }),
  'active-toggle': (n: number) => ({
    description: 'n unrelated number leaves; one write toggles one gated field off and on.',
    expectedDeliveries: 1,
    schema: createFlatSchema(n, { type: 'number' }, {
      toggle: { type: 'number' },
      gated: { type: 'number', controls: { active: '../toggle > 0' } },
    }),
    initialValue: { toggle: 1, gated: 5, ...createFlatValue(n, 1) },
    prepare(root: any, _engine: unknown, listener: () => void) {
      root.subscribe(listener);
      return alternate(requireNode(root, '/toggle'), 0, 1);
    },
  }),
  'branch-switch': (n: number) => ({
    description: 'n unrelated number leaves; one write switches a oneOf host between two branches of four fields.',
    expectedDeliveries: 1,
    schema: createFlatSchema(n, { type: 'number' }, {
      host: {
        type: 'object',
        properties: { sel: { type: 'number' } },
        oneOf: [
          { controls: { active: './sel === 0' }, properties: {
            a0: { type: 'number' }, a1: { type: 'number' }, a2: { type: 'number', default: 2 },
            a3: { type: 'number', controls: { derived: '../a0 + 1' } } } },
          { controls: { active: './sel === 1' }, properties: {
            b0: { type: 'number' }, b1: { type: 'number' }, b2: { type: 'number', default: 3 },
            b3: { type: 'number', controls: { derived: '../b0 + 1' } } } },
        ],
      },
    }),
    initialValue: { host: { sel: 0, a0: 1, a1: 1 }, ...createFlatValue(n, 1) },
    prepare(root: any, _engine: unknown, listener: () => void) {
      root.subscribe(listener);
      return alternate(requireNode(root, '/host/sel'), 1, 0);
    },
  }),
};
