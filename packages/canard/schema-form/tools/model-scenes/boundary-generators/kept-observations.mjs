/**
 * Print the forms of the origin `kept-observations`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/kept-observations.mjs`. A field in a row has a handler that writes `/out`, and a
 * piece gives the same field a formula. The piece ends, the user changes `/out`, and the row moves: the handler has seen its
 * value and stays silent. Every combination of the axes is here.
 *
 * piece  gives the first place a formula, every row one, or the first place the same field without a formula
 * value  the field has the value the handler answers, takes it from the formula, or another one
 * move   a row comes before it, a row before it goes, a row comes behind it, or none does
 */
const N = { type: 'number' };
const O = (properties) => ({ type: 'object', properties });
const formula = O({ p: { ...N, controls: { derived: '/on + 6' } } });
const PIECES = {
  'the first place': { prefixItems: [formula] },
  'every row': { items: formula },
  'no formula': { prefixItems: [O({ p: N })] },
};
const VALUES = { answered: { p: 7 }, 'from the formula': {}, other: { p: 3 } };
const MOVES = {
  'a row comes before': { insert: ['c', 0, { p: 3 }] },
  'a row before goes': { remove: ['c', 0] },
  'a row comes behind': { push: ['c', { p: 3 }] },
  none: { set: ['k', 1] },
};
for (const [piece, c] of Object.entries(PIECES))
  for (const [value, row] of Object.entries(VALUES))
    for (const [move, step] of Object.entries(MOVES))
      console.log(
        JSON.stringify({
          name: `kept-observations/${piece}/${value}/${move}`,
          schema: {
            ...O({ on: N, out: N, k: N, c: { type: 'array', items: O({ p: N }) } }),
            allOf: [{ controls: { active: '/on === 1' }, properties: { c: { type: 'array', ...c } } }],
          },
          inject: { '#/properties/c/items/properties/p': [{ when: 7, write: { '/out': 6 } }] },
          initial: { on: 1, c: 'remove' in step ? [row, row] : [row] },
          steps: [{ set: ['on', 0] }, { set: ['out', 1] }, step, { set: ['on', 1] }],
        }),
      );
