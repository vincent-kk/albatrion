/**
 * Print the forms of `originals-of-a-moved-row` of the boundary table, one JSON object a line, without the answers of the model:
 * `node originals-of-a-moved-row.mjs`. A row with `p` leaves the only place of `prefixItems` for a place of `items`, which declares `p`
 * otherwise, a handler writes there, and the row comes back.
 *
 * first   what the fixed place declares for `p`: rows, two fixed rows, or names, always, on its own condition, or on a piece
 * later   what the later places declare: nothing, rows, names, names of nothing, or a number, always, on its own condition, or on a piece
 * given   to `p` the same kind of value, an equal one, another kind, a number, null, or a part; to the row an object with `p` or without; or
 *         a whole list of rows
 * again   whether a second handler writes a part one wave later
 * when    with the input that moves the row, or with the next one
 *
 * What the fields of the first place kept waits while the row is away. It is gone only when its container does not go on: an object in the
 * place of an object goes on and so does everything around a part, while a list given anew ends all below it.
 */
const N = { type: 'number' };
const LAYOUTS = {
  rows: { items: N },
  fixed: { prefixItems: [N, N] },
  names: { properties: { x: N } },
  empty: { properties: {} },
  number: N,
};
const DECLARED = {
  always: (p) => ({ properties: { p } }),
  field: (p, active) => ({ properties: { p: { ...p, controls: { active } } } }),
  piece: (p, active) => ({
    properties: {},
    allOf: [{ controls: { active }, properties: { p } }],
  }),
};
const add = (row, properties) => ({
  type: 'object',
  ...row,
  properties: { ...row.properties, ...properties },
});

for (const first of ['rows', 'fixed', 'names'])
  for (const [declared, declareFirst] of Object.entries(DECLARED))
    for (const later of ['nothing', 'rows', 'names', 'empty', 'number'])
      for (const [offered, declareLater] of Object.entries(DECLARED)) {
        if (later === 'nothing' && offered !== 'always') continue;
        const isList = first !== 'names';
        const p = isList ? [7] : { x: 7 };
        const same = isList ? [9] : { x: 9 };
        const part = isList ? '/r/1/p/0' : '/r/1/p/x';
        const GIVEN = {
          same: { '/r/1/p': { give: same } },
          equal: { '/r/1/p': { give: p } },
          other: { '/r/1/p': { give: isList ? { x: 9 } : [9] } },
          number: { '/r/1/p': 9 },
          null: { '/r/1/p': { give: null } },
          part: { [part]: 9 },
          row: { '/r/1': { give: { p: same } } },
          'row without it': { '/r/1': { give: {} } },
          list: { '/r': { give: [{}, { p: same }] } },
        };
        for (const [given, write] of Object.entries(GIVEN))
          for (const again of ['same', 'part', 'list'].includes(given)
            ? [false, true]
            : [false])
            for (const when of ['same input', 'next input']) {
              const isSame = when === 'same input';
              const place = declareFirst(
                LAYOUTS[first],
                declared === 'piece' ? '/a === 0' : '/a === 1',
              );
              const handler = {
                when: 1,
                write: { '/a': 1, ...write, ...(again && { '/v': 1 }) },
              };
              console.log(
                JSON.stringify({
                  name: `originals-of-a-moved-row/${first}/${declared}/${later}/${offered}/${given}/${again ? 'again' : 'once'}/${when}`,
                  schema: {
                    type: 'object',
                    properties: {
                      a: N,
                      w: N,
                      v: N,
                      r: {
                        type: 'array',
                        prefixItems: [add(place, { go: N })],
                        items: add(
                          later === 'nothing'
                            ? {}
                            : declareLater(LAYOUTS[later], '/a === 1'),
                          {},
                        ),
                      },
                    },
                  },
                  initial: { a: 0, r: [{ p }] },
                  inject: {
                    [isSame
                      ? '#/properties/r/prefixItems/0/properties/go'
                      : '#/properties/w']: [handler],
                    ...(again && {
                      '#/properties/v': [{ when: 1, write: { [part]: 11 } }],
                    }),
                  },
                  steps: [
                    { insert: ['r', 0, isSame ? { go: 1 } : {}] },
                    ...(isSame ? [] : [{ set: ['w', 1] }]),
                    { remove: ['r', 0] },
                    { set: ['a', 0] },
                  ],
                }),
              );
            }
      }
