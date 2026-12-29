/**
 * Print the forms of the origin `moved-memory`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/moved-memory.mjs`. The rows of a list move between places whose definitions
 * differ in their template: what a rule remembers belongs to the field that goes on, and to the declaration of the rule. Every
 * combination of the axes of a family is here.
 *
 * rule       a field of the row has a formula or a handler, by one definition for every place unless `first` says otherwise.
 *            The caller has given the field another value than the formula, so a formula that runs again shows
 * first      what the first place has: the same definition, a setting beside the reference to the row or to the field, a piece
 *            that brings the field, the row written out around the same field, or the field written out as well
 * move       a row before the others goes, comes, goes and comes again, or goes after one came behind
 */
const N = { type: 'number' };
const O = (properties, more) => ({ type: 'object', properties, ...more });
const ref = (name) => ({ $ref: '#/$defs/' + name });
const shown = { controls: { active: '/s !== 99' } };
const formula = (derived) => ({ ...N, controls: { derived } });

const RULES = {
  'a formula of the form': { f: formula('/s + 1') },
  'a formula of the row': { f: formula('../v + 1') },
  'a formula of a place': { f: formula('/rows/1/v + 1') },
  'a formula of the first place': { f: formula('../../0/v + 1') },
  'a handler': { f: N, write: { '/out': { add: 1 } } },
};
const FIRST = {
  same: () => undefined,
  'a setting beside the row': () => ({ ...ref('R'), ...shown }),
  'a setting beside the field': () => O({ v: N, f: { ...ref('F'), ...shown } }),
  'a piece': () =>
    O({ v: N }, { allOf: [{ ...shown, properties: { f: ref('F') } }] }),
  'the row written out': () => O({ v: N, f: ref('F') }),
  'the field written out': (f) => O({ v: N, f }),
};
const MOVES = {
  goes: [{ remove: ['rows', 0] }],
  comes: [{ insert: ['rows', 0, { v: 7 }] }, { set: [['rows', 1, 'v'], 9] }],
  'goes and comes': [
    { remove: ['rows', 0] },
    { insert: ['rows', 0, { v: 1, f: 21 }] },
  ],
  'goes after one came behind': [
    { push: ['rows', { v: 4, f: 24 }] },
    { remove: ['rows', 0] },
    { set: ['s', 5] },
  ],
};
for (const [rule, { f, write }] of Object.entries(RULES))
  for (const [first, place] of Object.entries(FIRST))
    for (const [move, steps] of Object.entries(MOVES)) {
      const prefix = place(f);
      const list = {
        type: 'array',
        items: ref('R'),
        ...(prefix && { prefixItems: [prefix] }),
      };
      const handled = { '#/$defs/F': [{ write }] };
      if (first === 'the field written out')
        handled['#/properties/rows/prefixItems/0/properties/f'] = [{ write }];
      const row = (v) => ({ v, f: 20 + v });
      console.log(
        JSON.stringify({
          name: `moved-memory/${rule}/${first}/${move}`,
          schema: {
            ...O({ s: N, out: N, rows: list }),
            $defs: { R: O({ v: N, f: ref('F') }), F: f },
          },
          inject: write ? handled : {},
          initial: { s: 3, out: 0, rows: [row(1), row(2), row(3)] },
          steps: [...(write ? [{ set: ['out', 50] }] : []), ...steps],
        }),
      );
    }
