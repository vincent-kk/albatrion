/**
 * Print the forms of `implied-beside-types` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/implied-beside-types.mjs`. Nothing is drawn.
 *
 * A structure or literals imply the kind of a field, and another declaration states a type, at times one of another kind. Only
 * the stated type restricts the value, while it applies. The names list where the field stands, where the type is stated, what
 * implies the kind, the type, and the value the form opens with while the type applies.
 */
const NUMBER = { type: 'number' };
const IMPLIED = {
  properties: { properties: { x: NUMBER } },
  items: { items: NUMBER },
  numbers: { enum: [1, 2] },
  texts: { enum: ['1', 'b'] },
  booleans: { enum: [true, false] },
};
const TYPES = {
  string: 'string',
  number: 'number',
  boolean: 'boolean',
  null: 'null',
  object: 'object',
  array: 'array',
  'number or null': ['number', 'null'],
  'string or number': ['string', 'number'],
};
/** Where the type is stated: `own` gives what the field says, `around` what a piece of the object around it says. */
const STATEMENTS = {
  'in the field': (implied, type) => ({ own: { ...implied, allOf: [{ type }] } }),
  'in the field under a condition': (implied, type) => ({ own: { ...implied, allOf: [{ type, controls: { active: '/a === 1' } }] } }),
  'around the field under a condition': (implied, type) => ({ own: implied, around: { type } }),
};
const PLACES = {
  field: [(own) => ({ p: own }), ['p'], (p) => ({ p })],
  row: [(own) => ({ r: { type: 'array', items: own } }), ['r', 0], (p) => ({ r: [p] })],
};
const VALUES = ['x', '1', 1, true, null, { x: 3 }, [4]];
/** What a form opens with: a text, and the containers whose content the layout of the field has to keep. */
const OPENINGS = { text: 'x', object: { x: 3, y: 9 }, list: [4, 5] };

for (const [place, [declare, address, fill]] of Object.entries(PLACES))
  for (const [where, state] of Object.entries(STATEMENTS))
    for (const [implied, literal] of Object.entries(IMPLIED))
      for (const [name, type] of Object.entries(TYPES)) {
        const { own, around } = state(literal, type);
        const set = (value) => ({ set: [address, value] });
        const turn = (a) => ({ set: [['a'], a] });
        for (const [opening, given] of Object.entries(OPENINGS)) console.log(
          JSON.stringify({
            name: `implied-beside-types/${place}/${where}/${implied}/${name}/${opening}`,
            schema: {
              type: 'object',
              properties: { a: NUMBER, ...declare(own) },
              ...(around && { allOf: [{ properties: declare(around), controls: { active: '/a === 1' } }] }),
            },
            initial: { a: 1, ...fill(given) },
            steps: [
              turn(0),
              turn(1),
              { overwrite: { a: 1, ...fill(given) } },
              ...VALUES.flatMap((value) => [turn(0), set(value), turn(1), set(value)]),
              { overwrite: { a: 0, ...fill(1) } },
              { merge: { a: 1, ...fill('x') } },
            ],
          }),
        );
      }
