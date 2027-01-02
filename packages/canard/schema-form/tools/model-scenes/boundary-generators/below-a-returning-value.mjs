/**
 * Print the forms of the origin `below-a-returning-value`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/below-a-returning-value.mjs`. A hidden field keeps a value. In one wave its condition
 * ends and a handler writes below it. The value it kept returns first, so where that is no object, what the handler wrote has
 * no place and may not come back when a later input changes the type of the field. Every combination of the axes is here.
 *
 * kept      what the hidden field keeps: a value no object can read, an object, or nothing
 * beside    what else declares the field: nothing, an object, names, or a list and an object, each under a condition
 * written   the handler writes one name or the whole object
 * place     where the field is: at the root, in an object, or in a row
 * inputs    the type changes alone, or the field also leaves and returns
 */
const N = { type: 'number' };
const O = (properties, more) => ({ type: 'object', properties, ...more });
const at = (name, value) => ({ controls: { active: `/${name} === ${value}` } });
const piece = (p, ...condition) => ({ properties: { p }, ...at(...condition) });
const NAMES = { properties: { x: N } };

const KEPT = { number: 5, text: 's', list: [1], null: null, object: { x: 1 }, nothing: undefined };
const BESIDE = {
  nothing: [],
  object: [piece({ type: 'object' }, 'a', 0)],
  names: [piece(NAMES, 'a', 0)],
  'list and object': [piece({ items: N }, 'a', 1), piece({ type: 'object' }, 'a', 0)],
};
const WRITTEN = {
  name: (path) => ({ [`${path}/x`]: 50 }),
  whole: (path) => ({ [path]: { give: { x: 50 } } }),
};
const PLACES = {
  root: [(pieces) => ({ allOf: pieces }), (p) => p, '/p'],
  object: [(pieces) => ({ properties: { o: { type: 'object', allOf: pieces } } }), (p) => ({ o: p }), '/o/p'],
  row: [
    (pieces) => ({ properties: { r: { type: 'array', items: { type: 'object', allOf: pieces } } } }),
    (p) => ({ r: [p] }),
    '/r/0/p',
  ],
};
const INPUTS = {
  'the type changes': [{ set: ['a', 0] }],
  'the field leaves and returns': [{ set: ['a', 0] }, { set: ['b', 0] }, { set: ['b', 1] }],
};

for (const [kept, value] of Object.entries(KEPT))
  for (const [beside, pieces] of Object.entries(BESIDE))
    for (const [written, write] of Object.entries(WRITTEN))
      for (const [place, [declare, hold, path]] of Object.entries(PLACES))
        for (const [inputs, steps] of Object.entries(INPUTS)) {
          const around = declare([{ properties: { p: { ...NAMES, ...at('b', 1) } } }, ...pieces]);
          const form = {
            name: ['below-a-returning-value', kept, beside, written, place, inputs].join('/'),
            schema: O({ a: N, b: N, open: N, write: N, ...around.properties }, { allOf: around.allOf }),
            initial: { a: 0, b: 0, ...hold(value === undefined ? {} : { p: value }) },
            steps: [{ merge: { open: 1, write: 1 } }, ...steps],
            inject: {
              '#/properties/open': [{ when: 1, write: { '/a': 1, '/b': 1 } }],
              '#/properties/write': [{ when: 1, write: write(path) }],
            },
          };
          console.log(JSON.stringify(form));
        }
