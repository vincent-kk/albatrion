/**
 * Print the forms of `next-rows` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/next-rows.mjs`. Nothing is drawn.
 *
 * What a list says of a row that is not there has to be what the row gets once it stands, so these forms insert rows where the
 * two could part, and defaults make the settings of the row visible as values.
 *
 * - `behind the tuple`: a condition of the repeated row names a place of the list, `/p/1/k` or `../1/k`, while a piece with a
 *   condition declares the first two places as a tuple. The names list the place, the address, how the tuple comes to the
 *   list, whether it is open at the start and the number of rows.
 * - `one condition`: a definition whose condition reads the row is a field in one piece and a piece of that field in another.
 *   The names list the order of the pieces, what chooses the first one, whether the definition is referred to, and the rows.
 * - `under a row`: a condition of the outside changes the default at a place of a tuple that has a row, and the row leaves and
 *   comes back.
 */
const N = { type: 'number' };
const when = (active, more) => ({ controls: { active }, ...more });
const print = (name, schema, initial, steps) =>
  console.log(
    JSON.stringify({
      name: ['next-rows', ...name].join('/'),
      schema: { type: 'object', ...schema },
      inject: {},
      initial,
      steps,
    }),
  );
const set = (path, value) => ({ set: [path, value] });
const push = (list, ...value) => ({ push: [list, ...value] });
const rows = (count) => Array.from({ length: count }, () => ({}));

const row = (address) => ({
  type: 'object',
  properties: { k: N },
  allOf: [when(`${address}/k === undefined`, { properties: { x: { ...N, default: 7 } } })],
});
const place = (value) => ({ type: 'object', properties: { x: { ...N, default: value } } });
const TUPLE = { prefixItems: [place(1), place(2)] };
const TUPLES = {
  'in a piece': (items) => ({ type: 'array', items, allOf: [when('/m === 1', TUPLE)] }),
  'by reference': (items) => ({ type: 'array', items, allOf: [when('/m === 1', { $ref: '#/$defs/Tuple' })] }),
  'behind an open place': (items) => ({
    type: 'array',
    prefixItems: [place(1)],
    items,
    allOf: [when('/m === 1', { prefixItems: [{}, place(2)] })],
  }),
};
for (const at of [0, 1, 2])
  for (const [address, start] of [['absolute', '/p'], ['relative', '..']])
    for (const [way, build] of Object.entries(TUPLES))
      for (const m of [0, 1])
        for (const count of [0, 1])
          print(
            ['behind the tuple', at, address, way, m ? 'open' : 'closed', count],
            { properties: { m: N, p: build(row(`${start}/${at}`)) }, $defs: { Tuple: TUPLE } },
            { m, p: rows(count) },
            [push('p', {}), push('p', { k: 1 }), set('m', 1 - m), push('p', {}), { pop: ['p'] }, set('m', m)],
          );

const D = { ...N, default: 3, controls: { active: '../a === 1' } };
for (const [form, definition] of [['referred to', { $ref: '#/$defs/D' }], ['in place', D]])
  for (const [chosen, active] of [['by the row', './b === 1'], ['from outside', '/s === 1']])
    for (const order of ['field first', 'piece first'])
      for (const count of [0, 1]) {
        const pieces = [
          when(active, { properties: { x: definition } }),
          { properties: { x: { ...N, default: 4, allOf: [definition] } } },
        ];
        const items = {
          type: 'object',
          properties: { a: N, b: N },
          allOf: order === 'field first' ? pieces : pieces.reverse(),
        };
        print(
          ['one condition', order, chosen, form, count],
          { properties: { s: N, p: { type: 'array', items } }, $defs: { D } },
          { s: 0, p: rows(count) },
          [push('p', {}), push('p', { a: 1 }), push('p', { a: 1, b: 1 }), set('s', 1), push('p', {}), push('p', { b: 1 })],
        );
      }

for (const [way, wrap] of [
  ['in place', (each) => each],
  ['by reference', () => ({ $ref: '#/$defs/P' })],
])
  for (const on of [0, 1]) {
    const P = place(5);
    P.allOf = [when('/on === 1', { properties: { x: { default: 6 } } })];
    print(
      ['under a row', way, on ? 'on' : 'off'],
      { properties: { on: N, p: { type: 'array', prefixItems: [wrap(P), N] } }, $defs: { P } },
      { on, p: rows(1) },
      [set('on', 1 - on), { pop: ['p'] }, push('p', {}), set('on', on), { clear: ['p'] }, push('p', {}), push('p', 1)],
    );
  }
