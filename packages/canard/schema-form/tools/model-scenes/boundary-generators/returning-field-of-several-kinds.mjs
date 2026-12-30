/**
 * Forms whose recursive definition brings a field of its own kind beside a piece with another one, null, a string, a number or rows:
 * the field has a node for each kind, and only that of the object comes back to the definition. The names list the other kind, where
 * the definition stands beside it, whether it has a field of its own, and what is loaded.
 *
 * Prints one JSON object a line without the answers of the model:
 * `node tools/model-scenes/boundary-generators/returning-field-of-several-kinds.mjs`. Nothing is drawn.
 */
const NUMBER = { type: 'number' };
const A = { $ref: '#/$defs/A' };
const when = (active, piece) => ({ ...piece, controls: { active } });
const next = (schema) => ({ properties: { next: schema } });
const OTHERS = { null: { type: 'null' }, 'a string': { type: 'string' }, 'a number': NUMBER, rows: { items: NUMBER } };
/** A type of another kind ends the recursion where it applies. Rows do not, so they stand only where the definition does not. */
const FORMS = {
  'in one piece': (other) => [when('/u !== 1', next({ allOf: [when('/v === 1', other), when('/v !== 1', A)] }))],
  'in one piece, both open': (other) => [when('/v !== 1', next({ allOf: [when('/v !== 1', other), when('/u !== 1', A)] }))],
  'in two pieces': (other) => [when('/u === 1', next({ allOf: [when('/u === 1', other)] })), when('/u === 1', next(A))],
  'in two pieces, turned': (other) => [when('/u === 1', next(A)), when('/u === 1', next({ allOf: [when('/u === 1', other)] }))],
};
const LOADS = {
  'an object': { x: 1, next: { x: 2 } },
  'a list': { x: 1, next: [3] },
  'a text': { x: 1, next: 's' },
  'null': { x: 1, next: null },
};
for (const [said, other] of Object.entries(OTHERS))
  for (const [place, write] of Object.entries(FORMS).filter(([name]) => said !== 'rows' || name.startsWith('in one piece')))
    for (const [fields, own] of Object.entries({ bare: {}, 'with a field': { properties: { x: NUMBER } } }))
      for (const [given, r] of Object.entries(LOADS))
        console.log(
          JSON.stringify({
            name: `returning-field-of-several-kinds/${said}/${place}/${fields}/${given}`,
            schema: { type: 'object', properties: { u: NUMBER, v: NUMBER, r: A }, $defs: { A: { ...own, allOf: write(other) } } },
            initial: { u: 1, v: 1, r },
            steps: [{ set: ['v', 0] }, { set: ['v', 1] }, { set: ['u', 0] }, { set: ['u', 1] }],
          }),
        );
