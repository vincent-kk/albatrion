/**
 * Print the forms of `stated-beside-implied` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/stated-beside-implied.mjs`. Nothing is drawn.
 *
 * Two declarations give the field `k`. One implies a container by its children, and the other one states the other container as its
 * `type`. A condition stands around both, so no `type` always applies and nothing takes the implied kind away when the form is
 * built. While both apply the value is of the stated kind, and so are the children. The names list what stands around them, which
 * container is stated, which declaration comes first, and what is loaded.
 */
const NUMBER = { type: 'number' };
const when = (active, piece) => ({ ...piece, controls: { active } });
const give = (k) => ({ properties: { k } });
const CONTAINERS = {
  object: { properties: { e: NUMBER } },
  array: { items: NUMBER },
};
const AROUND = {
  'a field': (pieces) => ({ properties: { p: when('../u === 1', { type: 'object', allOf: pieces }) } }),
  'a definition': (pieces) => ({
    properties: { p: when('../u === 1', { $ref: '#/$defs/P' }) },
    $defs: { P: { allOf: pieces } },
  }),
  'a piece': (pieces) => ({ allOf: [when('./u === 1', { allOf: pieces })] }),
  'a piece each': (pieces) => ({ allOf: pieces.map((piece) => when('./u === 1', piece)) }),
};
const LOADS = { nothing: undefined, null: null, 'an object': { e: 1 }, 'a list': [1] };
/** What is written while both apply: the place below `k` and the value. */
const WRITTEN = { object: [['e'], 2], array: [[], [2, 3]] };
for (const [around, put] of Object.entries(AROUND))
  for (const stated of Object.keys(CONTAINERS))
    for (const first of ['implied', 'stated'])
      for (const [given, k] of Object.entries(LOADS)) {
        const implied = stated === 'object' ? 'array' : 'object';
        const pieces = [give(CONTAINERS[implied]), give({ type: stated, ...CONTAINERS[stated] })];
        const { properties, ...rest } = put(first === 'implied' ? pieces : pieces.reverse());
        const isInField = properties !== undefined;
        const value = k === undefined ? {} : { k };
        const [below, written] = WRITTEN[stated];
        console.log(
          JSON.stringify({
            name: `stated-beside-implied/${around}/${stated} stated/${first} first/${given}`,
            schema: { type: 'object', properties: { u: NUMBER, ...properties }, ...rest },
            initial: { u: 1, ...(isInField ? { p: value } : value) },
            steps: [
              { set: ['u', 0] },
              { set: ['u', 1] },
              { set: [[...(isInField ? ['p'] : []), 'k', ...below], written] },
              { set: ['u', 0] },
              { set: ['u', 1] },
            ],
          }),
        );
      }
