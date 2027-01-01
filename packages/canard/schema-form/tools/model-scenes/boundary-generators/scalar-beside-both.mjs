/**
 * Print the forms of `scalar-beside-both` of the boundary table, one JSON object a line, without the answers of the model:
 * `node scalar-beside-both.mjs`. The field `p` always has a type that takes no container, and beside it rows and names of which one always
 * applies and the other only while `/on === 1`.
 *
 * type       a number, a string, null, or a number that can be null
 * always     rows, a fixed place or names, before or after the type
 * sometimes  the other kind, on the piece around the field or on the field itself
 * held       a value that the type takes, a list, an object or nothing
 *
 * What is declared below a scalar never shows, and it contradicts nothing: JSON Schema asks `items` of a list alone.
 */
const N = { type: 'number' };
const TYPES = {
  number: [N, 5],
  string: [{ type: 'string' }, 'a'],
  null: [{ type: 'null' }, null],
  'number or null': [{ type: ['number', 'null'] }, null],
};
const ROWS = { rows: { items: N }, place: { prefixItems: [N] } };
const NAMES = {
  names: { properties: { x: N } },
  'names, default': { properties: { x: { ...N, default: 4 } } },
};
const active = '/on === 1';

for (const [type, [stated, own]] of Object.entries(TYPES))
  for (const [first, second] of [
    [ROWS, NAMES],
    [NAMES, ROWS],
  ])
    for (const [always, lasting] of Object.entries(first))
      for (const [sometimes, turning] of Object.entries(second))
        for (const condition of ['piece', 'field'])
          for (const order of ['type first', 'type last'])
            for (const [held, value] of Object.entries({
              own,
              list: [7],
              object: { x: 7 },
              nothing: undefined,
            })) {
              const fixed = [
                { properties: { p: stated } },
                { properties: { p: lasting } },
              ];
              if (order === 'type last') fixed.reverse();
              console.log(
                JSON.stringify({
                  name: `scalar-beside-both/${type}/${always}/${sometimes}/${condition}/${order}/${held}`,
                  schema: {
                    type: 'object',
                    properties: { on: N },
                    allOf: [
                      ...fixed,
                      condition === 'piece'
                        ? { controls: { active }, properties: { p: turning } }
                        : {
                            properties: {
                              p: { ...turning, controls: { active } },
                            },
                          },
                    ],
                  },
                  initial: { on: 0, ...(value !== undefined && { p: value }) },
                  steps: [
                    { set: ['on', 1] },
                    { set: ['p', own] },
                    { set: ['p', [7]] },
                    { set: ['on', 0] },
                  ],
                }),
              );
            }
