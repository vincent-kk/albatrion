/**
 * Print the forms of `given-to-a-hidden-address` of the boundary table, one JSON object a line, without the answers of the model:
 * `node given-to-a-hidden-address.mjs`. The field `p` is hidden by its own condition, and a handler turns it on and gives it a list or an
 * object with the same return.
 *
 * declarations  names on the field and rows on a piece that applies before the turn, or after it, and the other way round, or both on the
 *               field; in either order
 * hidden by     nothing more, or a number that applies until `b` leaves
 * kept          nothing, a list, or an object
 * given         a list, a longer one, or an object with a name of the declaration and one of its own
 *
 * The declarations in effect as the wave starts divide what the handler gives. A row or a name that belongs to a field then is no part of
 * the list or the object itself, also where no declaration offers the field any more after the turn.
 */
const N = { type: 'number' };
const names = { properties: { x: N } };
const rows = { items: N };
const field = (p) => ({
  properties: { p: { ...p, controls: { active: '/a === 1' } } },
});
const piece = (p, active) => ({ controls: { active }, properties: { p } });
const DECLARED = {
  'both on the field': [field(names), field(rows)],
  'rows before the turn': [field(names), piece(rows, '/a !== 1')],
  'names before the turn': [field(rows), piece(names, '/a !== 1')],
  'rows after the turn': [field(names), piece(rows, '/a === 1')],
  'names after the turn': [field(rows), piece(names, '/a === 1')],
};
const KEPT = { nothing: undefined, list: [5, 6, 7], object: { x: 5, k: 4 } };
const GIVEN = {
  list: [68, 69],
  'longer list': [68, 69, 70, 71],
  object: { x: 68, y: 69 },
};

for (const [declared, pieces] of Object.entries(DECLARED))
  for (const order of ['names first', 'rows first'])
    for (const isNumber of [true, false])
      for (const [held, kept] of Object.entries(KEPT))
        for (const [name, give] of Object.entries(GIVEN))
          console.log(
            JSON.stringify({
              name: `given-to-a-hidden-address/${declared}/${order}/${isNumber ? 'number' : 'nothing more'}/${held}/${name}`,
              schema: {
                type: 'object',
                properties: { a: N, b: N, w: N },
                allOf: [
                  ...(order === 'names first' ? pieces : [...pieces].reverse()),
                  ...(isNumber ? [piece(N, '/b === 1')] : []),
                ],
              },
              initial: {
                a: 0,
                b: 1,
                w: 0,
                ...(kept !== undefined && { p: kept }),
              },
              inject: {
                '#/properties/w': [
                  { when: 1, write: { '/a': 1, '/p': { give } } },
                ],
              },
              steps: [
                { set: ['w', 1] },
                { set: ['b', 0] },
                { set: ['a', 0] },
                { set: ['a', 1] },
                { set: ['b', 1] },
                { set: ['b', 0] },
              ],
            }),
          );
