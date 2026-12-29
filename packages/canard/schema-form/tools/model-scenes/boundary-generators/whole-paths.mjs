/**
 * Print the forms of `whole-paths` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/whole-paths.mjs`. Nothing is drawn.
 *
 * A field to which no type applies shows any value whole, and a rule elsewhere reads a path into that value. The path reads
 * what the field shows, whatever the kind of its node is and whether the field declares the name. The names list the field,
 * what it holds, the path, the rule, and where the rule stands. The inputs change the part that the path reads, turn the type
 * of the field on and off, and put another value in its place. The model knows neither `watch` nor a `Date`;
 * `wholePaths.test.ts` holds both.
 */
const N = { type: 'number' };
const typed = (type) => ({ ...type, controls: { active: '../on === 1' } });
const K = { properties: { k: N } };
const FIELDS = {
  'number under a condition': { allOf: [typed(N)] },
  numbers: { enum: [1, 2] },
  object: { properties: { x: N } },
  'object with the name': K,
  'object of objects': { properties: { k: { properties: { m: N } } } },
  'object under a condition': { ...K, allOf: [typed({ type: 'object' })] },
  list: { items: N },
  tuple: { prefixItems: [{ properties: { m: N } }] },
  'list under a condition': { items: N, allOf: [typed({ type: 'array' })] },
};
/** Fields that pieces of the object around them declare, each with another type. No type is stated while `on` is 0. */
const SEVERAL = {
  'number or object': [{ enum: [1, 2] }, { type: 'object', ...K }],
  'object or number': [K, N],
  'number or list': [{ enum: [1, 2] }, { type: 'array', items: N }],
  'object or list': [K, { type: 'array', items: N }],
};
const HELD = {
  object: (value) => ({ k: value }),
  'object of an object': (value) => ({ k: { m: value } }),
  'object of a list': (value) => ({ k: [value] }),
  list: (value) => [value],
  'list of an object': (value) => [{ m: value }],
  'list of a list': (value) => [[value]],
  text: (value) => String(value),
};
const PATHS = ['/k', '/k/m', '/k/0', '/0', '/0/m', '/0/0'];
/** What the rule adds to the object it stands in, by the path it reads. */
const RULES = {
  condition: (path) => ({ allOf: [{ controls: { active: `${path} === 1` }, properties: { r: { ...N, default: 7 } } }] }),
  formula: (path) => ({ properties: { d: { ...N, controls: { derived: path } } } }),
};
const merge = (own, { properties, allOf = [] }) => {
  const pieces = [...(own.allOf ?? []), ...allOf];
  return { type: 'object', properties: { ...own.properties, ...properties }, ...(pieces.length && { allOf: pieces }) };
};
const declareBySeveral = (types) => ({
  properties: { on: N },
  allOf: types.map((p, on) => ({ controls: { active: `./on === ${on}` }, properties: { p } })),
});
/** A list that a piece declares and that another type follows shows its closed rows, whatever is read: no turn asks it here. */
const KEEPS_ITS_TYPE = new Set(['number or list', 'object or list']);
const FORMS = {
  ...Object.fromEntries(Object.entries(FIELDS).map(([name, p]) => [name, { properties: { on: N, p } }])),
  ...Object.fromEntries(Object.entries(SEVERAL).map(([name, types]) => [name, declareBySeveral(types)])),
};
/** Where the rule stands: the form around the field, and what every input adds. */
const PLACES = {
  beside: (own, rule) => [merge(own, rule('/p')), {}],
  'in a row': (own, rule) => [
    merge(own, { properties: { rows: { type: 'array', items: merge({ properties: { s: N } }, rule('/p')) } } }),
    { rows: [{ s: 0 }] },
  ],
};

for (const [field, own] of Object.entries(FORMS))
  for (const [held, hold] of Object.entries(HELD))
    for (const path of PATHS)
      for (const [name, rule] of Object.entries(RULES))
        for (const [place, build] of Object.entries(PLACES)) {
          const [schema, more] = build(own, (address) => rule(address + path));
          const isTurned = !KEEPS_ITS_TYPE.has(field);
          const give = (on, value) => ({ on, p: value, ...more });
          console.log(
            JSON.stringify({
              name: ['whole-paths', field, held, path.slice(1).replace('/', ' '), name, place].join('/'),
              schema,
              initial: give(0, hold(1)),
              steps: [
                { overwrite: give(0, hold(2)) },
                { overwrite: give(0, hold(1)) },
                ...(isTurned ? [{ set: ['on', 1] }, { set: ['on', 0] }] : []),
                { overwrite: give(0, 5) },
                { overwrite: give(isTurned ? 1 : 0, hold(1)) },
                { set: ['on', 0] },
              ],
            }),
          );
        }
