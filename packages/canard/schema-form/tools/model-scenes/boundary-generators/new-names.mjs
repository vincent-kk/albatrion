/**
 * Print the forms of the origin `new-names`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/new-names.mjs`. A handler gives a place a name that only a piece declares there.
 * Whose name it is was decided as the wave started, and the later inputs let the field show and hide. Every combination of
 * the axes is here.
 *
 * place  where the name is: a row that is new, that stood or that was added behind another, a new row with a default, an
 *        object without a value or a hidden one, an object in a new row, a new row in a new list, and one name written inside a row
 * field  what the piece declares: a field that stays hidden, one that shows, or a hidden object
 * piece  applies before, from the same wave on, later, by a value beside it, or always
 */
const N = { type: 'number' };
const L = (items) => ({ type: 'array', items });
const O = (properties, more = {}) => ({ type: 'object', properties, ...more });
const act = (active) => ({ controls: { active } });
const FIELDS = {
  hidden: [{ ...N, ...act('../p === 1') }, 5],
  shown: [{ ...N, ...act('../p !== 1') }, 5],
  'hidden object': [{ ...O({ v: N }), ...act('../p === 1') }, { v: 5 }],
};
const PIECES = {
  before: { condition: '/on === 1', on: 1 },
  'the same wave': { condition: '/on === 1', on: 0, write: { '/on': 1 } },
  later: { condition: '/on === 1', on: 0 },
  beside: { condition: './a === 1', on: 1 },
  always: { on: 1 },
};
for (const [field, [u, value]] of Object.entries(FIELDS))
  for (const [piece, { condition, on, write = {} }] of Object.entries(PIECES)) {
    const row = (more = {}) => O({ a: N, p: N }, { allOf: [{ ...(condition && act(condition)), properties: { u } }], ...more });
    const given = { a: 1, u: value, z: 9 };
    const PLACES = {
      'new row': [L(row()), [given], { c: [] }, [0]],
      'row that stood': [L(row()), [given], { c: [{}] }, [0]],
      'row behind another': [L(row()), [{ a: 2 }, given], { c: [{ a: 3 }] }, [1]],
      'new row with a default': [L(row({ default: {} })), [given], { c: [] }, [0]],
      'object without a value': [row(), given, {}, []],
      'hidden object': [{ ...row(), ...act('/k !== 1') }, given, { k: 1 }, [], { '/k': 0 }],
      'object in a new row': [L(O({ o: row() })), [{ o: given }], { c: [] }, [0, 'o']],
      'new row in a new list': [L(L(row())), [[given]], { c: [] }, [0, 0]],
      'inside a row': [L(row()), value, { c: [{}] }, [0], {}, '/c/0/u'],
    };
    for (const [place, [c, give, initial, path, more = {}, at = '/c']] of Object.entries(PLACES))
      console.log(
        JSON.stringify({
          name: `new-names/${place}/${field}/${piece}`,
          schema: O({ on: N, s: N, k: N, c }),
          inject: { '#/properties/s': [{ when: 1, write: { ...more, ...write, [at]: typeof give === 'object' ? { give } : give } }] },
          initial: { on, ...initial },
          steps: [
            { set: ['s', 1] },
            { set: ['on', 1] },
            { set: [['c', ...path, 'p'], 1] },
            { set: [['c', ...path, 'p'], 2] },
            { set: ['on', 0] },
            { set: ['on', 1] },
          ],
        }),
      );
  }
