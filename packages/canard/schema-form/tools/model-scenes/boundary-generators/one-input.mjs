/**
 * Print the forms of the origin `one-input`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/one-input.mjs`. A field that one input edits whole (`options.terminal`) has declared
 * names or rows all the same, and the forms ask what becomes of them: their defaults, their types, the formulas and handlers that read or
 * write below the field, and the value as the field leaves and returns. The table keeps the full product.
 *
 * place    where the field is; `gated` shows only while `a` is 1
 * type     what the field takes, with the names or rows its declaration has
 * option   where the option stands: on the declaration, in a piece beside it, or behind a reference
 * opened   what the form opens with at the field
 * written  what an input or a handler gives the field or a place below it
 */
const N = { type: 'number' };
const X = { properties: { x: { ...N, default: 8 }, y: N } };
const TYPES = {
  object: { type: 'object', ...X },
  'object or null': { type: ['object', 'null'], ...X },
  'object or text': { type: ['object', 'string'], ...X },
  names: X,
  list: { type: 'array', items: N },
  'list of objects': { type: 'array', items: { type: 'object', ...X } },
  'object without names': { type: 'object' },
  'object with a default': { type: 'object', ...X, default: {} },
};
const ONE = { options: { terminal: true } };
const OPTIONS = {
  own: (type) => [{ ...type, ...ONE }, {}],
  piece: (type) => [{ ...type, allOf: [ONE] }, {}],
  reference: (type) => [{ $ref: '#/$defs/whole' }, { $defs: { whole: { ...type, ...ONE } } }],
};
const OPENED = { nothing: undefined, '{x: 1}': { x: 1 }, "{x: '1', z: 2}": { x: '1', z: 2 }, '[1]': [1], '5': 5, null: null };
const WRITTEN = {
  'an input gives {y: 3}': [[{ set: ['p', { y: 3 }] }]],
  'an input gives [2]': [[{ set: ['p', [2]] }]],
  'an input gives 7': [[{ set: ['p', 7] }]],
  'a handler gives {y: 3}': [[], { '': { give: { y: 3 } } }],
  'a handler gives [2]': [[], { '': { give: [2] } }],
  'a handler writes /x': [[], { '/x': 9 }],
  'a handler writes /0': [[], { '/0': 9 }],
  'a handler clears': [[], { '': { clear: 1 } }],
};
const PLACES = {
  property: ['/p', (p) => ({ p }), (value) => value],
  gated: ['/p', (p) => ({ p: { allOf: [p], controls: { active: '/a === 1' } } }), (value) => value],
  object: ['/o/p', (p) => ({ o: { type: 'object', properties: { p } } }), (value) => ({ o: value })],
  row: ['/r/0/p', (p) => ({ r: { type: 'array', items: { type: 'object', properties: { p } } } }), (value) => ({ r: [value] })],
  item: ['/r/0', (p) => ({ r: { type: 'array', items: p } }), (value) => ({ r: 'p' in value ? [value.p] : [] })],
};

for (const [place, [path, lay, hold]] of Object.entries(PLACES))
  for (const [type, declared] of Object.entries(TYPES))
    for (const [option, write] of Object.entries(OPTIONS))
      for (const [opened, value] of Object.entries(OPENED))
        for (const [written, [inputs, handler]] of Object.entries(WRITTEN)) {
          const [p, definitions] = write(declared);
          const rows = place === 'item' || place === 'row' ? [{ push: ['r'] }, { remove: ['r', 0] }] : [];
          console.log(
            JSON.stringify({
              name: ['one-input', place, type, option, opened, written].join('/'),
              schema: {
                type: 'object',
                properties: {
                  a: N,
                  u: N,
                  ...lay(p),
                  below: { ...N, controls: { derived: path + '/x' } },
                  first: { ...N, controls: { derived: path + '/0' } },
                },
                ...definitions,
              },
              initial: { a: 1, u: 0, ...hold(value === undefined ? {} : { p: value }) },
              steps: [
                ...inputs.map(({ set: [, given] }) => ({ merge: hold({ p: given }) })),
                ...(handler ? [{ set: ['u', 1] }] : []),
                ...rows,
                { set: ['a', 0] },
                { set: ['a', 1] },
              ],
              inject: handler ? { '#/properties/u': [{ when: 1, write: Object.fromEntries(Object.entries(handler).map(([below, given]) => [path + below, given])) }] } : {},
            }),
          );
        }
