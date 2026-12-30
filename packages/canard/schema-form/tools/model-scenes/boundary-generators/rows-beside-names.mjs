/**
 * Print the forms of `rows-beside-names` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/rows-beside-names.mjs`. Nothing is drawn.
 *
 * One piece gives the field `k` rows and another one gives it names, and neither states a type. While both apply the value chooses the
 * node, and the children of the other piece keep their values.
 *
 * - `rows first/…`, `names first/…`: the condition of the piece written first is turned off, on and off.
 * - `an object without names/…`: the other piece gives an object without names. The rows leave with their condition, also where null hid
 *   them.
 * - `read/…`: another condition reads a child of `k` from the first load on, while the value turns, a condition turns, or a merge brings
 *   the other kind. One of the two pieces can have no condition.
 * - `handler/…`: a handler writes into `k` or gives it another value while both apply, and then the conditions turn.
 */
const NUMBER = { type: 'number' };
const when = (active, k) => ({ controls: { active }, properties: { k } });
const PIECES = {
  rows: { items: NUMBER },
  names: { properties: { e: NUMBER } },
};
const LOADS = { 'an object': { e: 7 }, 'a list': [7] };
for (const [first, second] of [
  ['rows', 'names'],
  ['names', 'rows'],
])
  for (const [loaded, k] of Object.entries(LOADS))
    console.log(
      JSON.stringify({
        name: `rows-beside-names/${first} first/${loaded}`,
        schema: {
          type: 'object',
          properties: { u: NUMBER, v: NUMBER },
          allOf: [
            when('./u === 1', PIECES[first]),
            when('./v === 1', PIECES[second]),
          ],
        },
        initial: { u: 1, v: 1, k },
        steps: [{ set: ['u', 0] }, { set: ['u', 1] }, { set: ['u', 0] }],
      }),
    );
for (const [title, hiding] of [
  ['shown', {}],
  [
    'hidden by null',
    { allOf: [{ controls: { active: '/u === 1' }, type: 'null' }] },
  ],
])
  console.log(
    JSON.stringify({
      name: `rows-beside-names/an object without names/rows ${title}`,
      schema: {
        type: 'object',
        properties: { u: NUMBER },
        allOf: [
          when('./u !== 5', { properties: {} }),
          when('./u === 1', { ...PIECES.rows, ...hiding }),
        ],
      },
      initial: { u: 1, k: [7] },
      steps: [{ set: ['u', 0] }, { set: ['u', 1] }, { set: ['u', 0] }],
    }),
  );

const print = (name, properties, allOf, initial, steps, inject) =>
  console.log(
    JSON.stringify({
      name: `rows-beside-names/${name}`,
      schema: { type: 'object', properties, allOf },
      initial,
      steps,
      ...(inject && { inject }),
    }),
  );
const give = (k) => ({ properties: { k } });

const ORDERS = {
  'rows first': [
    when('./a === 1', PIECES.rows),
    when('./b === 1', PIECES.names),
  ],
  'names first': [
    when('./a === 1', PIECES.names),
    when('./b === 1', PIECES.rows),
  ],
  'names always': [give(PIECES.names), when('./a === 1', PIECES.rows)],
  'rows always': [give(PIECES.rows), when('./a === 1', PIECES.names)],
};
const READS = {
  'a name': '/k/e === 7',
  'a row': '/k/0 === 7',
  'no name': '/k/e === undefined',
  'any value': '/k !== undefined',
};
const VALUES = { names: { k: { e: 7 } }, list: { k: [7] }, nothing: {} };
const READER_WALKS = {
  'the value turns': [{ set: ['k', [7]] }, { merge: { k: { e: 7 } } }],
  'a condition turns': [{ set: ['a', 0] }, { set: ['a', 1] }],
  'a merge brings the other kind': [
    { merge: { k: { e: 7 }, b: 1 } },
    { merge: { k: [7] } },
  ],
};
for (const [order, pieces] of Object.entries(ORDERS))
  for (const [read, active] of Object.entries(READS))
    for (const [loaded, value] of Object.entries(VALUES))
      for (const [title, setting] of Object.entries({
        plain: {},
        default: { default: 3 },
      }))
        for (const [walk, steps] of Object.entries(READER_WALKS))
          print(
            `read/${order}/${read}/${loaded}/${title}/${walk}`,
            { a: NUMBER, b: NUMBER },
            [
              ...pieces,
              {
                controls: { active },
                properties: { q: { ...NUMBER, ...setting } },
              },
            ],
            { a: 1, b: 1, ...value },
            steps,
          );

const TOGETHER = {
  'two conditions, rows first': ORDERS['rows first'],
  'two conditions, names first': ORDERS['names first'],
  'one condition': [
    when('./a === 1', PIECES.rows),
    when('./a === 1', PIECES.names),
  ],
  'an object under a third one': [
    ...ORDERS['rows first'],
    when('./c === 1', { type: 'object' }),
  ],
};
const WRITES = {
  'an object': { '/k': { give: { e: 9 } } },
  'a list': { '/k': { give: [9] } },
  'a name': { '/k/e': { give: 9 } },
  'a row': { '/k/0': { give: 9 } },
};
const HELD = { names: { e: 7, z: 8 }, list: [7, 8] };
for (const [title, pieces] of Object.entries(TOGETHER))
  for (const [written, write] of Object.entries(WRITES))
    for (const [loaded, k] of Object.entries(HELD))
      for (const walk of ['a', 'aa', 'b', 'bb', 'aabb', 'cc', 'aca']) {
        if (walk.includes('c') && pieces.length < 3) continue;
        const state = { a: 1, b: 1, c: 0 };
        print(
          `handler/${title}/${written}/${loaded}/${walk}`,
          { a: NUMBER, b: NUMBER, c: NUMBER, h: NUMBER },
          pieces,
          { ...state, h: 0, k },
          [
            { set: ['h', 1] },
            ...[...walk].map((key) => ({
              set: [key, (state[key] = 1 - state[key])],
            })),
          ],
          { '#/properties/h': [{ when: 1, write }] },
        );
      }
