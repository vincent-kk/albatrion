/**
 * Print the forms of `given-beside-a-number` of the boundary table, one JSON object a line, without the answers of the model:
 * `node given-beside-a-number.mjs`. While `/a === 0` one piece gives `k` rows or names and another one says it is a number, so the field
 * shows as a number and hides what stands below. A handler gives it a list or an object, and `a` turns in the same return, in a later
 * input, or in the input of the caller that brings the value.
 *
 * place    of `k`: a field, a field whose pieces come through two references, and with such pieces a field of a row or one a level down in
 *          a recursion
 * pieces   rows or names, then what else gives `k` something: a title, the other container, or that one and a fixed place
 * turned   by whom
 * kept     a value from the start, or none
 * others   whether what else gives `k` something applies always, or only once `a` has turned
 * order    the number stands behind the rows or names, or before them, and what else gives `k` something behind both, or before both
 *
 * What the handler gives is divided by the declarations in effect as its wave starts, also while the field shows as a number: a row or a
 * name gets its part, and only the rest is the field's own.
 */
const N = { type: 'number' };
const ROWS = { items: N };
const NAMES = { properties: { x: N } };
const FIXED = { prefixItems: [N] };
const TITLE = { title: 't' };
const PIECES = {
  'names, title': [NAMES, TITLE],
  'names, rows': [NAMES, ROWS],
  'names, rows, place': [NAMES, ROWS, FIXED],
  'rows, title': [ROWS, TITLE],
  'rows, names': [ROWS, NAMES],
  'rows, names, place': [ROWS, NAMES, FIXED],
};
const object = (properties) => ({ type: 'object', properties });
const byReference = (pieces) => ({
  allOf: pieces.map((piece, index) => ({
    ...piece,
    properties: { k: { $ref: `#/$defs/L${index}` } },
  })),
  $defs: Object.fromEntries(
    pieces.flatMap(({ properties: { k } }, index) => [
      [`D${index}`, k],
      [`L${index}`, { $ref: `#/$defs/D${index}` }],
    ]),
  ),
});
const PLACES = {
  field: {
    target: ['k'],
    wrap: (value) => value,
    build: (allOf) => ({ allOf }),
  },
  references: {
    target: ['k'],
    wrap: (value) => value,
    build: byReference,
  },
  row: {
    target: ['r', 0, 'k'],
    wrap: (value) => ({ r: [value] }),
    build: (pieces) => {
      const { allOf, $defs } = byReference(pieces);
      return {
        properties: { r: { type: 'array', items: { ...object({}), allOf } } },
        $defs,
      };
    },
  },
  recursion: {
    target: ['r', 'next', 'k'],
    wrap: (value) => ({ r: { more: 1, next: value } }),
    build: (pieces) => {
      const { allOf, $defs } = byReference(pieces);
      const next = {
        $ref: '#/$defs/S',
        controls: { active: '../more === 1' },
      };
      return {
        properties: { r: { $ref: '#/$defs/S' } },
        $defs: { ...$defs, S: { ...object({ more: N, next }), allOf } },
      };
    },
  },
};
const TURNED = {
  'the handler': (given) => ({
    inject: { w: { ...given, '/a': 1 } },
    steps: [{ set: ['w', 1] }],
  }),
  'a later input': (given) => ({
    inject: { w: { '/u': 1 }, u: given },
    steps: [{ set: ['w', 1] }, { set: ['a', 1] }],
  }),
  'the caller': (_, value) => ({
    inject: {},
    steps: [{ merge: { a: 1, ...value } }],
  }),
};
const ORDERS = {
  'number behind': (given, number, others) => [given, number, ...others],
  'number before': (given, number, others) => [number, given, ...others],
  'others, number behind': (given, number, others) => [
    ...others,
    given,
    number,
  ],
  'others, number before': (given, number, others) => [
    ...others,
    number,
    given,
  ],
};
const piece = (k, active) => ({
  ...(active && { controls: { active } }),
  properties: { k },
});

for (const [place, { target, wrap, build }] of Object.entries(PLACES))
  for (const [pieces, [first, ...others]] of Object.entries(PIECES))
    for (const [turned, turn] of Object.entries(TURNED))
      for (const isKept of [false, true])
        for (const active of [undefined, '/a === 1'])
          for (const [order, sort] of Object.entries(ORDERS)) {
            const [kept, given] =
              first === ROWS ? [[7], [9]] : [{ x: 7 }, { x: 9 }];
            const { properties, ...rest } = build(
              sort(
                piece(first, '/a === 0'),
                piece(N, '/a === 0'),
                others.map((k) => piece(k, active)),
              ),
            );
            const { inject, steps } = turn(
              { [`/${target.join('/')}`]: { give: given } },
              wrap({ k: given }),
            );
            console.log(
              JSON.stringify({
                name: `given-beside-a-number/${place}/${pieces}/${turned}/${isKept ? 'kept' : 'empty'}/${active ? 'others turn' : 'others stay'}/${order}`,
                schema: {
                  ...object({ a: N, w: N, u: N, ...properties }),
                  ...rest,
                },
                initial: { a: 0, ...wrap(isKept ? { k: kept } : {}) },
                inject: Object.fromEntries(
                  Object.entries(inject).map(([name, write]) => [
                    `#/properties/${name}`,
                    [{ when: 1, write }],
                  ]),
                ),
                steps: [...steps, { set: ['a', 0] }, { set: ['a', 1] }],
              }),
            );
          }
