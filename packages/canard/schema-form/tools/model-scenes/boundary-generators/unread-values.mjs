/**
 * Print the forms of the origin `unread-values`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/unread-values.mjs`. An object has `k` and a field `q`, whose type a piece picks by
 * `k`. `q` keeps a value that the type in effect cannot read while a handler gives or clears the object, and then its type
 * turns again. Every combination of the axes is here.
 *
 * types  what `q` is while `k` is 1 and while it is 2: a number and a list, a text and a number, a number and an object
 * place  the object is a field, a row, or a row or a field of what the handler gives as a whole
 * write  a clear, the value the object shows, that value with another name, a value with `q`, or a clear of `q` alone
 * when   in the load, in a later input, or in one after the type turned
 */
const N = { type: 'number' };
const L = (items) => ({ type: 'array', items });
const O = (properties, more = {}) => ({ type: 'object', properties, ...more });
const act = (active) => ({ controls: { active } });
const TYPES = {
  'number, list': [N, L(N), 5],
  'text, number': [{ type: 'string' }, N, 'x'],
  'number, object': [N, O({ z: N }), 5],
};
const PLACES = {
  field: { build: (c) => ({ c }), hold: (v) => ({ c: v }), path: ['c'], at: '/c', give: (v) => v },
  row: { build: (c) => ({ c: L(c) }), hold: (v) => ({ c: [v] }), path: ['c', 0], at: '/c/0', give: (v) => v },
  'row of the list': { build: (c) => ({ c: L(c) }), hold: (v) => ({ c: [v] }), path: ['c', 0], at: '/c', give: (v) => [v] },
  'field of the object': { build: (c) => ({ b: O({ c }) }), hold: (v) => ({ b: { c: v } }), path: ['b', 'c'], at: '/b', give: (v) => ({ c: v }) },
};
const WRITES = { clear: undefined, 'as it shows': { k: 2 }, 'with a key': { k: 2, z: 1 }, 'with a value': { k: 2, q: 7 }, 'the field alone': 'q' };
for (const [types, [one, two, held]] of Object.entries(TYPES))
  for (const [place, { build, hold, path, at, give }] of Object.entries(PLACES))
    for (const [title, value] of Object.entries(WRITES)) {
      const c = O({ k: N }, { allOf: [{ ...act('./k === 1'), properties: { q: one } }, { ...act('./k === 2'), properties: { q: two } }] });
      const write =
        value === 'q' ? { [`/${path.join('/')}/q`]: { clear: 1 } } : { [at]: value === undefined ? { clear: 1 } : { give: give(value) } };
      const schema = O({ on: N, s: N, ...build(c) });
      const turn = (k) => ({ set: [[...path, 'k'], k] });
      const print = (when, form) =>
        console.log(JSON.stringify({ name: `unread-values/${types}/${place}/${title}/${when}`, schema, ...form }));
      // The model takes no input below a row or an object that a clear has left without a value.
      const isGone = title === 'clear' && place === 'row of the list';
      print('load', { inject: { '#/properties/on': [{ write }] }, initial: hold({ k: 2, q: held }), steps: [turn(1), turn(2), turn(1)] });
      if (isGone) continue;
      const inject = { '#/properties/s': [{ when: 1, write }] };
      print('later', { inject, initial: hold({ k: 2, q: held }), steps: [{ set: ['s', 1] }, turn(1), turn(2), turn(1)] });
      print('turned', { inject, initial: hold({ k: 1, q: held }), steps: [turn(2), { set: ['s', 1] }, turn(1), turn(2), turn(1)] });
    }
