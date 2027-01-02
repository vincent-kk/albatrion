/**
 * Print the forms of `originals-under-a-rule` of the boundary table, one JSON object a line, without the answers of the model:
 * `node originals-under-a-rule.mjs`. The field `p` keeps a value that nothing shows, and a handler writes to it while the conditions
 * bring the declaration that can show it together with a type that cannot.
 *
 * kept        an object, an object deeper, a list, or a list of objects, whose declaration applies while `/a === 1`, on the field itself or
 *             on the piece around it
 * hidden by   a number, null, or the other container, on a piece with `/b === 1`, written before or after the declaration
 * given       a part at a name, at a new name, at a position or deeper, or a whole object, a whole list or a number
 * wave        with both conditions, before or after them, or in the wave after them
 *
 * Then `b` turns off and on, and `a` as well. An original goes before what a rule proposes for as long as its container goes on, so what the
 * handler left out is there again.
 */
const N = { type: 'number' };
const KEPT = {
  object: [{ properties: { x: N } }, { x: 7, k: 6 }],
  'object below': [
    { properties: { x: { properties: { m: N } } } },
    { x: { m: 7 } },
  ],
  list: [{ items: N }, [7, 8]],
  'list of objects': [
    { items: { properties: { m: N } } },
    [{ m: 7 }, { m: 8 }],
  ],
};
const HIDING = {
  number: N,
  null: { type: 'null' },
  container: (kept) =>
    Array.isArray(kept) ? { type: 'object' } : { type: 'array' },
};
const GIVEN = {
  name: { '/p/x': 21 },
  'new name': { '/p/n': 21 },
  position: { '/p/0': 21 },
  deeper: { '/p/x/m': 21 },
  'row below': { '/p/0/m': 21 },
  'whole object': { '/p': { give: { x: 21, n: 22 } } },
  'whole list': { '/p': { give: [21] } },
  scalar: { '/p': 21 },
};
const TURN = { '/a': 1, '/b': 1 };
const WAVES = {
  'before the turn': (given) => [{ ...given, ...TURN }],
  'after the turn': (given) => [{ ...TURN, ...given }],
  'next wave': (given) => [{ ...TURN, '/u': 1 }, given],
};

for (const [held, [layout, kept]] of Object.entries(KEPT))
  for (const place of ['field', 'piece'])
    for (const [hiding, type] of Object.entries(HIDING))
      for (const order of ['hidden last', 'hidden first'])
        for (const [name, given] of Object.entries(GIVEN))
          for (const [wave, build] of Object.entries(WAVES)) {
            const active = '/a === 1';
            const pieces = [
              place === 'field'
                ? { properties: { p: { ...layout, controls: { active } } } }
                : { controls: { active }, properties: { p: layout } },
              {
                controls: { active: '/b === 1' },
                properties: {
                  p: typeof type === 'function' ? type(kept) : type,
                },
              },
            ];
            const [first, second] = build(given);
            console.log(
              JSON.stringify({
                name: `originals-under-a-rule/${held}/${place}/${hiding}/${order}/${name}/${wave}`,
                schema: {
                  type: 'object',
                  properties: { a: N, b: N, w: N, u: N },
                  allOf: order === 'hidden last' ? pieces : pieces.reverse(),
                },
                initial: { a: 0, b: 0, p: kept },
                inject: {
                  '#/properties/w': [{ when: 1, write: first }],
                  ...(second && {
                    '#/properties/u': [{ when: 1, write: second }],
                  }),
                },
                steps: [
                  { set: ['w', 1] },
                  { set: ['b', 0] },
                  { set: ['b', 1] },
                  { set: ['a', 0] },
                  { set: ['b', 0] },
                  { set: ['a', 1] },
                ],
              }),
            );
          }
