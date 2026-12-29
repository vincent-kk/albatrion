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

/**
 * A field of the row that the new place hides, for good, until the next input or until a default of the same input shows it.
 *
 * rule    what the field would do as a new one: take its default, run its handler or run its formula
 * hides   the condition stands at the field, or at a piece that brings it
 * where   the field is in the row, in an object of the row or in a list of the row
 * was     whether the row that stood at the place before showed the field
 * shows   a default of the row shows it in the same input, or the caller does in a later one
 * from    the row comes from behind to the first place, or leaves the first place
 */
const APPEARING = {
  'a default': { shown: { ...N, default: 7 } },
  'a formula': { x: formula('/a + 1') },
  'a handler': { x: N, write: { '/out': { add: 1 } } },
};
const HIDES = {
  'at the field': (x) => ({
    properties: {
      x: { ...x, controls: { ...x.controls, active: '../s === 1' } },
    },
  }),
  'at a piece': (x) => ({
    allOf: [{ controls: { active: './s === 1' }, properties: { x } }],
  }),
};
const WHERE = {
  'in the row': [(o) => o, (v) => v, []],
  'in an object': [(o) => O({ in: o }), (v) => ({ in: v }), ['in']],
  'in a list': [
    (o) => O({ in: { type: 'array', items: o } }),
    (v) => ({ in: [v] }),
    ['in', 0],
  ],
};
for (const [rule, { x = ref('F'), shown = x, write }] of Object.entries(
  APPEARING,
).map(([k, r]) => [k, { ...r, x: r.x && ref('F'), F: r.x }]))
  for (const [hides, hide] of Object.entries(HIDES))
    for (const [where, [wrap, hold, way]] of Object.entries(WHERE))
      for (const was of [0, 1])
        for (const shows of ['a default', 'the next input'])
          for (const from of ['behind', 'the first place']) {
            const F = APPEARING[rule].x;
            const { properties, allOf } = hide(shown);
            const s = shows === 'a default' ? { ...N, default: 1 } : N;
            const hiding = wrap(O({ s, ...properties }, allOf && { allOf }));
            const showing = wrap(O({ x: rule === 'a default' ? N : x }));
            const isFirst = from === 'behind';
            const rows = {
              type: 'array',
              prefixItems: [isFirst ? hiding : showing],
              items: isFirst ? showing : hiding,
            };
            const held = hold(rule === 'a handler' ? { x: 3 } : {});
            const other = hold({ s: was, x: 2 });
            const at = isFirst ? 0 : 1;
            console.log(
              JSON.stringify({
                name: `moved-memory/hidden/${rule}/${hides}/${where}/was ${was}/shown by ${shows}/from ${from}`,
                schema: {
                  ...O({ a: N, out: N, rows }),
                  ...(F && { $defs: { F } }),
                },
                inject: write ? { '#/$defs/F': [{ write }] } : {},
                initial: {
                  a: 1,
                  out: 0,
                  rows: isFirst ? [other, held] : [held, other],
                },
                steps: [
                  { set: ['out', 23] },
                  isFirst
                    ? { remove: ['rows', 0] }
                    : { insert: ['rows', 0, hold({ x: 9 })] },
                  { set: ['out', 50] },
                  { set: [['rows', at, ...way, 's'], 1] },
                ],
              }),
            );
          }

/**
 * A recursive property that shows without a value moves with its row: its fields go on, so they take no default again and their
 * rules have seen what they see.
 *
 * rule     what the field `x` below the property has
 * held     the property was cleared, never had a value, or has one
 * level    the property is the first below the row or the second
 * from     the row comes from behind to the first place, or leaves the first place
 */
const BELOW = {
  'a default': { x: { ...N, default: 7 } },
  'a formula': { x: formula('/a + 1') },
  'a handler': { x: N, write: { '/out': { add: 1 } } },
};
const HELD = {
  cleared: [{ on: 1, next: { x: 3 } }, (at) => [{ delete: [[...at, 'next']] }]],
  'without a value': [{ on: 1 }, (at) => [{ delete: [[...at, 'next', 'x']] }]],
  given: [{ on: 1, next: { x: 3 } }, () => []],
};
for (const [rule, { x, write }] of Object.entries(BELOW))
  for (const [held, [value, clear]] of Object.entries(HELD))
    for (const level of ['first', 'second'])
      for (const from of ['behind', 'the first place']) {
        const isDeep = level === 'second';
        const row = isDeep ? { on: 1, x: 1, next: value } : value;
        const isFirst = from === 'behind';
        const at = ['rows', isFirst ? 1 : 0, ...(isDeep ? ['next'] : [])];
        const R = O({
          on: N,
          x: ref('F'),
          next: { ...ref('R'), controls: { active: '../on === 1' } },
        });
        console.log(
          JSON.stringify({
            name: `moved-memory/property/${rule}/${held}/${level}/from ${from}`,
            schema: {
              ...O({
                a: N,
                out: N,
                rows: {
                  type: 'array',
                  prefixItems: [
                    {
                      ...ref('R'),
                      ...shown,
                      controls: { active: '/a !== 99' },
                    },
                  ],
                  items: ref('R'),
                },
              }),
              $defs: { R, F: x },
            },
            inject: write ? { '#/$defs/F': [{ write }] } : {},
            initial: { a: 1, out: 0, rows: isFirst ? [{ on: 0 }, row] : [row] },
            steps: [
              ...clear(at),
              { set: ['out', 23] },
              isFirst
                ? { remove: ['rows', 0] }
                : { insert: ['rows', 0, { on: 0 }] },
              { set: ['a', 5] },
            ],
          }),
        );
      }
