/**
 * Print the forms of `implied-types` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/implied-types.mjs`. Nothing is drawn.
 *
 * A field has an `enum` or a `const` and no type. The literals give the field its node and restrict no value, so every value
 * shows as it came. With a type stated beside them, the type reads the value. The names list where the field stands, how the
 * type is stated, and the literals.
 */
const NUMBER = { type: 'number' };
const LITERALS = {
  numbers: [{ enum: [5, 6] }, 'number'],
  texts: [{ enum: ['5', 'b'] }, 'string'],
  booleans: [{ enum: [true, false] }, 'boolean'],
  'zero and null': [{ enum: [0, null] }, 'number'],
  'an empty text': [{ const: '' }, 'string'],
  'false alone': [{ const: false }, 'boolean'],
  'null alone': [{ const: null }, 'null'],
};
/** How the type is stated: nowhere, in the field, or in a piece that a condition chooses. */
const TYPES = {
  'no type': (literal) => literal,
  type: (literal, type) => ({ type, ...literal }),
  'a type under a condition': (literal, type, path) => ({
    ...literal,
    allOf: [{ type, controls: { active: `${path} === 1` } }],
  }),
  'a literal under a condition': (literal, type, path) => ({
    allOf: [{ ...literal, controls: { active: `${path} === 1` } }],
  }),
};
const PLACES = {
  field: [(p) => ({ p }), ['p'], (p) => ({ p }), '../a'],
  row: [(p) => ({ r: { type: 'array', items: p } }), ['r', 0], (p) => ({ r: [p] }), '/a'],
};
const VALUES = ['5', 5, 'abc', '', 0, true, 'true', false, null, [4], { m: 3 }];

for (const [place, [declare, address, fill, path]] of Object.entries(PLACES))
  for (const [stated, write] of Object.entries(TYPES))
    for (const [name, [literal, type]] of Object.entries(LITERALS))
      for (const [start, settings] of Object.entries({ 'no default': {}, 'a text by default': { default: '5' } }))
        console.log(
          JSON.stringify({
            name: `implied-types/${place}/${stated}/${name}/${start}`,
            schema: {
              type: 'object',
              properties: { a: NUMBER, ...declare({ ...write(literal, type, path), ...settings }) },
            },
            initial: { a: 0 },
            steps: [
              { overwrite: { a: 1, ...fill('5') } },
              ...VALUES.flatMap((value) => [{ set: [address, value] }, { set: [['a'], 1] }, { set: [['a'], 0] }]),
              { overwrite: { a: 0, ...fill(5) } },
            ],
          }),
        );
