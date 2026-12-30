/**
 * Print the forms of `one-address-of-two-declarations` of the boundary table, one JSON object a line, without the answers of the
 * model: `node tools/model-scenes/boundary-generators/one-address-of-two-declarations.mjs`. Nothing is drawn.
 *
 * Two pieces declare the field `k`: every ordered pair of what a declaration can say about its kind, with a condition on the first,
 * on the second or on both. The conditions leave and come back one after the other. The names list what each piece says and when it
 * applies, the first value of `k`, and which conditions hold at the start.
 */
const NUMBER = { type: 'number' };
/** What a declaration says about the kind of its field. */
const DECLARATIONS = {
  rows: { items: NUMBER },
  places: { prefixItems: [NUMBER] },
  names: { properties: { e: NUMBER } },
  object: { type: 'object' },
  array: { type: 'array' },
  'object with names': { type: 'object', properties: { e: NUMBER } },
  'array with rows': { type: 'array', items: NUMBER },
  number: NUMBER,
  null: { type: 'null' },
  'object or null': { type: ['object', 'null'] },
  title: { title: 'x' },
};
/** By the first and the second piece: the condition of each, undefined for one that always applies. */
const CONDITIONS = [
  ['/a === 1', '/b === 1'],
  ['/a === 1', undefined],
  [undefined, '/b === 1'],
];
const VALUES = { nothing: {}, null: { k: null }, 'a number': { k: 5 }, 'a list': { k: [7] }, 'the name': { k: { e: 7 } }, 'another name': { k: { z: 7 } } };
const STARTS = [[1, 1], [1, 0], [0, 1]];
const STEPS = [['a', 0], ['b', 0], ['a', 1], ['b', 1], ['a', 0], ['a', 1]].map((set) => ({ set }));

const declare = (k, active) => ({ ...(active && { controls: { active } }), properties: { k } });
const tell = (name, active) => `${name} ${active ? `if ${active[1]}` : 'always'}`;
for (const [first, one] of Object.entries(DECLARATIONS))
  for (const [second, other] of Object.entries(DECLARATIONS))
    for (const [firstActive, secondActive] of CONDITIONS)
      for (const [value, held] of Object.entries(VALUES))
        for (const [a, b] of STARTS) {
          if (first === second) continue;
          console.log(
            JSON.stringify({
              name: `one-address-of-two-declarations/${tell(first, firstActive)}, ${tell(second, secondActive)}/${value}/${a}${b}`,
              schema: {
                type: 'object',
                properties: { a: NUMBER, b: NUMBER },
                allOf: [declare(one, firstActive), declare(other, secondActive)],
              },
              initial: { a, b, ...held },
              steps: STEPS,
            }),
          );
        }
