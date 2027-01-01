/**
 * Print the forms of `list-shown-whole` of the boundary table, one JSON object a line, without the answers of the model:
 * `node list-shown-whole.mjs`. A field shows a list whole while no declaration in effect gives it rows, and an array method edits the list.
 *
 * field      what the field declares
 * method     what the caller runs
 * rows       whether the rows had shown before a condition took them away, or never
 * loaded     the list at first
 */
const number = { type: 'number' };
const names = { properties: { x: number } };
const when = (piece) => ({ ...piece, controls: { active: '/g === 1' } });

const FIELDS = {
  names,
  literals: { enum: [5, 6] },
  'rows under a condition': { allOf: [when({ items: number }), names] },
  'object rows under a condition': {
    allOf: [when({ items: { type: 'object', properties: { y: { ...number, default: 3 } } } }), names],
  },
  'places under a condition': { allOf: [when({ prefixItems: [number, { type: 'string' }] }), names] },
  'rows or literals': { enum: [5], allOf: [when({ items: number })] },
};
const METHODS = {
  insert: { insert: ['p', 0, 21] },
  'insert last': { insert: ['p', 2, 21] },
  'insert beyond': { insert: ['p', 5, 21] },
  push: { push: ['p', 21] },
  remove: { remove: ['p', 0] },
  'remove beyond': { remove: ['p', 4] },
  clear: { clear: ['p'] },
};
const LOADED = { list: [7, 8], 'object rows': [{ y: 1 }, { y: 2 }] };

for (const [field, p] of Object.entries(FIELDS))
  for (const [method, step] of Object.entries(METHODS))
    for (const [rows, g] of Object.entries({ never: 0, left: 1 }))
      for (const [loaded, list] of Object.entries(LOADED))
        console.log(
          JSON.stringify({
            name: ['list-shown-whole', field, method, rows, loaded].join('/'),
            schema: { type: 'object', properties: { g: number, p } },
            initial: { g, p: list },
            steps: [...(g ? [{ set: ['g', 0] }] : []), step, { set: ['g', 1] }],
          }),
        );
