/**
 * Print the forms of the origin `rows-behind-a-name`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/rows-behind-a-name.mjs`. A hidden field that can show names gets a list, so it shows its
 * names for one wave and its rows from the next one on. In between, a handler writes into the field again. Whether a row takes that, and
 * what the list shows where a row is off, depends on who owned the place as the wave found it. The table keeps the full product.
 *
 * place        where the field is
 * item         what the rows are; `gated` rows are on only while `b` is 1
 * rows         `beside` declares the rows all the time, `piece` only with the condition that shows the field
 * kept         what the form opens with at the field
 * given        what the handler that shows the field gives it
 * written      where the later handler writes, and what
 * by           who writes later: a handler of the `name` that shows for a wave, or of a `peer` outside the field
 * b            whether gated rows are on as the list comes
 */
const N = { type: 'number' };
const GATE = { controls: { active: '/b === 1' } };
const ROW = { type: 'object', properties: { x: N } };
const ITEMS = { number: N, 'gated number': { ...N, ...GATE }, object: ROW, 'gated object': { ...ROW, ...GATE } };
const KEPT = { nothing: undefined, '[7]': [7], '[7, 8]': [7, 8], '{x: 7}': { x: 7 }, 'a number': 7 };
const GIVEN = { '[5]': [5], '[5, 6]': [5, 6], '{x: 5}': { x: 5 }, '[{x: 5, y: 6}]': [{ x: 5, y: 6 }] };
const WRITTEN = { '/0': 9, '/1': 9, '/0/x': 9, '': { give: [9] }, '/x': 9 };
const PLACES = {
  root: ['/p', '#', (fields, p) => ({ ...fields, p }), (value) => value],
  row: ['/r/0/p', '#/properties/r/items', (fields, p) => ({ ...fields, r: { type: 'array', items: { type: 'object', properties: { p } } } }), (value) => ({ r: [value] })],
};

for (const [place, [path, at, lay, hold]] of Object.entries(PLACES))
  for (const [item, items] of Object.entries(ITEMS))
    for (const rows of ['beside', 'piece'])
      for (const [kept, old] of Object.entries(KEPT))
        for (const [given, value] of Object.entries(GIVEN))
          for (const [written, later] of Object.entries(WRITTEN))
            for (const by of ['name', 'peer'])
              for (const b of [0, 1]) {
                const shown = { controls: { active: '/a === 1' } };
                const p = { ...shown, allOf: [{ properties: { x: N } }, rows === 'beside' ? { items } : { items, ...shown }] };
                const write = { [path + written]: later };
                console.log(
                  JSON.stringify({
                    name: ['rows-behind-a-name', place, item, rows, kept, given, written || 'the field', by, 'b is ' + b].join('/'),
                    schema: { type: 'object', properties: lay({ a: N, b: N, u: N, v: N }, p) },
                    initial: { a: 0, b, ...hold(old === undefined ? {} : { p: old }) },
                    steps: [{ set: ['u', 1] }, { set: ['b', 1 - b] }, { set: ['b', b] }, { set: ['a', 0] }, { set: ['a', 1] }],
                    inject: {
                      '#/properties/u': [{ when: 1, write: { '/a': 1, ...(by === 'peer' && { '/v': 1 }), [path]: { give: value } } }],
                      ...(by === 'peer'
                        ? { '#/properties/v': [{ when: 1, write }] }
                        : { [`${at}/properties/p/allOf/0/properties/x`]: [{ write }] }),
                    },
                  }),
                );
              }
