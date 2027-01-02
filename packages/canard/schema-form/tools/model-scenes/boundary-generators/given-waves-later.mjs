/**
 * Print the forms of `given-waves-later` of the boundary table, one JSON object a line, without the answers of the model:
 * `node given-waves-later.mjs`. A handler turns the declarations of `p` on, which shows what `p` kept, and a handler gives `p` a value in
 * the same wave or up to three waves later.
 *
 * declarations  the rows on a piece and the names on the field, the other way round, both on pieces, or rows that stay beside names on the
 *               field
 * default       of the row and of the name, or none
 * kept          a list, an object, a number, or nothing
 * waves         how many lie between
 * given         an equal list, another one, a longer one, an empty one, an object, a number, null, or a part of the list or the object
 *
 * What appeared is protected until the input has settled. A row that the list still shows itself has no field of its own yet: when one
 * appears there, what the list showed is gone and the field takes what the handler gives; when none does, the list keeps it.
 */
const N = { type: 'number' };
const DECLARED = {
  'rows on a piece': (rows, names) => [piece(rows), field(names)],
  'names on a piece': (rows, names) => [field(rows), piece(names)],
  'both on pieces': (rows, names) => [piece(rows), piece(names)],
  'rows stay': (rows, names) => [{ properties: { p: rows } }, field(names)],
};
const active = '/a === 1';
const piece = (p) => ({ controls: { active }, properties: { p } });
const field = (p) => ({ properties: { p: { ...p, controls: { active } } } });
const KEPT = { list: [7], object: { x: 7 }, number: 7, nothing: undefined };
const GIVEN = {
  'equal list': { '/p': { give: [7] } },
  'another list': { '/p': { give: [9] } },
  'longer list': { '/p': { give: [9, 10] } },
  'empty list': { '/p': { give: [] } },
  object: { '/p': { give: { x: 9, n: 10 } } },
  number: { '/p': 9 },
  null: { '/p': { give: null } },
  position: { '/p/0': 9 },
  name: { '/p/x': 9 },
};

for (const [declared, declare] of Object.entries(DECLARED))
  for (const hasDefault of [false, true])
    for (const [held, kept] of Object.entries(KEPT))
      for (const waves of [0, 1, 2, 3])
        for (const [name, given] of Object.entries(GIVEN)) {
          const shape = (value) => (hasDefault ? { ...N, default: value } : N);
          const chain = ['w', 'u', 'v', 't'].slice(0, waves + 1);
          const inject = Object.fromEntries(
            chain.map((from, index) => [
              `#/properties/${from}`,
              [
                {
                  when: 1,
                  write: {
                    ...(index === 0 && { '/a': 1 }),
                    ...(index < waves
                      ? { [`/${chain[index + 1]}`]: 1 }
                      : given),
                  },
                },
              ],
            ]),
          );
          console.log(
            JSON.stringify({
              name: `given-waves-later/${declared}/${hasDefault ? 'default' : 'no default'}/${held}/${waves}/${name}`,
              schema: {
                type: 'object',
                properties: { a: N, w: N, u: N, v: N, t: N },
                allOf: declare(
                  { items: shape(55) },
                  { properties: { x: shape(66) } },
                ),
              },
              initial: { a: 0, ...(kept !== undefined && { p: kept }) },
              inject,
              steps: [
                { set: ['w', 1] },
                { set: ['a', 0] },
                { set: ['a', 1] },
                { merge: { p: [97] } },
                { set: ['a', 0] },
                { set: ['a', 1] },
              ],
            }),
          );
        }
