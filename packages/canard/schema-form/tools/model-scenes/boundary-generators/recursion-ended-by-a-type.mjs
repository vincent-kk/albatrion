/**
 * Print the forms of `recursion-ended-by-a-type` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/recursion-ended-by-a-type.mjs`. Nothing is drawn.
 *
 * A definition holds itself without an end, and a piece with a condition gives the field that comes back a type without fields. While
 * the condition holds, the recursion ends there, and nothing below shows. The names list the type, how the piece is written, whether
 * the field of the definition itself has it or that of a neighbour, which has it from the second level on, what the condition reads,
 * where the definition is used, and what is loaded.
 */
const NUMBER = { type: 'number' };
const [A, C, END] = ['A', 'C', 'END'].map((name) => ({ $ref: `#/$defs/${name}` }));
const TYPES = { null: { type: 'null' }, 'a string': { type: 'string' } };
const WRITTEN = {
  'in allOf': (piece) => ({ allOf: [piece] }),
  'in anyOf': (piece) => ({ anyOf: [piece] }),
  'behind a reference': () => ({ allOf: [END] }),
};
const HOLDERS = {
  'its own field': (written) => ({ A: { properties: { x: NUMBER, next: { ...written, $ref: A.$ref } } } }),
  'the field of a neighbour': (written) => ({
    A: { allOf: [{ properties: { next: C } }, { properties: { x: NUMBER, next: A } }] },
    C: { properties: { next: written } },
  }),
};
const CONDITIONS = { 'the root': '/u === 1', 'the level above': '../x === undefined && /u === 1' };
const PLACES = {
  'a field': { name: 'r', path: ['r'], schema: A, load: (value) => value && { r: value } },
  'a field with a condition': {
    name: 'r',
    path: ['r'],
    schema: { ...A, controls: { active: '/go === 1' } },
    load: (value) => value && { r: value },
  },
  'a row': { name: 'rows', path: ['rows', 0], schema: { type: 'array', items: A }, load: (value) => ({ rows: [value ?? {}] }) },
};
const LOADS = { nothing: undefined, 'two levels': { x: 1, next: { x: 2 } } };
for (const [said, type] of Object.entries(TYPES))
  for (const [written, write] of Object.entries(WRITTEN))
    for (const [holder, hold] of Object.entries(HOLDERS))
      for (const [read, active] of Object.entries(CONDITIONS))
        for (const [place, { name, path, schema, load }] of Object.entries(PLACES))
          for (const [given, value] of Object.entries(LOADS)) {
            const piece = { ...type, controls: { active } };
            console.log(
              JSON.stringify({
                name: `recursion-ended-by-a-type/${said}/${written}/${holder}/${read}/${place}/${given}`,
                schema: {
                  type: 'object',
                  properties: { u: NUMBER, go: NUMBER, [name]: schema },
                  $defs: { ...hold(write(piece)), ...(written === 'behind a reference' && { END: piece }) },
                },
                initial: { u: 1, ...load(value) },
                steps: [{ set: ['go', 1] }, { set: [[...path, 'x'], 3] }, { set: ['go', 0] }, { set: ['go', 1] }],
              }),
            );
          }
