/**
 * Print the forms of the origin `handler-places`, without the answers of the model: one definition with a handler stands at
 * several places, with handlers of other fields between them. Run with
 * node tools/model-scenes/boundary-generators/handler-places.mjs.
 * Every pair of handlers writes to an address of its own, so the later one of each pair shows.
 */
const number = { type: 'number' };
const ref = (name, more) => ({ $ref: '#/$defs/' + name, ...more });
const obj = (properties, more) => ({ type: 'object', properties, ...more });
const list = (items, more) => ({ type: 'array', items, ...more });
const D = { D: obj({ s: number }) };
const S = '#/$defs/D/properties/s';
const field = (name) => '#/properties/' + name;

const forms = [];
/** Add a form whose handlers stand at the pointers given. */
function add(name, $defs, properties, initial, pointers, more) {
  const outs = {};
  const writes = pointers.map(() => ({}));
  pointers.forEach((_, one) =>
    pointers.slice(one + 1).forEach((_, rest) => {
      const other = one + 1 + rest;
      const out = 'o' + one + other;
      outs[out] = number;
      for (const each of [one, other]) writes[each]['/' + out] = { add: 0 };
    }),
  );
  forms.push({
    name: 'handler-places/' + name,
    schema: obj({ ...outs, ...properties }, { $defs, ...more }),
    initial,
    steps: [],
    inject: Object.fromEntries(
      pointers.map((pointer, index) => [pointer, [{ write: writes[index] }]]),
    ),
  });
}

add(
  'between two uses',
  D,
  { a: ref('D'), m: number, b: ref('D') },
  { a: { s: 1 }, m: 2, b: { s: 3 } },
  [S, field('m')],
);
add(
  'three uses',
  D,
  { a: ref('D'), m: number, b: ref('D'), n: number, c: ref('D') },
  { a: { s: 1 }, m: 2, b: { s: 3 }, n: 4, c: { s: 5 } },
  [S, field('m'), field('n')],
);
add(
  'after three uses',
  D,
  { a: ref('D'), m: number, b: ref('D'), c: ref('D'), n: number },
  { a: { s: 1 }, m: 2, b: { s: 3 }, c: { s: 5 }, n: 4 },
  [S, field('m'), field('n')],
);
add(
  'a number of its own',
  { N: number },
  { a: ref('N'), m: number, b: ref('N') },
  { a: 1, m: 2, b: 3 },
  ['#/$defs/N', field('m')],
);
add(
  'rows of two lists',
  D,
  { a: list(ref('D')), m: number, b: list(ref('D')) },
  { a: [{ s: 1 }, { s: 2 }], m: 3, b: [{ s: 4 }, { s: 5 }] },
  [S, field('m')],
);
const R = obj({ a: ref('D'), m: number, b: ref('D') });
add(
  'in the definition of rows',
  { ...D, R },
  { l: list(ref('R')), n: number, q: ref('R') },
  {
    l: [
      { a: { s: 1 }, m: 2, b: { s: 3 } },
      { a: { s: 4 }, m: 5, b: { s: 6 } },
    ],
    n: 7,
    q: { a: { s: 8 }, m: 9, b: { s: 10 } },
  },
  [S, '#/$defs/R/properties/m', field('n')],
);
const E = obj({ x: ref('D'), y: number, z: ref('D') });
add(
  'nested twice',
  { ...D, E },
  { a: ref('E'), m: number, b: ref('E') },
  {
    a: { x: { s: 1 }, y: 2, z: { s: 3 } },
    m: 4,
    b: { x: { s: 5 }, y: 6, z: { s: 7 } },
  },
  [S, '#/$defs/E/properties/y', field('m')],
);
add(
  'in fragments',
  D,
  { a: ref('D') },
  { a: { s: 1 }, m: 2, b: { s: 3 }, n: 4 },
  [S, '#/allOf/0/properties/m', '#/allOf/2/properties/n'],
  {
    allOf: [
      { properties: { m: number } },
      { properties: { b: ref('D') } },
      { properties: { n: number } },
    ],
  },
);
add(
  'positions and the rest',
  D,
  {
    t: {
      type: 'array',
      prefixItems: [ref('D'), number, ref('D')],
      items: ref('D'),
    },
    m: number,
  },
  { t: [{ s: 1 }, 2, { s: 3 }, { s: 4 }], m: 5 },
  [S, field('t') + '/prefixItems/1', field('m')],
);

const ROWS = { s: 1, k: [{ s: 2, k: [{ s: 3 }] }, { s: 4 }] };
const LEVELS = { s: 1, k: { s: 2, k: { s: 3, k: null } } };
const T = '#/$defs/N/properties/s';
for (const [first, second] of [
  ['k', 's'],
  ['s', 'k'],
])
  for (const [kind, next, type, value] of [
    ['list', list(ref('N')), 'object', ROWS],
    ['object', ref('N'), ['object', 'null'], LEVELS],
  ])
    for (const where of ['before', 'after']) {
      const fields = { s: number, k: next };
      const N = {
        type,
        properties: { [first]: fields[first], [second]: fields[second] },
      };
      const p = ref('N');
      add(
        `recursive ${kind}/${first} first/a field ${where}`,
        { N },
        where === 'before' ? { m: number, p } : { p, m: number },
        { m: 9, p: value },
        [T, field('m')],
      );
    }
add(
  'a recursive definition at two places',
  { N: obj({ k: list(ref('N')), s: number }) },
  { p: ref('N'), m: number, q: list(ref('N')) },
  { m: 9, p: { s: 1, k: [{ s: 2 }] }, q: [{ s: 3, k: [{ s: 4 }] }] },
  [T, field('m')],
);

for (const form of forms) console.log(JSON.stringify(form));
