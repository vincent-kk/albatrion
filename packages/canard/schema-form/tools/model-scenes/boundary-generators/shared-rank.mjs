/**
 * Print the forms of the origin `shared-rank`, without the answers of the model: one form uses the same definitions two or
 * three times, and their references give each use another winner or another order. Run with
 * node tools/model-scenes/boundary-generators/shared-rank.mjs.
 * The model does not read `watch` and `presentation`; `sharedReferenceRank.test.ts` covers them.
 * Each form is printed for every use alone and for the uses together, so a difference of the two shows as a wrong reading.
 */
const number = { type: 'number' };
const ref = (name, more) => ({ $ref: '#/$defs/' + name, ...more });
const obj = (properties, more) => ({ type: 'object', properties, ...more });
const list = (items) => ({ type: 'array', items });
const forms = [];
const add = (name, form) =>
  forms.push({ name: 'shared-rank/' + name, steps: [], ...form });

/** Three ways to one object `o` of `X` and `Y`: the later fragment `Y` wins, the place `X` wins, the place `Y` wins. */
const USES = {
  one: { type: 'object', allOf: [obj({ o: ref('X') }), obj({ o: ref('Y') })] },
  two: { type: 'object', allOf: [ref('T', { properties: { o: ref('X') } })] },
  three: ref('U', { properties: { o: ref('Y') } }),
};
const HOLDERS = {
  T: obj({ o: ref('Y') }),
  U: obj({ pad: number, o: ref('X') }),
};
const SETS = [
  ['one'],
  ['two'],
  ['three'],
  ['one', 'two'],
  ['two', 'one'],
  ['three', 'two'],
  ['one', 'three', 'two'],
];
const useAll = (names, build) =>
  Object.fromEntries(names.map((name) => [name, build(name)]));

const text = { type: 'string' };
const PAIRS = {
  default: [
    { ...number, default: 1 },
    { ...number, default: 2 },
  ],
  derived: [
    { ...number, controls: { derived: '/w + 1' } },
    { ...number, controls: { derived: '/w + 2' } },
  ],
  omitEmpty: [
    { ...text, options: { omitEmpty: false } },
    { ...text, options: { omitEmpty: true } },
  ],
};
for (const [kind, [first, second]] of Object.entries(PAIRS))
  for (const names of SETS)
    add([kind, names.join('+')].join('/'), {
      schema: obj(
        { w: number, ...useAll(names, (name) => USES[name]) },
        {
          $defs: {
            X: obj({ x: number, s: first }),
            Y: obj({ y: number, s: second }),
            ...HOLDERS,
          },
        },
      ),
      initial: {
        w: 1,
        ...useAll(names, () => ({ o: kind === 'omitEmpty' ? { s: '' } : {} })),
      },
      steps: [{ set: ['w', 5] }],
    });

// Every pair of handlers of one use writes to an address of its own, so the later writer of the pair shows.
for (const names of SETS.slice(0, 3))
  add('handlers/' + names[0], {
    schema: obj(
      {
        x_s: number,
        x_y: number,
        s_y: number,
        ...useAll(names, (name) => USES[name]),
      },
      {
        $defs: {
          X: obj({ x: number, s: number }),
          Y: obj({ y: number, s: number }),
          ...HOLDERS,
        },
      },
    ),
    initial: { [names[0]]: { o: { x: 1, s: 2, y: 3 } } },
    inject: Object.fromEntries(
      [
        ['X', 'x'],
        ['X', 's'],
        ['Y', 'y'],
        ['Y', 's'],
      ].map(([owner, name]) => [
        `#/$defs/${owner}/properties/${name}`,
        [
          {
            write: useAll(
              ['x_s', 'x_y', 's_y']
                .filter((out) => out.includes(name))
                .map((out) => '/' + out),
              () => ({ add: 0 }),
            ),
          },
        ],
      ]),
    ),
  });
for (const names of SETS)
  add('handler/' + names.join('+'), {
    schema: obj(
      { out: number, ...useAll(names, (name) => USES[name]) },
      {
        $defs: {
          X: obj({ x: number, s: number }),
          Y: obj({ y: number, s: number }),
          ...HOLDERS,
        },
      },
    ),
    initial: useAll(names, () => ({ o: { s: 3 } })),
    inject: {
      '#/$defs/X/properties/s': [{ write: { '/out': 1 } }],
      '#/$defs/Y/properties/s': [{ write: { '/out': 2 } }],
    },
  });

// A position of a tuple and the rest of another list, from two fragments in both orders.
const LISTS = {
  first: {
    type: 'array',
    allOf: [{ prefixItems: [number, ref('A')] }, { items: ref('B') }],
  },
  last: {
    type: 'array',
    allOf: [{ items: ref('B') }, { prefixItems: [number, ref('A')] }],
  },
};
for (const names of [['first'], ['last'], ['first', 'last'], ['last', 'first']])
  add('tuple-and-rest/' + names.join('+'), {
    schema: obj(
      useAll(names, (name) => LISTS[name]),
      {
        $defs: { A: { ...number, default: 1 }, B: { ...number, default: 2 } },
      },
    ),
    initial: useAll(names, () => []),
    steps: names.flatMap((name) => [{ push: [name] }, { push: [name] }]),
  });

const nullable = (properties) => ({ type: ['object', 'null'], properties });
const s = (value) => ({ ...number, default: value });
/** Definitions that recur, each with a default of its own for `s`. */
const RECURSIONS = {
  list: {
    X: obj({ x: number, s: s(1), k: list(ref('X')) }),
    Y: obj({ y: number, s: s(2), k: list(ref('Y')) }),
  },
  nullable: {
    X: nullable({ x: number, s: s(1), k: ref('X') }),
    Y: nullable({ y: number, s: s(2), k: ref('Y') }),
  },
  ring: {
    X: obj({ x: number, s: s(1), k: list(ref('Y')) }),
    Y: obj({ y: number, s: s(2), k: list(ref('X')) }),
  },
};
for (const [kind, $defs] of Object.entries(RECURSIONS))
  for (const names of SETS)
    add(['recursion', kind, names.join('+')].join('/'), {
      schema: obj(
        useAll(names, (name) => USES[name]),
        { $defs: { ...$defs, ...HOLDERS } },
      ),
      initial: useAll(names, () => ({
        o: { k: kind === 'nullable' ? { k: {} } : [{}] },
      })),
    });

for (const form of forms) console.log(JSON.stringify(form));
