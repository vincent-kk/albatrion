/**
 * Print the forms drawn for the origin `settings-by-way`, one JSON form per line, without the model's answers:
 * `node tools/model-scenes/boundary-generators/settings-by-way.mjs`. `D` and what stands beside a reference to it give one
 * field a setting each, and another way brings `D` again. The setting beside the reference wins over its target, and loses to
 * a later way while that one is open. The field lies in a row, on a level of a recursion or in neither.
 */
const number = { type: 'number' };
const refer = (more = {}) => ({ $ref: '#/$defs/D', ...more });
const when = (active, piece) => ({ controls: { active }, ...piece });
const nullable = (more) => ({ type: ['object', 'null'], ...more });
/** What the target gives, and what stands beside the reference. */
const settings = {
  default: [
    { ...number, default: 2 },
    { ...number, default: 3 },
  ],
  formula: [
    { ...number, controls: { derived: '/a + 20' } },
    { ...number, controls: { derived: '/b + 30' } },
  ],
  blank: [
    { ...number, controls: { derived: '/a + 20' } },
    { ...number, controls: { derived: '' } },
  ],
  omit: [
    { type: 'string', default: '', options: { omitEmpty: true } },
    { type: 'string', options: { omitEmpty: false } },
  ],
};
/** Where the field lies. */
const holders = {
  row: {
    target: (field) => ({ m: { type: 'array', items: nullable({ properties: { z: field } }) } }),
    use: (field) => ({ m: { type: 'array', items: nullable({ properties: { z: field } }) } }),
    empty: { m: [] },
    grow: [{ push: [['p', 'm'], {}] }],
  },
  item: {
    target: (field) => ({ m: { type: 'array', items: field } }),
    use: (field) => ({ m: { type: 'array', items: field } }),
    empty: { m: [] },
    grow: [{ push: [['p', 'm']] }],
  },
  level: {
    target: (field) => ({ m: nullable({ properties: { z: field, m: refer({ properties: {} }) } }) }),
    use: (field) => ({ m: nullable({ properties: { z: field } }) }),
    empty: { m: { m: null } },
    grow: [{ merge: { p: null } }, { merge: { p: { m: { m: null } } } }],
  },
  plain: {
    target: (field) => ({ m: field }),
    use: (field) => ({ m: field }),
    empty: {},
    grow: [{ merge: { p: null } }, { merge: { p: {} } }],
  },
};
/** Whether the property has the same place among those of the target as beside the reference. */
const orders = {
  same: (properties) => ({ ...properties, n: number }),
  later: (properties) => ({ n: number, ...properties }),
};
const branch = (value, p) => ({
  properties: { kind: { ...number, const: value }, p },
});
/** How the other way brings the target. Both ways of `shared` are open for `kind` 2. */
const shapes = {
  beside: (own) => ({ properties: { p: refer({ properties: own, allOf: [when('/a === 1', refer())] }) } }),
  piece: (own) => ({ properties: { p: nullable({ allOf: [refer({ properties: own }), when('/a === 1', refer())] }) } }),
  before: (own) => ({ properties: { p: nullable({ allOf: [when('/a === 1', refer()), refer({ properties: own })] }) } }),
  parent: (own) => ({
    properties: { p: refer({ properties: own }) },
    allOf: [when('./a === 1', { properties: { p: refer() } })],
  }),
  around: (own) => ({
    properties: { p: nullable({ allOf: [when('/a === 1', refer()), refer({ properties: own }), when('/b === 1', refer())] }) },
  }),
  tags: (own) => ({
    controls: { discriminator: 'kind' },
    oneOf: [branch(1, refer({ properties: own })), branch(2, refer()), branch(3, refer())],
  }),
  shared: (own) => ({
    allOf: [
      when('./kind !== 3', { properties: { p: refer({ properties: own }) } }),
      when('./kind !== 1', { properties: { p: refer() } }),
    ],
  }),
};
const inputs = [{}, { a: 1, kind: 2 }, { b: 1, kind: 3 }, { a: 0 }, { b: 0, kind: 1 }];

for (const [setting, [low, high]] of Object.entries(settings))
  for (const [holder, { target, use, empty, grow }] of Object.entries(holders)) {
    // No item takes a formula of its own (`derivedItemRoot`).
    if (holder === 'item' && low.controls) continue;
    for (const [order, arrange] of Object.entries(orders))
      for (const [shape, place] of Object.entries(shapes)) {
        const { properties = {}, ...more } = place(use(high));
        const schema = {
          type: 'object',
          properties: { a: number, b: number, kind: number, ...properties },
          ...more,
          $defs: { D: nullable({ properties: arrange(target(low)) }) },
        };
        const name = ['settings-by-way', setting, holder, order, shape].join('/');
        const initial = { a: 0, b: 0, kind: 1, p: empty };
        const steps = inputs.flatMap((merge) => [
          ...(Object.keys(merge).length ? [{ merge }] : []),
          ...grow,
        ]);
        console.log(JSON.stringify({ name, schema, initial, steps }));
      }
  }
