/**
 * Print the forms of `tag-copies` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/tag-copies.mjs`. Nothing is drawn.
 *
 * A tag shows whichever branch is chosen, so the form has a copy of it that only admits its values. What the tag and its pieces
 * state belongs to their branch, with a condition and without one: the copy gives nothing of it, and a condition of the tag
 * does not hide the copy. The names list what the piece states, how it comes to the tag, its condition, whether the host states
 * the tag as well, and what the form starts with: the other branch, no branch, or the branch of the piece. The inputs turn the
 * condition and the branch in every order. The model judges no `if`; `tagCopies.test.ts` holds a piece that an `if` chooses.
 */
const N = { type: 'number' };
const PIECES = {
  default: { default: 2 },
  type: { type: 'string' },
  formula: { controls: { derived: '/out + 1' } },
  handler: {},
  title: { title: 'T' },
  const: { const: 2 },
};
const CONDITIONS = { 'under a condition': { active: '/g === 1' }, always: {} };
const refer = (name, more) => ({ $ref: `#/$defs/${name}`, ...more });
const tagged = (more) => ({ ...N, enum: [1, 2], ...more });
const branch = (kind) => ({ properties: { kind, x: N } });
const state = (piece, active) => {
  const controls = { ...active, ...piece.controls };
  return { ...piece, ...(Object.keys(controls).length && { controls }) };
};

/** How the piece comes to the tag: the branch, the definitions, and the address the piece is written at. */
const TAG = '/oneOf/0/properties/kind';
const PLACES = {
  'in place': (piece, active) => [branch(tagged({ allOf: [state(piece, active)] })), {}, `${TAG}/allOf/0`],
  'a piece in a piece': (piece, active) => [
    branch(tagged({ allOf: [{ allOf: [state(piece, active)] }] })),
    {},
    `${TAG}/allOf/0/allOf/0`,
  ],
  'by reference': (piece, active) => [
    branch(tagged({ allOf: [refer('D')] })),
    { D: state(piece, active) },
    '/$defs/D',
  ],
  'by a reference with the condition': (piece, active) => [
    branch(tagged({ allOf: [refer('D', state({}, active))] })),
    { D: piece },
    '/$defs/D',
  ],
  'of a definition of the tag': (piece, active) => [
    branch(refer('K')),
    { K: tagged({ allOf: [state(piece, active)] }) },
    '/$defs/K/allOf/0',
  ],
  'on the tag': (piece, active) => [branch(state({ ...tagged(), ...piece }, active)), {}, TAG],
  'on a definition of the tag': (piece, active) => [
    branch(refer('K')),
    { K: state({ ...tagged(), ...piece }, active) },
    '/$defs/K',
  ],
  'through allOf': (piece, active) => [
    { properties: { x: N }, allOf: [{ properties: { kind: tagged({ allOf: [state(piece, active)] }) } }] },
    {},
    '/oneOf/0/allOf/0/properties/kind/allOf/0',
  ],
};
/** Places where the condition is one of the tag and not of a piece. */
const ON_THE_TAG = new Set(['on the tag', 'on a definition of the tag']);
const HOSTS = { 'by the host too': { kind: N }, 'by the branches': {} };
const STARTS = {
  'other branch': [{ g: 1, kind: 3, out: 1 }, [['kind', 1], ['g', 0], ['kind', 3], ['g', 1]]],
  'no branch': [{ g: 1, out: 1 }, [['g', 0], ['kind', 3], ['g', 1], ['kind', 2]]],
  'closed piece': [{ g: 0, kind: 3, out: 1 }, [['g', 1], ['out', 2], ['kind', 2], ['kind', 3]]],
  'its branch': [{ g: 0, kind: 2, out: 1 }, [['g', 1], ['kind', 3], ['g', 0], ['g', 1], ['kind', 1]]],
};

for (const [stated, piece] of Object.entries(PIECES))
  for (const [place, build] of Object.entries(PLACES))
    for (const [condition, active] of Object.entries(CONDITIONS))
      for (const [host, own] of Object.entries(HOSTS))
        for (const [start, [initial, steps]] of Object.entries(STARTS)) {
          // A tag that is always a number and a text contradicts itself, and the engine refuses the schema.
          if (stated === 'type' && (condition === 'always' || ON_THE_TAG.has(place))) continue;
          // A branch that takes away its own tag closes itself, so a load that chooses it settles nowhere.
          if (ON_THE_TAG.has(place) && condition !== 'always' && start === 'its branch') continue;
          const [first, definitions, address] = build(piece, active);
          console.log(
            JSON.stringify({
              name: ['tag-copies', stated, place, condition, host, start].join('/'),
              schema: {
                type: 'object',
                properties: { g: N, out: N, ...own },
                controls: { discriminator: 'kind' },
                oneOf: [first, { properties: { kind: { ...N, const: 3 }, z: N } }],
                $defs: definitions,
              },
              inject: stated === 'handler' ? { [`#${address}`]: [{ write: { '/out': { add: 10 } } }] } : {},
              initial,
              steps: steps.map((set) => ({ set })),
            }),
          );
        }
