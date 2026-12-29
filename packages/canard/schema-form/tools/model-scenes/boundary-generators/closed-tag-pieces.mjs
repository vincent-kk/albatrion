/**
 * Print the forms of `closed-tag-pieces` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/closed-tag-pieces.mjs`. Nothing is drawn.
 *
 * A branch takes the tags 1 and 2, and a piece of it takes 2 alone. The piece has a condition, so it does not narrow the tag:
 * with the tag 1 the branch applies and its field `x` appears. The condition stands on the piece, on a definition the piece
 * refers to, or anywhere on a chain of references between them. The names list the keyword of the branches, what the piece
 * belongs to, how it is reached, where the condition stands on that way, and the condition.
 */
const NUMBER = { type: 'number' };
const refer = (name) => ({ $ref: `#/$defs/${name}` });

/** How the piece is reached: its spellings from the branch inwards. Every one but the last refers to the next. */
const WAYS = { inline: 1, reference: 2, chain: 3, 'long chain': 4 };
const CONDITIONS = { never: false, sometimes: '/g === 1', 'by the tag': './kind === 2' };
/** What the piece belongs to: the branch, or its tag. A piece of the tag reads the tag from one level further out. */
const OWNERS = {
  branch: {
    narrow: { type: 'object', properties: { kind: { ...NUMBER, const: 2 }, y: { ...NUMBER, default: 4 } } },
    write: (piece) => ({ properties: { kind: { ...NUMBER, enum: [1, 2] } }, allOf: [piece] }),
  },
  tag: {
    narrow: { ...NUMBER, const: 2 },
    write: (piece) => ({ properties: { kind: { ...NUMBER, enum: [1, 2], allOf: [piece] } } }),
  },
};

for (const keyword of ['oneOf', 'anyOf'])
  for (const [owner, { narrow, write }] of Object.entries(OWNERS))
    for (const [way, length] of Object.entries(WAYS))
      for (let at = 0; at < length; at++)
        for (const [condition, active] of Object.entries(CONDITIONS)) {
          const spellings = Array.from({ length }, (_, index) => ({
            ...(index === length - 1 ? narrow : refer(`D${index + 1}`)),
            ...(index === at && {
              controls: { active: owner === 'tag' && active ? active.replace('./', '../') : active },
            }),
          }));
          const [piece, ...definitions] = spellings;
          const branch = write(piece);
          const schema = {
            type: 'object',
            $defs: Object.fromEntries(definitions.map((schema, index) => [`D${index + 1}`, schema])),
            properties: {
              g: NUMBER,
              p: {
                type: 'object',
                controls: { discriminator: 'kind' },
                [keyword]: [
                  { type: 'object', ...branch, properties: { ...branch.properties, x: { ...NUMBER, default: 9 } } },
                  { type: 'object', properties: { kind: { ...NUMBER, const: 3 }, z: { ...NUMBER, default: 6 } } },
                ],
              },
            },
          };
          const inputs = [
            { g: 0, p: { kind: 1 } },
            { g: 1, p: { kind: 2 } },
            { g: 1, p: { kind: 3 } },
            { g: 1, p: { kind: 1 } },
          ];
          console.log(
            JSON.stringify({
              name: `closed-tag-pieces/${keyword}/${owner}/${way}/${at}/${condition}`,
              schema,
              initial: inputs[0],
              steps: inputs.slice(1).map((overwrite) => ({ overwrite })),
            }),
          );
        }
