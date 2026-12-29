/**
 * Print the forms of `around-a-tag` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/around-a-tag.mjs`. A declaration of the object and a branch of a tag bring
 * one definition, and another definition stands between them, so the chosen branch decides which of the two comes last. The
 * table leaves out the forms the model does not answer.
 */
const N = { type: 'number' };
const D = { $ref: '#/$defs/D' };
const E = { $ref: '#/$defs/E' };
const when = (active, schema) => ({ ...schema, controls: { active } });
/** What each definition says about `x`. */
const SETTINGS = {
  default: [{ ...N, default: 2 }, N],
  'two defaults': [
    { ...N, default: 2 },
    { ...N, default: 3 },
  ],
  formula: [{ ...N, controls: { derived: '../y' } }, N],
  handler: [N, N],
};
const add = (value) => [{ write: { '/out': { add: value } } }];
const HANDLERS = {
  '#/$defs/D/properties/y': add(10),
  '#/$defs/E/properties/y': add(20),
};
const PLACES = {
  row: {
    use: (definition) => ({ type: 'array', items: definition }),
    value: [{ y: 1 }],
  },
  recursion: {
    use: (definition) => definition,
    value: { y: 1, n: { y: 5, n: null } },
  },
};
for (const [place, { use, value }] of Object.entries(PLACES))
  for (const [setting, [ofD, ofE]] of Object.entries(SETTINGS))
    for (const plain of ['first', 'none', 'gated'])
      for (const middle of ['E', 'none', 'E gated'])
        for (const branches of ['one', 'both']) {
          const piece = (definition) => ({
            properties: { p: use(definition) },
          });
          const allOf = [
            ...(plain === 'first' ? [piece(D)] : []),
            ...(plain === 'gated' ? [when('./a === 1', piece(D))] : []),
            ...(middle === 'E' ? [piece(E)] : []),
            ...(middle === 'E gated' ? [when('./b === 1', piece(E))] : []),
          ];
          const branch = (kind, more) => ({
            properties: { kind: { ...N, const: kind }, ...more.properties },
          });
          const type = ['object', 'null'];
          console.log(
            JSON.stringify({
              name: [
                'around-a-tag',
                place,
                setting,
                plain,
                middle,
                branches,
              ].join('/'),
              schema: {
                type: 'object',
                properties: { a: N, b: N, out: N, kind: N },
                controls: { discriminator: 'kind' },
                ...(allOf.length && { allOf }),
                oneOf: [
                  branch(0, piece(D)),
                  branch(1, branches === 'both' ? piece(D) : {}),
                ],
                $defs: {
                  D: {
                    type,
                    properties: {
                      x: ofD,
                      y: N,
                      ...(place === 'recursion' && { n: D }),
                    },
                  },
                  E: { type, properties: { x: ofE, y: N } },
                },
              },
              ...(setting === 'handler' && { inject: HANDLERS }),
              initial: { a: 1, b: 1, kind: 0, p: value },
              steps: [
                { merge: { kind: 1 } },
                { merge: { kind: 0, a: 0 } },
                { merge: { kind: 2, a: 1, b: 0 } },
                { overwrite: { a: 1, b: 1, kind: 1, p: value } },
                { merge: { a: 0, b: 0 } },
              ],
            }),
          );
        }
