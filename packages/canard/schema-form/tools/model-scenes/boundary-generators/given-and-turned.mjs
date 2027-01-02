/**
 * Print the forms of `given-and-turned` of the boundary table, one JSON object a line, without the answers of the model:
 * `node given-and-turned.mjs`. A handler gives a value to a row that holds `p`, and the condition of what lies in `p` turns in the same
 * wave, in another one or before. What the form declared as the wave started decides who has each part of the value, and nothing decides it
 * a second time.
 *
 * layout        what stands under the condition: the rows or the names of `p`, declared in `p` or by a piece of the row that holds it, or
 *               those of a row or a name in `p`
 * beside        how `p` shows as `a` turns on: by its own condition, by a piece, or because an object or a list is declared beside it
 * condition     of the piece: it ends or begins, or asks for what lies there
 * order         of giving and turning: one wave, giving first, turning first, or turned by the caller before
 * place         the row gets the value, or its list is given anew
 * kept          what `p` had: nothing, a value of the same shape, or one of another container
 */
const number = { type: 'number' };
const controls = { active: '/a === 1' };

/** A list whose rows, and an object whose names, a piece declares under a condition. */
const declareRows = (active, items) => ({
  type: 'array',
  allOf: [{ controls: { active }, items }],
});
const declareNames = (active, properties) => ({
  type: 'object',
  allOf: [{ controls: { active }, properties }],
});

/**
 * By layout: the address in `p` that the condition is about, the declaration of `p`, what the handler gives and what `p` had. The
 * condition stands around `p` where the declaration does not take it.
 */
const LAYOUTS = {
  rows: {
    address: '/0',
    declare: (active) => declareRows(active, number),
    given: [9],
    kept: [7],
  },
  names: {
    address: '/x',
    declare: (active) => declareNames(active, { x: number }),
    given: { x: 9 },
    kept: { x: 7 },
  },
  'rows by a piece': {
    address: '/0',
    declare: () => ({ items: number }),
    given: [9],
    kept: [7],
    isAround: true,
  },
  'names by a piece': {
    address: '/x',
    declare: () => ({ properties: { x: number } }),
    given: { x: 9 },
    kept: { x: 7 },
    isAround: true,
  },
  'names in a row': {
    address: '/0/x',
    declare: (active) => ({ items: declareNames(active, { x: number }) }),
    given: [{ x: 9 }],
    kept: [{ x: 7 }],
  },
  'rows in a row': {
    address: '/0/0',
    declare: (active) => ({ items: declareRows(active, number) }),
    given: [[9]],
    kept: [[7]],
  },
  'rows in a name': {
    address: '/x/0',
    declare: (active) => ({ properties: { x: declareRows(active, number) } }),
    given: { x: [9] },
    kept: { x: [7] },
  },
  'names in a name': {
    address: '/x/y',
    declare: (active) => ({
      properties: { x: declareNames(active, { y: number }) },
    }),
    given: { x: { y: 9 } },
    kept: { x: { y: 7 } },
  },
};
const BESIDE = {
  'own condition': (declaration) => [
    { properties: { p: { ...declaration, controls } } },
  ],
  piece: (declaration) => [{ controls, properties: { p: declaration } }],
  'an object': (declaration) => [
    { properties: { p: { properties: { q: number }, controls } } },
    { properties: { p: declaration } },
  ],
  'a list': (declaration) => [
    { properties: { p: { items: number, controls } } },
    { properties: { p: declaration } },
  ],
};
const CONDITIONS = {
  ends: () => '/c !== 1',
  begins: () => '/c === 1',
  'own value': (address) => `/r/0/p${address} === undefined`,
};
const PLACES = {
  row: (value) => ({ '/r/0': { give: { p: value } } }),
  'list given anew': (value) => ({ '/r': { give: [{ p: value }] } }),
};
const TURNS = { '/a': 1, '/c': 1 };
const ORDERS = {
  'one wave': (gifts) => ({ w: { ...TURNS, ...gifts } }),
  'giving first': (gifts) => ({ w: { ...gifts, '/u': 1 }, u: TURNS }),
  'turning first': (gifts) => ({ w: { ...TURNS, '/u': 1 }, u: gifts }),
  'turned before': (gifts) => ({ w: gifts }),
};

for (const [
  layout,
  { address, declare, given, kept, isAround },
] of Object.entries(LAYOUTS))
  for (const [beside, listPieces] of Object.entries(BESIDE))
    for (const [turn, writeCondition] of Object.entries(CONDITIONS))
      for (const [order, listWrites] of Object.entries(ORDERS))
        for (const [place, give] of Object.entries(PLACES))
          for (const [keeping, row] of Object.entries({
            nothing: {},
            same: { p: kept },
            other: { p: Array.isArray(kept) ? { x: 7 } : [7] },
          })) {
            const active = writeCondition(address);
            const pieces = listPieces(declare(active));
            const last = pieces.pop();
            pieces.push(
              isAround ? { controls: { active }, allOf: [last] } : last,
            );
            const items = { type: 'object', allOf: pieces };
            const writes = Object.entries(listWrites(give(given)));
            console.log(
              JSON.stringify({
                name: [
                  'given-and-turned',
                  layout,
                  beside,
                  turn,
                  order,
                  place,
                  keeping,
                ].join('/'),
                schema: {
                  type: 'object',
                  properties: {
                    a: number,
                    c: number,
                    w: number,
                    u: number,
                    r: { type: 'array', items },
                  },
                },
                initial: { a: 0, c: 0, r: [row] },
                inject: Object.fromEntries(
                  writes.map(([field, write]) => [
                    `#/properties/${field}`,
                    [{ when: 1, write }],
                  ]),
                ),
                steps: [
                  ...(order === 'turned before'
                    ? [{ set: ['a', 1] }, { set: ['c', 1] }]
                    : []),
                  { set: ['w', 1] },
                  { set: ['c', 0] },
                  { set: ['c', 1] },
                  { set: ['a', 0] },
                  { set: ['a', 1] },
                  { set: ['c', 0] },
                ],
              }),
            );
          }
