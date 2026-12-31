/**
 * Print the forms of `conditions-on-the-field` of the boundary table, one JSON object a line, without the answers of the model:
 * `node conditions-on-the-field.mjs`. Two declarations of the field `k` have their conditions on the field itself or on the piece around
 * it.
 *
 * declarations  rows, names or places without a type, an object or a list with or without what is in it, a number, null, or only a title
 * conditions    on the field (`own`) or on the piece around it (`piece`), the same for both, two different ones, or none for one (`-`)
 * held          nothing, null, a number, a list or an object as the form opens; the last two only where the declarations differ
 *
 * A condition on the field hides the whole field and chooses none of its declarations. The steps turn the conditions, and two of them
 * write an object or a list to the hidden field in the same input that shows it.
 */
const N = { type: 'number' };
const DECLARATIONS = {
  items: { items: N },
  props: { properties: { e: N } },
  prefix: { prefixItems: [N] },
  tObj: { type: 'object' },
  tArr: { type: 'array' },
  tObjE: { type: 'object', properties: { e: N } },
  tArrI: { type: 'array', items: N },
  tNum: N,
  tNull: { type: 'null' },
  title: { title: 'x' },
};
const [A, B, NONE] = ['/a === 1', '/b === 1', '-'];
const CONDITIONS = [
  ...[A, B].flatMap((second) =>
    ['own', 'piece'].flatMap((one) =>
      ['own', 'piece'].map((two) => [A, one, second, two]),
    ),
  ),
  [A, 'own', NONE, 'own'],
  [A, 'piece', NONE, 'own'],
  [NONE, 'own', B, 'own'],
  [NONE, 'own', B, 'piece'],
];
const HELD = [{}, { k: null }, { k: 5 }, { k: [7] }, { k: { e: 7 } }];
const STEPS = [
  { set: ['a', 0] },
  { set: ['a', 1] },
  { set: ['b', 0] },
  { merge: { b: 1, k: { e: 9 } } },
  { set: ['a', 0] },
  { merge: { a: 1, k: [8] } },
  { set: ['b', 0] },
  { set: ['b', 1] },
];

/** One piece of the schema that declares `k`. */
const declare = (name, active, place) => {
  const controls = active === NONE ? {} : { controls: { active } };
  return place === 'own'
    ? { properties: { k: { ...DECLARATIONS[name], ...controls } } }
    : { ...controls, properties: { k: DECLARATIONS[name] } };
};

for (const one of Object.keys(DECLARATIONS))
  for (const two of Object.keys(DECLARATIONS))
    for (const [first, firstPlace, second, secondPlace] of CONDITIONS)
      for (const [index, held] of HELD.entries()) {
        if (one === two && index > 2) continue;
        // The engine opens no form in which nothing says what the field is.
        if (one === 'title' && two === 'title') continue;
        console.log(
          JSON.stringify({
            name: `conditions-on-the-field/${one}@${first}:${firstPlace}|${two}@${second}:${secondPlace}/${index}`,
            schema: {
              type: 'object',
              properties: { a: N, b: N },
              allOf: [
                declare(one, first, firstPlace),
                declare(two, second, secondPlace),
              ],
            },
            initial: { a: 1, b: 1, ...held },
            steps: STEPS,
          }),
        );
      }
