/**
 * Print the forms of the origin `hidden-types`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/hidden-types.mjs`. A value comes to a container that is hidden while a piece
 * gives a place inside it another type, and the container shows again. Every combination of the axes is here.
 *
 * inside  the container and the place in it: rows with a field, rows that are lists, an object or a list in an object, and an
 *         object in a row
 * other   the type the piece gives the place: a number, an object, or a list without rows of its own
 * hidden  by its own condition, by that of the object above, by its own beside a piece that comes first, or by its own while
 *         the piece always applies
 * way     how the value comes: see the end
 */
const N = { type: 'number' };
const T = { type: 'string' };
const L = (items) => ({ type: 'array', items });
const O = (properties, more = {}) => ({ type: 'object', properties, ...more });
const act = (active) => ({ controls: { active } });
const INSIDE = {
  rows: [L(O({ p: T })), L, (x) => [{ p: x }]],
  'rows of lists': [L(L(T)), L, (x) => [[x]]],
  object: [O({ p: O({ q: T }) }), (p) => O({ p }), (x) => ({ p: { q: x } })],
  'list in an object': [O({ p: L(T) }), (p) => O({ p }), (x) => ({ p: [x] })],
  'object in a row': [L(O({ p: O({ q: T }) })), (p) => L(O({ p })), (x) => [{ p: { q: x } }]],
};
const OTHER = { number: N, object: O({ z: T }), list: { type: 'array' } };
const HIDDEN = {
  own: (c, piece) => O({ on: N, s: N, c: { ...c, ...act('/on !== 1') } }, { allOf: [{ ...act('/on === 1'), properties: { c: piece } }] }),
  above: (c, piece) => O({ on: N, s: N, b: O({ c }, act('/on !== 1')) }, { allOf: [{ ...act('/on === 1'), properties: { b: O({ c: piece }) } }] }),
  'own, after the piece': (c, piece) =>
    O({ on: N, s: N }, { allOf: [{ ...act('/on === 1'), properties: { c: piece } }, { properties: { c: { ...c, ...act('/on !== 1') } } }] }),
  'own, the piece always': (c, piece) => O({ on: N, s: N, c: { ...c, ...act('/on !== 1') } }, { allOf: [{ properties: { c: piece } }] }),
};
for (const [inside, [c, wrap, value]] of Object.entries(INSIDE))
  for (const [other, type] of Object.entries(OTHER))
    for (const [hidden, build] of Object.entries(HIDDEN)) {
      const schema = build(c, wrap(type));
      const hold = (x) => (hidden === 'above' ? { b: { c: value(x) } } : { c: value(x) });
      const at = hidden === 'above' ? '/b/c' : '/c';
      const back = [{ set: ['on', 0] }, { set: ['on', 1] }, { set: ['on', 0] }];
      const ways = {
        load: { initial: { on: 1, ...hold('x') }, steps: back },
        'into an empty form': { initial: { on: 0 }, steps: [{ merge: { on: 1, ...hold('x') } }, ...back] },
        'over a value': { initial: { on: 0, ...hold('y') }, steps: [{ merge: { on: 1, ...hold('x') } }, ...back] },
        'only hidden': { initial: { on: 0, ...hold('x') }, steps: [{ set: ['on', 1] }, ...back] },
        'by a handler that hides it': {
          inject: { '#/properties/s': [{ when: 1, write: { '/on': 1, [at]: { give: value('x') } } }] },
          initial: { on: 0, ...hold('y') },
          steps: [{ set: ['s', 1] }, ...back],
        },
      };
      for (const [way, form] of Object.entries(ways))
        console.log(JSON.stringify({ name: `hidden-types/${inside}/${other}/${hidden}/${way}`, schema, ...form }));
    }
