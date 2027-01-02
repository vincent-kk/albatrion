/**
 * Print the forms of `given-to-a-hidden-field` of the boundary table, one JSON object a line, without the answers of the model:
 * `node given-to-a-hidden-field.mjs`. A handler gives a value to the field `p` while its own condition hides it.
 *
 * declarations  one with its condition on the field, or two, of which the first has its condition on the piece around the field (`own`)
 *               or on the field as the second has (`both`)
 * held          what the field keeps while it is hidden
 * given         another object, the same names, a list, a single value or an empty object
 * way           the handler shows the field with the same write (`same`), or another input does later (`apart`)
 *
 * What the field kept goes before what the handler gave, name by name where both are objects.
 */
const N = { type: 'number' };
const DECLARATIONS = {
  names: { properties: { x: N } },
  'names d': { properties: { x: { ...N, default: 66 } } },
  rows: { items: N },
  'rows d': { items: { ...N, default: 55 } },
  object: { type: 'object', properties: { x: N } },
  list: { type: 'array', items: N },
  number: N,
};
const PAIRS = [
  ['names', 'rows'],
  ['rows', 'names'],
  ['names d', 'rows d'],
  ['object', 'rows'],
  ['rows', 'number'],
  ['names', 'number'],
  ['names', 'list'],
];
const HELD = {
  other: { y: 9 },
  name: { x: 5 },
  list: [7, 8],
  short: [7],
  number: 5,
  null: null,
  text: { x: 's' },
};
const GIVEN = {
  other: { z: 9 },
  name: { x: 9 },
  same: { y: 1 },
  list: [9],
  long: [9, null, 4],
  number: 3,
  null: null,
  empty: {},
};

const onField = (name, active) => ({
  properties: { p: { ...DECLARATIONS[name], controls: { active } } },
});
const onPiece = (name, active) => ({
  controls: { active },
  properties: { p: DECLARATIONS[name] },
});
const SCHEMAS = [
  ...Object.keys(DECLARATIONS).map((name) => [
    name,
    [onField(name, '/g === 1')],
  ]),
  ...PAIRS.flatMap(([one, two]) => [
    [`${one}|${two} own`, [onPiece(one, '/g === 0'), onField(two, '/g === 1')]],
    [
      `${one}|${two} both`,
      [onField(one, '/g === 1'), onField(two, '/g === 1')],
    ],
  ]),
];

/** How the scene tool of the model spells a value that a handler gives. */
const spell = (value) => (typeof value === 'object' ? { give: value } : value);

for (const [name, allOf] of SCHEMAS)
  for (const [held, p] of Object.entries(HELD))
    for (const [given, value] of Object.entries(GIVEN))
      for (const way of ['same', 'apart']) {
        const isApart = way === 'apart';
        const write = { '/p': spell(value) };
        console.log(
          JSON.stringify({
            name: `given-to-a-hidden-field/${name}/${held}/${given}/${way}`,
            schema: { type: 'object', properties: { g: N, w: N }, allOf },
            initial: { g: 0, w: 0, p },
            steps: [{ set: ['w', 1] }, ...(isApart ? [{ set: ['w', 2] }] : [])],
            inject: {
              '#/properties/w': isApart
                ? [
                    { when: 1, write },
                    { when: 2, write: { '/g': 1 } },
                  ]
                : [{ when: 1, write: { '/g': 1, ...write } }],
            },
          }),
        );
      }
