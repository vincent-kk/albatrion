// A tag chooses among branches of several types. Only a branch that takes an object has one: chosen by its tag, another would end the
// object that holds the tag. Prints one form on each line.
const N = { type: 'number' };
const TYPES = {
  object: { type: 'object' },
  nothing: {},
  null: { type: 'null' },
  number: { type: 'number' },
  text: { type: 'string' },
  list: { type: 'array' },
  'object or null': { type: ['object', 'null'] },
};
const takesObject = ({ type }) => type === undefined || [type].flat().includes('object');
// What a branch states beside its tag.
const EXTRA = {
  'the tag alone': [() => ({}), 3],
  'a field': [(n) => ({ ['p' + n]: N }), 3],
  'an object': [(n) => ({ ['p' + n]: { type: 'object', properties: { x: N } } }), { x: 3 }],
};
for (const [first, a] of Object.entries(TYPES))
  for (const [second, b] of Object.entries(TYPES)) {
    // The model wants one kind of values for a tag.
    if (!takesObject(a) && !takesObject(b)) continue;
    for (const keyword of ['oneOf', 'anyOf'])
      for (const [extra, [state, held]] of Object.entries(EXTRA))
        for (const [place, host] of [['root', 'object'], ['inside', 'object'], ['inside', ['object', 'null']]]) {
          const own = {
            type: host,
            properties: { kind: N, v: N },
            controls: { discriminator: 'kind' },
            [keyword]: [
              { ...a, properties: { kind: { const: 1 }, ...state(1) } },
              { ...b, properties: { kind: { const: 2 }, ...state(2) } },
            ],
          };
          const wrap = (value) => (place === 'inside' ? { o: value } : value);
          for (const kind of [1, 2, undefined])
            console.log(
              JSON.stringify({
                name: ['tagged-types', first, second, keyword, extra, place, [host].flat().join(' or '), 'from ' + (kind ?? 'none')].join('/'),
                schema: place === 'inside' ? { type: 'object', properties: { o: own } } : own,
                initial: wrap({ ...(kind && { kind }), v: 1, p1: held, p2: held }),
                steps: [{ merge: wrap({ kind: 2 }) }, { merge: wrap({ kind: 1 }) }, { merge: wrap({ kind: 3, v: 2 }) }, { merge: wrap({ kind: 2, v: 3 }) }],
              }),
            );
        }
  }
