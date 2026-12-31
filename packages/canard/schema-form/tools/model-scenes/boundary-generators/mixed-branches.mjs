/**
 * Print the forms of `mixed-branches` of the boundary table, one JSON object a line, without the answers of the model:
 * `node mixed-branches.mjs`. The branches of an open alternative state a container and a type without children, and the value turns
 * between them.
 *
 * keyword    `oneOf` or `anyOf`
 * branches   what the branches state, in their order
 * inside     what holds the field: the form, a row, an object, or the object of one more open alternative (`branch`), which holds the
 *            declarations of the field once for each node of its own
 * beside     what else the field has: nothing, a default, a condition around it, a handler, or a formula that reads a name of the object
 * loaded     the value at first
 *
 * The model answers no form whose default is an object, so none is here.
 */
const number = { type: 'number' };
const text = { type: 'string' };
const object = { type: 'object', properties: { x: number } };
const objectWithDefault = { type: 'object', properties: { x: { ...number, default: 4 } } };
const list = { type: 'array', items: number };
const listOfObjects = { type: 'array', items: { type: 'object', properties: { y: number } } };
const BRANCHES = {
  'number, object': [number, object],
  'object, number': [object, number],
  'text, object default': [text, objectWithDefault],
  'number, list': [number, list],
  'list of objects, text': [listOfObjects, text],
  'number, object, list': [number, object, list],
  'boolean, object': [{ type: 'boolean' }, object],
  'number or null, object': [{ type: ['number', 'null'] }, object],
  'number, bare object, bare list': [number, { type: 'object' }, { type: 'array' }],
  'object or number, list': [{ ...object, type: ['object', 'number'] }, list],
};
const HOLDERS = {
  form: { at: '/p', empty: {}, declare: (fields) => fields, hold: (p) => ({ p }) },
  row: {
    at: '/r/0/p',
    empty: { r: [{}] },
    declare: (properties) => ({ r: { type: 'array', items: { type: 'object', properties } } }),
    hold: (p) => ({ r: [{ p }] }),
  },
  branch: {
    at: '/o/p',
    empty: { o: { keep: 1 } },
    declare: (properties) => ({
      o: { oneOf: [text, { type: 'object', properties: { ...properties, keep: number } }] },
    }),
    hold: (p) => ({ o: { p } }),
  },
  object: {
    at: '/o/p',
    empty: { o: {} },
    declare: (properties) => ({ o: { type: 'object', properties } }),
    hold: (p) => ({ o: { p } }),
  },
};
const PATHS = {
  form: '#/properties/p',
  row: '#/properties/r/items/properties/p',
  object: '#/properties/o/properties/p',
  branch: '#/properties/o/oneOf/1/properties/p',
};
const LOADED = { nothing: undefined, number: 1, object: { x: 2 }, list: [3] };
const TURNS = [1, { x: 2 }, [3], 'a', null, { x: 5 }, true, [{ y: 1 }], 7];

for (const keyword of ['oneOf', 'anyOf'])
  for (const [branches, pieces] of Object.entries(BRANCHES))
    for (const [inside, { at, empty, declare, hold }] of Object.entries(HOLDERS))
      for (const beside of ['none', 'default 1', 'condition', 'formula', 'handler'])
        for (const [loaded, value] of Object.entries(LOADED)) {
          const stated = { [keyword]: pieces, ...(beside === 'default 1' && { default: 1 }) };
          const p = beside === 'condition' ? { allOf: [{ ...stated, controls: { active: '/g === 1' } }] } : stated;
          const see = { ...number, controls: { derived: `${at}/x + 1` } };
          console.log(
            JSON.stringify({
              name: ['mixed-branches', keyword, branches, inside, beside, loaded].join('/'),
              schema: { type: 'object', properties: { g: number, ...declare({ p }), ...(beside === 'formula' && { see }) } },
              initial: { g: 1, ...(value === undefined ? empty : hold(value)) },
              steps: [
                ...TURNS.map((next) => ({ merge: hold(next) })),
                ...(beside === 'condition' ? [{ set: ['g', 0] }, { set: ['g', 1] }] : []),
              ],
              ...(beside === 'handler' && { inject: { [PATHS[inside]]: [{ write: { '/copy': { seen: 1 } } }] } }),
            }),
          );
        }

// One definition is the field and, in the object of its own branch, comes back below it.
for (const keyword of ['oneOf', 'anyOf'])
  for (const [branches, leaf] of Object.entries({ text, number }))
    for (const isFirst of [true, false])
      for (const [loaded, value] of Object.entries({ leaf: 5, once: { next: 6 }, twice: { next: { next: 7 } } })) {
        const NODE = { $ref: '#/$defs/D' };
        const levels = { type: 'object', properties: { next: NODE } };
        console.log(
          JSON.stringify({
            name: ['mixed-branches', 'recursion', keyword, branches, isFirst ? 'first' : 'last', loaded].join('/'),
            schema: {
              type: 'object',
              properties: { p: NODE },
              $defs: { D: { [keyword]: isFirst ? [leaf, levels] : [levels, leaf] } },
            },
            initial: { p: value },
            steps: [{ merge: { p: { next: 8 } } }, { merge: { p: 9 } }, { merge: { p: { next: { next: 1 } } } }],
            inject: { '#/$defs/D': [{ write: { '/copy': { seen: 1 } } }] },
          }),
        );
      }
