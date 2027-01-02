/**
 * Print the forms of `below-a-type` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/below-a-type.mjs`. `boundary-answers/` holds a part of them. A piece of the field `p` states a
 * type that takes no container, or the one that does not fit, and writes rows or names beside it. The type hides them, and what the load
 * brought for them leaves with the piece.
 *
 * type      a number, a string, a truth value, null, a number that can be null, or the container that does not fit what is written
 * written   names, names with a default, rows, a fixed place, or a list of objects
 * around    where the conditions stand: on the piece, also on the field, on a piece of the form around it, or on the piece in an alternative
 * beside    nothing, another declaration without a type, one with other names, one with rows, or one that states a type for itself
 * held      an object, a list, an empty one of both, a value that the type takes, null or nothing
 */
const N = { type: 'number' };
const TYPES = {
  number: [N, 5],
  string: [{ type: 'string' }, 'a'],
  boolean: [{ type: 'boolean' }, true],
  null: [{ type: 'null' }, null],
  'number or null': [{ type: ['number', 'null'] }, 5],
  object: [{ type: 'object' }, { q: 1 }],
  array: [{ type: 'array' }, [1]],
};
const WRITTEN = {
  names: { properties: { x: N } },
  'names, default': { properties: { x: { ...N, default: 6 } } },
  rows: { items: N },
  place: { prefixItems: [N] },
  'list of objects': { items: { type: 'object', properties: { x: N } } },
};
const BESIDE = {
  nothing: undefined,
  open: {},
  'other names': { properties: { z: N } },
  'other rows': { items: N },
  'a string while /b': { type: 'string', controls: { active: '/b === 1' } },
};
const when = (active, schema) => ({ ...schema, controls: { active } });
const field = (p) => ({ properties: { p } });
const AROUND = {
  piece: (pieces) => [field({ allOf: pieces })],
  field: (pieces) => [field(when('/b === 1', { allOf: pieces }))],
  form: (pieces) => [when('/b === 1', field({ allOf: pieces }))],
  alternative: (pieces) => [field({ oneOf: [{ allOf: pieces }] })],
};
const HELD = {
  object: { x: 2, y: 3 },
  list: [7, 8],
  'empty object': {},
  'empty list': [],
  own: undefined,
  null: null,
  nothing: undefined,
};

for (const [type, [stated, own]] of Object.entries(TYPES))
  for (const [written, below] of Object.entries(WRITTEN)) {
    if (type === ('properties' in below ? 'object' : 'array')) continue;
    for (const [around, place] of Object.entries(AROUND))
      for (const [beside, other] of Object.entries(BESIDE))
        for (const [held, loaded] of Object.entries(HELD))
          for (const first of [1, 0]) {
            const value = held === 'own' ? own : loaded;
            const pieces = [when('/c === 1', { ...stated, ...below }), ...(other ? [other] : [])];
            console.log(
              JSON.stringify({
                name: `below-a-type/${type}/${written}/${around}/${beside}/${held}/${first ? 'applies' : 'waits'}`,
                schema: {
                  type: 'object',
                  properties: { b: N, c: N },
                  allOf: place(pieces),
                },
                initial: { b: 1, c: first, ...(value !== undefined && { p: value }) },
                steps: [
                  { set: ['c', 1 - first] },
                  { set: ['b', 0] },
                  { set: ['b', 1] },
                  { set: ['c', first] },
                ],
              }),
            );
          }
  }
