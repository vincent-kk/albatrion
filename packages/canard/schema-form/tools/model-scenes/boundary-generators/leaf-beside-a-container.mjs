/**
 * Print the forms of `leaf-beside-a-container` of the boundary table, one JSON object a line, without the answers of the model:
 * `node leaf-beside-a-container.mjs`. A field has an object or a list and a kind without children, and conditions choose which of them
 * applies. The node changes with them, and the value stays what it was given.
 *
 * place         which of the two has a condition, and which is written first
 * leaf          the type or the literals without children
 * container     what gives the names or the rows
 * loaded        the value at first
 */
const number = { type: 'number' };
const when = (name, piece) => ({ ...piece, controls: { active: `/${name} === 1` } });

const LEAVES = {
  number,
  text: { type: 'string' },
  'number or null': { type: ['number', 'null'] },
  'number or text': { type: ['number', 'string'] },
  numbers: { enum: [5, 6] },
  texts: { enum: ['a', 'b'] },
  constant: { const: 5 },
  'number or null as literals': { enum: [5, null] },
};
const CONTAINERS = {
  names: { properties: { x: number } },
  rows: { items: number },
  'names and rows': { properties: { x: number }, items: number },
};
const PLACES = {
  'leaf under a condition': (leaf, container) => ({ allOf: [when('g', leaf), container] }),
  'container under a condition': (leaf, container) => ({ ...leaf, allOf: [when('h', container)] }),
  'each under its own': (leaf, container) => ({ allOf: [when('g', leaf), when('h', container)] }),
  'each under its own, container first': (leaf, container) => ({ allOf: [when('h', container), when('g', leaf)] }),
  'leaf in a branch': (leaf, container) => ({ allOf: [when('h', container), { oneOf: [leaf] }] }),
};
const LOADED = { number: 5, text: 'a', null: null, object: { x: 2 }, list: [3], nothing: undefined };

for (const [place, combine] of Object.entries(PLACES))
  for (const [leaf, stated] of Object.entries(LEAVES))
    for (const [container, given] of Object.entries(CONTAINERS))
      for (const [loaded, p] of Object.entries(LOADED))
        console.log(
          JSON.stringify({
            name: ['leaf-beside-a-container', place, leaf, container, loaded].join('/'),
            schema: { type: 'object', properties: { g: number, h: number, p: combine(stated, given) } },
            initial: { g: 1, ...(p !== undefined && { p }) },
            steps: [
              { set: ['h', 1] },
              { set: ['g', 0] },
              { merge: { p: { x: 4 } } },
              { set: ['g', 1] },
              { merge: { p: [7] } },
              { set: ['h', 0] },
              { set: ['p', 6] },
              { set: ['h', 1] },
            ],
          }),
        );
