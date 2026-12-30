/**
 * Print the forms of `another-kind-on-the-way-back` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/another-kind-on-the-way-back.mjs`. Nothing is drawn.
 *
 * `A` has a field of `C`, which states a type without children and writes a field of `B` nevertheless. `B` comes back to itself and
 * brings `A` again, so below the first level the field of `A` stands beside one of `B`: it is bound to the same declarations as on
 * the first level and has a node of its type alone. The names list the type, how it writes the field, the order of the pieces of
 * `B`, where the conditions stand, and what is loaded.
 */
const NUMBER = { type: 'number' };
const [A, B, C] = ['A', 'B', 'C'].map((name) => ({ $ref: `#/$defs/${name}` }));
const when = (active, piece) => (active ? { ...piece, controls: { active } } : piece);
const next = (schema) => ({ properties: { next: schema } });
const TYPES = { null: 'null', 'a number': 'number', 'a string': 'string', 'an object': 'object' };
const WRITTEN = {
  'in a piece': (type) => ({ type, allOf: [next(B)] }),
  'beside the type': (type) => ({ type, ...next(B) }),
};
const ORDERS = { 'itself first': (own, other) => [own, other], 'the other first': (own, other) => [other, own] };
const CONDITIONS = { 'on both': ['../go === 1', './go === 1'], 'on itself': ['../go === 1', undefined] };
const LOADS = {
  objects: { x: 1, go: 1, next: { x: 1, go: 1, next: { x: 1, go: 1, next: { go: 0 } } } },
  'a value': { x: 1, go: 1, next: 5 },
  nothing: { x: 1, go: 1 },
};
for (const [said, type] of Object.entries(TYPES))
  for (const [place, write] of Object.entries(WRITTEN))
    for (const [order, arrange] of Object.entries(ORDERS))
      for (const [conditions, [onItself, onOther]] of Object.entries(CONDITIONS))
        for (const [given, r] of Object.entries(LOADS))
          console.log(
            JSON.stringify({
              name: `another-kind-on-the-way-back/${said}/${place}/${order}/${conditions}/${given}`,
              schema: {
                type: 'object',
                properties: { u: NUMBER, r: A },
                $defs: {
                  A: { properties: { x: NUMBER, go: NUMBER, next: when('../x === 1', C) } },
                  B: { allOf: arrange(next(when(onItself, B)), when(onOther, A)) },
                  C: write(type),
                },
              },
              initial: { r },
              steps: [{ set: [['r', 'x'], 0] }, { set: [['r', 'x'], 1] }, { set: ['u', 1] }],
            }),
          );
