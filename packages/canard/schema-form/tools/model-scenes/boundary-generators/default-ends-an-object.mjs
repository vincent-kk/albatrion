/**
 * Print the forms of `default-ends-an-object` of the boundary table, one JSON object a line, without the answers of the model:
 * `node default-ends-an-object.mjs`. The field `p` keeps an object or a list that its declarations cannot show together, and takes a
 * default of another kind instead.
 *
 * kept      an object with one name, with a name of its own beside it, or with an object below, or a list
 * default   null or the other container, empty, on a declaration with null among its types or without a type
 * hidden    by a number or by null, on a piece that applies at first, or by the condition of the field itself
 * given     a value with the same name or row, with others, a part, or nothing, by a handler in the wave of the turn or in the next one
 *
 * A container that ends takes what its fields kept, whether an input ends it or a default. So nothing of it is there when a rule gives the
 * field such a container again.
 */
const N = { type: 'number' };
const KEPT = {
  'one name': [{ properties: { x: N } }, { x: 7 }],
  'own key': [{ properties: { x: N } }, { x: 7, k: 6 }],
  below: [{ properties: { x: { properties: { m: N } } } }, { x: { m: 7 } }],
  list: [{ items: N }, [7, 8]],
};
const DEFAULTS = {
  'nullable, null': (layout, isList) => ({
    type: [isList ? 'array' : 'object', 'null'],
    ...layout,
    default: null,
  }),
  'untyped, null': (layout) => ({ ...layout, default: null }),
  'untyped, other container': (layout, isList) => ({
    ...layout,
    default: isList ? {} : [],
  }),
};
const HIDING = { number: N, null: { type: 'null' }, itself: undefined };
const GIVEN = {
  one: { object: { x: 21 }, deep: { x: { m: 21 } }, list: [21] },
  'another one': { object: { n: 21 }, deep: { n: 21 }, list: [21, 22, 23] },
  part: { object: '/p/x', deep: '/p/x/m', list: '/p/1' },
  nothing: undefined,
};

for (const [held, [layout, kept]] of Object.entries(KEPT))
  for (const [taken, declare] of Object.entries(DEFAULTS))
    for (const [hiding, other] of Object.entries(HIDING))
      for (const order of ['names first', 'names last'])
        for (const [name, give] of Object.entries(GIVEN))
          for (const wave of ['same wave', 'next wave']) {
            if (hiding === 'itself' && order === 'names last') continue;
            // A number and a nullable container have no type in common, which no form may declare.
            if (hiding === 'number' && taken === 'nullable, null') continue;
            const isList = held === 'list';
            const value =
              give?.[isList ? 'list' : held === 'below' ? 'deep' : 'object'];
            const given = !give
              ? {}
              : name === 'part'
                ? { [value]: 21 }
                : { '/p': { give: value } };
            const p = declare(layout, isList);
            const pieces = other
              ? [
                  { properties: { p } },
                  {
                    controls: { active: '/b !== 1' },
                    properties: { p: other },
                  },
                ]
              : [
                  {
                    properties: {
                      p: { ...p, controls: { active: '/b === 1' } },
                    },
                  },
                ];
            const isSame = wave === 'same wave';
            console.log(
              JSON.stringify({
                name: `default-ends-an-object/${held}/${taken}/${hiding}/${order}/${name}/${wave}`,
                schema: {
                  type: 'object',
                  properties: { b: N, w: N, u: N },
                  allOf: order === 'names first' ? pieces : pieces.reverse(),
                },
                initial: { b: 0, p: kept },
                inject: {
                  '#/properties/w': [
                    {
                      when: 1,
                      write: { '/b': 1, ...(isSame ? given : { '/u': 1 }) },
                    },
                  ],
                  ...(!isSame && {
                    '#/properties/u': [{ when: 1, write: given }],
                  }),
                },
                steps: [
                  { set: ['w', 1] },
                  { set: ['b', 0] },
                  { set: ['b', 1] },
                  { merge: { p: isList ? [3] : { n: 3 } } },
                ],
              }),
            );
          }
