/**
 * Print the forms of the origin `lists-given-again`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/lists-given-again.mjs`. A hidden field that can show names gets a list whose rows are
 * containers, so it shows its names for one wave while the list waits. In that wave a handler gives the field, a row or a place in the
 * row another value. What the rows keep of the first list depends on whether the list was given anew. The table keeps the full product.
 *
 * place        where the field is
 * item         what the rows are; the places of `gated` rows are on only while `b` is 1
 * rows         `beside` declares the rows all the time, `piece` only with the condition that shows the field
 * kept         what the form opens with at the field
 * given        what the handler that shows the field gives it
 * written      where the later handler writes, and what
 * by           who writes later: a handler of the `name` that shows for a wave, or of a `peer` outside the field
 * b            whether gated places are on as the list comes
 */
const N = { type: 'number' };
const GATED = { ...N, controls: { active: '/b === 1' } };
const list = (items) => ({ type: 'array', items });
const ITEMS = {
  'numbers': list(N),
  'gated numbers': list(GATED),
  'lists of numbers': list(list(N)),
  'an object': { type: 'object', properties: { x: N, y: GATED } },
};
const KEPT = { nothing: undefined, '[[7, 8]]': [[7, 8]], '{x: 7}': { x: 7 } };
const GIVEN = { '[[5]]': [[5]], '[[5, 6], [4]]': [[5, 6], [4]], '[[[5]]]': [[[5]]], '[{x: 5, y: 6}]': [{ x: 5, y: 6 }] };
const WRITTEN = {
  '[[9]]': ['', [[9]]],
  '[[9, 8]]': ['', [[9, 8]]],
  '[9]': ['', [9]],
  '[[]]': ['', [[]]],
  '[]': ['', []],
  '[[[9]]]': ['', [[[9]]]],
  '[{x: 9}]': ['', [{ x: 9 }]],
  '{x: 9}': ['', { x: 9 }],
  '[9] in the row': ['/0', [9]],
};
const PLACES = {
  root: ['/p', '#', (fields, p) => ({ ...fields, p }), (value) => value],
  row: ['/r/0/p', '#/properties/r/items', (fields, p) => ({ ...fields, r: list({ type: 'object', properties: { p } }) }), (value) => ({ r: [value] })],
};

for (const [place, [path, at, lay, hold]] of Object.entries(PLACES))
  for (const [item, items] of Object.entries(ITEMS))
    for (const rows of ['beside', 'piece'])
      for (const [kept, old] of Object.entries(KEPT))
        for (const [given, value] of Object.entries(GIVEN))
          for (const [written, [below, later]] of Object.entries(WRITTEN))
            for (const by of ['name', 'peer'])
              for (const b of [0, 1]) {
                const shown = { controls: { active: '/a === 1' } };
                const p = { ...shown, allOf: [{ properties: { x: N } }, rows === 'beside' ? { items } : { items, ...shown }] };
                const write = { [path + below]: { give: later } };
                console.log(
                  JSON.stringify({
                    name: ['lists-given-again', place, item, rows, kept, given, written, by, 'b is ' + b].join('/'),
                    schema: { type: 'object', properties: lay({ a: N, b: N, u: N, v: N }, p) },
                    initial: { a: 0, b, ...hold(old === undefined ? {} : { p: old }) },
                    steps: [{ set: ['u', 1] }, { set: ['b', 1 - b] }, { set: ['a', 0] }, { set: ['a', 1] }],
                    inject: {
                      '#/properties/u': [{ when: 1, write: { '/a': 1, ...(by === 'peer' && { '/v': 1 }), [path]: { give: value } } }],
                      ...(by === 'peer'
                        ? { '#/properties/v': [{ when: 1, write }] }
                        : { [`${at}/properties/p/allOf/0/properties/x`]: [{ write }] }),
                    },
                  }),
                );
              }
