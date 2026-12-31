/**
 * Print the forms of `mixed-branches` of the boundary table, one JSON object a line, without the answers of the model:
 * `node mixed-branches.mjs`. The branches of an open alternative state a container and a type without children, and the value turns
 * between them.
 *
 * keyword    `oneOf` or `anyOf`
 * branches   what the branches state, in their order
 * inside     what holds the field: the form, a row or an object
 * beside     what else the field has: nothing, a default, a condition around it, or a formula that reads a name of the object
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
};
const HOLDERS = {
  form: { at: '/p', empty: {}, declare: (fields) => fields, hold: (p) => ({ p }) },
  row: {
    at: '/r/0/p',
    empty: { r: [{}] },
    declare: (properties) => ({ r: { type: 'array', items: { type: 'object', properties } } }),
    hold: (p) => ({ r: [{ p }] }),
  },
  object: {
    at: '/o/p',
    empty: { o: {} },
    declare: (properties) => ({ o: { type: 'object', properties } }),
    hold: (p) => ({ o: { p } }),
  },
};
const LOADED = { nothing: undefined, number: 1, object: { x: 2 }, list: [3] };
const TURNS = [1, { x: 2 }, [3], 'a', null, { x: 5 }, true, [{ y: 1 }], 7];

for (const keyword of ['oneOf', 'anyOf'])
  for (const [branches, pieces] of Object.entries(BRANCHES))
    for (const [inside, { at, empty, declare, hold }] of Object.entries(HOLDERS))
      for (const beside of ['none', 'default 1', 'condition', 'formula'])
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
            }),
          );
        }
