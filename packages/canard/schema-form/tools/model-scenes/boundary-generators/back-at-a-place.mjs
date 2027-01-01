/**
 * Print the forms of `back-at-a-place` of the boundary table, one JSON object a line, without the answers of the model:
 * `node back-at-a-place.mjs`. The first row stands at a fixed place where `p` has rows and names, and a condition that reads the value of `p`
 * itself brings one of the two. A row leaves the place, where nothing declares `p`, and comes back.
 *
 * declarations  rows or a fixed place, and names or an empty object, in either order; the condition is on the rows or on the names, on the
 *               piece around the field or on the field itself
 * condition     the first value equals, differs, is there or is not, or the list has a second one
 * value         a list of numbers, a list of a text that converts, an object, or null
 * way           a row inserted before it and removed, with an object, a list or nothing in `p`; two rows; or the list given whole
 * reader        nothing, or a field with a default and a handler that counts how often it shows
 *
 * The condition of some forms never settles as the form opens. The model answers none of these, so the table leaves them out.
 *
 * A value that a row carries belongs to the list or to a field already. The first reading of an input may not hide it behind a declaration
 * that shows no field there: a condition would turn on that and take the value away for good.
 */
const N = { type: 'number' };
const AT = '/rows/0/p';
const CONDITIONS = {
  equal: `${AT}/0 === 7`,
  differs: `${AT}/0 !== 7`,
  'is there': `${AT}/0 !== undefined`,
  'is not there': `${AT}/0 === undefined`,
  'has a second': `${AT}/1 !== undefined`,
};
const ROWS = { rows: { items: N }, place: { prefixItems: [N, N] } };
const NAMES = { names: { properties: { x: N } }, empty: { properties: {} } };
const VALUES = { numbers: [7, 8], text: ['7'], object: { x: 7 }, null: null };
const insert = (row) => ({ insert: ['rows', 0, row] });
const leave = { remove: ['rows', 0] };
const WAYS = {
  'an object before it': () => [insert({ p: { z: 1 } }), leave],
  'a list before it': () => [insert({ p: [1] }), leave],
  'nothing before it': () => [insert({}), leave],
  'two rows before it': () => [
    insert({ p: { z: 1 } }),
    insert({}),
    leave,
    leave,
  ],
  'given whole': (p) => [
    { merge: { rows: [{ p: { z: 1 } }, { p }] } },
    { merge: { rows: [{ p }] } },
  ],
};

let count = 0;
for (const [first, rows] of Object.entries(ROWS))
  for (const [second, names] of Object.entries(NAMES))
    for (const order of ['rows first', 'names first'])
      for (const turned of ['rows', 'names'])
        for (const place of ['piece', 'field'])
          for (const [condition, active] of Object.entries(CONDITIONS))
            for (const [held, p] of Object.entries(VALUES))
              for (const [way, build] of Object.entries(WAYS)) {
                const isCounted = count++ % 3 === 0;
                const declare = (layout, isTurned) =>
                  !isTurned
                    ? { properties: { p: layout } }
                    : place === 'field'
                      ? {
                          properties: {
                            p: { ...layout, controls: { active } },
                          },
                        }
                      : { controls: { active }, properties: { p: layout } };
                const pieces = [
                  declare(rows, turned === 'rows'),
                  declare(names, turned === 'names'),
                ];
                if (order === 'names first') pieces.reverse();
                console.log(
                  JSON.stringify({
                    name: `back-at-a-place/${first}/${second}/${order}/${turned}/${place}/${condition}/${held}/${way}${isCounted ? '/counted' : ''}`,
                    schema: {
                      type: 'object',
                      properties: {
                        seen: N,
                        ...(isCounted && {
                          z: { ...N, default: 5, controls: { active } },
                        }),
                        rows: {
                          type: 'array',
                          prefixItems: [{ type: 'object', allOf: pieces }],
                          items: { type: 'object' },
                        },
                      },
                    },
                    initial: { rows: [{ p }] },
                    ...(isCounted && {
                      inject: {
                        '#/properties/z': [
                          { when: 5, write: { '/seen': { add: 5 } } },
                        ],
                      },
                    }),
                    steps: build(p),
                  }),
                );
              }
