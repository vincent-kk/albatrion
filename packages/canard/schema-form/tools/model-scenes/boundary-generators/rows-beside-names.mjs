/**
 * Print the forms of `rows-beside-names` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/rows-beside-names.mjs`. Nothing is drawn.
 *
 * One piece gives the field `k` rows and another one gives it names, under conditions of two fields, and neither states a type. The
 * engine opens the form, because the conditions could exclude each other, and while both apply the node is that of the piece written
 * first. Each form is loaded with both applied, and then the condition of the first piece is turned off, on and off. The names list
 * which piece is written first and what is loaded.
 *
 * In the last two forms one piece gives `k` an object without names beside the rows of the other one, whose condition is turned off, on
 * and off. The rows leave with it, also where null hid them.
 */
const NUMBER = { type: 'number' };
const when = (active, k) => ({ controls: { active }, properties: { k } });
const PIECES = {
  rows: { items: NUMBER },
  names: { properties: { e: NUMBER } },
};
const LOADS = { 'an object': { e: 7 }, 'a list': [7] };
for (const [first, second] of [
  ['rows', 'names'],
  ['names', 'rows'],
])
  for (const [loaded, k] of Object.entries(LOADS))
    console.log(
      JSON.stringify({
        name: `rows-beside-names/${first} first/${loaded}`,
        schema: {
          type: 'object',
          properties: { u: NUMBER, v: NUMBER },
          allOf: [
            when('./u === 1', PIECES[first]),
            when('./v === 1', PIECES[second]),
          ],
        },
        initial: { u: 1, v: 1, k },
        steps: [{ set: ['u', 0] }, { set: ['u', 1] }, { set: ['u', 0] }],
      }),
    );
for (const [title, hiding] of [
  ['shown', {}],
  [
    'hidden by null',
    { allOf: [{ controls: { active: '/u === 1' }, type: 'null' }] },
  ],
])
  console.log(
    JSON.stringify({
      name: `rows-beside-names/an object without names/rows ${title}`,
      schema: {
        type: 'object',
        properties: { u: NUMBER },
        allOf: [
          when('./u !== 5', { properties: {} }),
          when('./u === 1', { ...PIECES.rows, ...hiding }),
        ],
      },
      initial: { u: 1, k: [7] },
      steps: [{ set: ['u', 0] }, { set: ['u', 1] }, { set: ['u', 0] }],
    }),
  );
