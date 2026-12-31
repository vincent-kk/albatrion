/**
 * Print the forms of `added-to-a-protected-value` of the boundary table, one JSON object a line, without the answers of the model:
 * `node added-to-a-protected-value.mjs`. A field that shows its value whole appears with a default or with what it kept. A handler adds to
 * the value in the same wave, and a handler of a later wave writes to the field again.
 *
 * field    rows without a type that show an object, or names without a type that show a list
 * value    an empty default, or a kept value of the other kind with an entry of its own
 * added    a name, a whole object, a whole list, or nothing
 * written  a list, another object, the same name, one more name, a number, null, or nothing, one or two waves later
 *
 * What the field appeared with is protected until the input has settled. What a handler added is not, so a later one can take it away.
 */
const N = { type: 'number' };
const FIELDS = {
  'rows show an object': { layout: { items: N }, empty: {}, kept: { k: 6 } },
  'names show a list': {
    layout: { properties: { x: N } },
    empty: [],
    kept: [6],
  },
};
const ADDED = {
  name: { '/p/x': 11 },
  object: { '/p': { give: { x: 11, k: 9 } } },
  list: { '/p': { give: [11, 12] } },
  nothing: {},
};
const WRITTEN = {
  list: { '/p': { give: [21, 22] } },
  object: { '/p': { give: { y: 21 } } },
  'same name': { '/p/x': 21 },
  'one more name': { '/p/y': 21 },
  number: { '/p': 21 },
  null: { '/p': { give: null } },
  nothing: {},
};

for (const [field, { layout, empty, kept }] of Object.entries(FIELDS))
  for (const value of ['default', 'kept'])
    for (const [added, first] of Object.entries(ADDED))
      for (const [written, second] of Object.entries(WRITTEN))
        for (const waves of [1, 2]) {
          const p = {
            ...layout,
            ...(value === 'default' && { default: empty }),
            controls: { active: '/a === 1' },
          };
          console.log(
            JSON.stringify({
              name: `added-to-a-protected-value/${field}/${value}/${added}/${written}/${waves}`,
              schema: {
                type: 'object',
                properties: { a: N, w: N, u: N, v: N, p },
              },
              initial: { a: 0, ...(value === 'kept' && { p: kept }) },
              inject: {
                '#/properties/w': [
                  { when: 1, write: { '/a': 1, '/u': 1, ...first } },
                ],
                '#/properties/u': [
                  { when: 1, write: waves === 1 ? second : { '/v': 1 } },
                ],
                ...(waves === 2 && {
                  '#/properties/v': [{ when: 1, write: second }],
                }),
              },
              steps: [{ set: ['w', 1] }, { set: ['a', 0] }, { set: ['a', 1] }],
            }),
          );
        }
