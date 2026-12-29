/**
 * Print the forms of the origin `branch-children`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/branch-children.mjs`. A branch that nothing chooses gives only the children
 * that the types of its own declarations allow: `properties` where all of them allow an object, positions where they allow a
 * list. Every combination of the axes is here.
 *
 * keyword   `oneOf` or `anyOf`
 * barred    how the branch comes to its type: written, by a reference, by an `allOf` piece, by a group inside it, by a piece
 *           that a condition chooses, or by a piece inside a group inside it
 * type      `null`, a number, a text, or the other container
 * place     where the field stands: at the root, in a row, or in an object of a definition two places use
 */
const N = { type: 'number' };
const O = (properties, more) => ({ type: 'object', properties, ...more });
const when = (n, more) => ({ controls: { active: `/a === ${n}` }, ...more });

/** What the barred branch states for the object: a name nobody else has, and one the other branch has as well. */
const inside = {
  properties: { z: { ...N, default: 8 }, x: { ...N, default: 9 } },
};
const BARRED = {
  'its own type': (T) => ({ ...T, ...inside }),
  'a reference': () => ({ $ref: '#/$defs/T', ...inside }),
  'a referenced shape': (T) => ({ ...T, $ref: '#/$defs/S' }),
  'a piece': (T) => ({ ...inside, allOf: [T] }),
  'a piece with the properties': (T) => ({ ...T, allOf: [inside] }),
  'a group inside': (T) => ({ ...inside, anyOf: [T, T] }),
  'a group with the properties': (T) => ({ ...T, anyOf: [inside, {}] }),
  'a chosen piece': (T) => ({ ...inside, allOf: [when(1, T)] }),
  'a chosen piece with the properties': (T) => ({
    ...T,
    allOf: [when(1, inside)],
  }),
  'a chosen piece inside a group': (T) => ({
    ...inside,
    anyOf: [{ allOf: [when(1, T)] }, T],
  }),
  'a chosen piece of a piece': (T) => ({
    ...inside,
    allOf: [{ allOf: [when(1, T)] }],
  }),
  'nothing that bars it': () => inside,
};
const TYPES = { null: { type: 'null' }, number: N, text: { type: 'string' } };
const PLACES = {
  'at the root': (p) => [{ p }, (v) => ({ p: v }), ['p']],
  'in a row': (p) => [
    { rows: { type: 'array', items: O({ p }) } },
    (v) => ({ rows: [{ p: v }] }),
    ['rows', 0, 'p'],
  ],
  'in a definition': (p) => [
    { m: { $ref: '#/$defs/M' }, n: { $ref: '#/$defs/M' } },
    (v) => ({ m: { p: v } }),
    ['m', 'p'],
    { M: O({ p }) },
  ],
};
const print = (name, p, place, value, steps, T) => {
  const [properties, hold, at, more] = PLACES[place](p);
  console.log(
    JSON.stringify({
      name: `branch-children/${name}/${place}`,
      schema: {
        ...O({ a: N, ...properties }),
        $defs: { T, S: inside, ...more },
      },
      inject: {},
      initial: { a: 0, ...hold(value) },
      steps: steps(at, hold),
    }),
  );
};
for (const keyword of ['oneOf', 'anyOf'])
  for (const [how, bar] of Object.entries(BARRED))
    for (const [type, T] of Object.entries(TYPES))
      for (const place of Object.keys(PLACES)) {
        const open = O({ x: { ...N, default: 2 } });
        const p = {
          type: ['object', type === 'text' ? 'string' : type],
          [keyword]: [open, bar(T)],
        };
        for (const [held, value] of [
          ['nothing', undefined],
          ['names', { x: 1, z: 3 }],
        ])
          print(
            `${keyword}/${how}/${type}/${held}`,
            p,
            place,
            value,
            (at, hold) => [
              { set: ['a', 1] },
              { set: [at, null] },
              { merge: hold({ x: 4, z: 6 }) },
              { set: ['a', 0] },
            ],
            T,
          );
      }
/** A setting that a chosen piece of the barred branch gives the field itself stays, whatever the branch allows. */
for (const keyword of ['oneOf', 'anyOf'])
  for (const place of Object.keys(PLACES))
    print(
      `${keyword}/a setting for the field`,
      {
        [keyword]: [
          O({ x: { ...N, default: 2 } }),
          {
            type: 'null',
            properties: { z: N },
            allOf: [when(1, { default: null })],
          },
        ],
      },
      place,
      undefined,
      (at, hold) => [
        { set: ['a', 1] },
        { delete: [at] },
        { merge: hold({ z: 4 }) },
      ],
      N,
    );
/** Positions of a list, which a branch that allows no list does not give. */
for (const keyword of ['oneOf', 'anyOf'])
  for (const [how, bar] of Object.entries({
    'rest rows': (T) => ({ ...T, items: { ...N, default: 5 } }),
    'first rows': (T) => ({
      ...T,
      prefixItems: [{ type: 'string' }, { ...N, default: 5 }],
    }),
    'a chosen piece': (T) => ({
      prefixItems: [{ type: 'string' }],
      allOf: [when(1, T)],
    }),
  }))
    for (const [type, T] of Object.entries(TYPES))
      for (const place of Object.keys(PLACES))
        print(
          `${keyword}/positions/${how}/${type}`,
          {
            type: ['array', type === 'text' ? 'string' : type],
            [keyword]: [{ type: 'array', items: { ...N, default: 3 } }, bar(T)],
          },
          place,
          [7],
          (at) => [{ set: ['a', 1] }, { push: [at] }, { set: ['a', 0] }],
          T,
        );
/**
 * What the branch gives is there before any condition is decided, so a condition that reads a text there at the load reads a
 * number. A branch that a condition or a tag chooses beside the open one leaves the open one as it is.
 */
const first = O({ x: { ...N, default: 2 } });
const BESIDE = {
  'read by a condition': (how, T) => [
    [first, BARRED[how](T)],
    { q: { ...N, default: 5, controls: { active: '/p/z === 3' } } },
  ],
  'beside a chosen branch': (how, T) => [
    [
      first,
      BARRED[how](T),
      when(1, { properties: { w: { ...N, default: 4 } } }),
    ],
    {},
  ],
  'without an open branch of its own': (how, T) => [
    [BARRED[how](T), when(1, first)],
    {},
  ],
};
for (const [beside, build] of Object.entries(BESIDE))
  for (const keyword of ['oneOf', 'anyOf'])
    for (const how of Object.keys(BARRED))
      for (const a of [0, 1]) {
        const [branches, more] = build(how, TYPES.null);
        console.log(
          JSON.stringify({
            name: `branch-children/${beside}/${keyword}/${how}/${a}`,
            schema: {
              ...O({
                a: N,
                p: { type: ['object', 'null'], [keyword]: branches },
                ...more,
              }),
              $defs: { T: TYPES.null, S: inside },
            },
            inject: {},
            initial: { a, p: { z: '3' } },
            steps: [
              { set: ['a', 1 - a] },
              { set: [['p'], null] },
              { merge: { p: { z: '3', x: 1 } } },
              { set: ['a', a] },
            ],
          }),
        );
      }

/**
 * What the first reading sees leaves a trace: a condition that holds then alone gives `q` the default 5, which stays when the
 * other piece shows `q`. Text that the branch reads as a number is a number there, though its piece is chosen at once.
 */
const q = (d) => ({ properties: { q: { ...N, default: d } } });
for (const test of ["=== '3'", '=== 3', "!== '3'", '!== 3'])
  for (const a of [0, 1])
    for (const how of [
      'a chosen piece',
      'a chosen piece of a piece',
      'nothing that bars it',
    ])
      console.log(
        JSON.stringify({
          name: `branch-children/the first reading/${test}/${how}/${a}`,
          schema: O(
            {
              a: N,
              k: N,
              p: {
                type: ['object', 'null'],
                anyOf: [
                  O({ x: N }),
                  { ...BARRED[how](TYPES.null), properties: { z: N } },
                ],
              },
            },
            {
              allOf: [
                { controls: { active: `/p/z ${test}` }, ...q(5) },
                { controls: { active: '/k === 1' }, ...q(6) },
              ],
            },
          ),
          inject: {},
          initial: { a, k: 0, p: { z: '3' } },
          steps: [{ set: ['k', 1] }],
        }),
      );

/**
 * How conditions choose the piece that bars the branch: two of them one inside the other, two pieces, and a condition
 * that reads the very name it takes away, which does not settle where the name turns the condition on. `b` decides beside `a`, and the value of `z` is changed
 * between, so a branch that gives its names in another way than before shows whether the field went on.
 */
const NULL = TYPES.null;
const reads = (path, value, more) => ({
  controls: { active: `${path} === ${value}` },
  ...more,
});
const b = (n, more) => reads('/b', n, more);
const CHOICES = {
  'one condition inside another': { allOf: [when(1, { allOf: [b(1, NULL)] })] },
  'one piece of two inside a piece': {
    allOf: [when(1, { allOf: [NULL, b(1, NULL)] })],
  },
  'two pieces': { allOf: [when(1, NULL), b(1, NULL)] },
  'two pieces in a group': {
    anyOf: [{ allOf: [when(1, NULL)] }, { allOf: [b(1, NULL)] }],
  },
  'a group inside a chosen piece': {
    allOf: [when(1, { anyOf: [NULL, { allOf: [b(1, NULL)] }] })],
  },
  'a type that both take': {
    allOf: [when(1, { type: ['object', 'null'] }), b(1, NULL)],
  },
  'a condition on the name it bars': { allOf: [reads('./z', 3, NULL)] },
  'a condition on the name beside it': { allOf: [reads('./x', 3, NULL)] },
  'the condition of the names as well': {
    allOf: [when(1, { ...inside }), b(1, NULL)],
  },
};
for (const [how, more] of Object.entries(CHOICES))
  for (const place of Object.keys(PLACES)) {
    const p = {
      type: ['object', 'null'],
      anyOf: [O({ x: { ...N, default: 2 } }), { ...inside, ...more }],
    };
    const [properties, hold, , defs] = PLACES[place](p);
    for (const [held, value] of [
      ['nothing', {}],
      ['names', { x: 1, z: 5 }],
    ])
      for (const [order, steps] of [
        [
          'a first',
          [
            ['a', 1],
            ['b', 1],
            ['a', 0],
            ['b', 0],
          ],
        ],
        [
          'b first',
          [
            ['b', 1],
            ['a', 1],
            ['b', 0],
            ['a', 0],
          ],
        ],
      ])
        console.log(
          JSON.stringify({
            name: `branch-children/chosen/${how}/${place}/${held}/${order}`,
            schema: {
              ...O({ a: N, b: N, ...properties }),
              $defs: { ...defs },
            },
            inject: {},
            initial: { a: 0, b: 0, ...hold(value) },
            steps: [
              { merge: hold({ z: 4 }) },
              { set: steps[0] },
              { merge: hold({ z: 3 }) },
              { set: steps[1] },
              { set: steps[2] },
              { merge: hold({ z: 7 }) },
              { set: steps[3] },
            ],
          }),
        );
  }

/**
 * The name that the branch gives refers to a definition, so the definition has to learn from its place whether it applies and
 * what the first reading sees of it. `ways` tells what else brings the name: nothing, a chosen piece, a second branch, or a
 * shape of its own, beside which the name shows while the definition does not apply.
 */
const Z = { $ref: '#/$defs/Z' };
const gives = { properties: { z: Z } };
const barring = { ...gives, allOf: [when(1, NULL)] };
const X = O({ x: N });
const shape = { properties: { z: O({ m: N }) } };
const WAYS = {
  'the branch alone': { anyOf: [X, barring] },
  'a chosen piece': { anyOf: [X, barring], allOf: [b(1, gives)] },
  'a second branch': {
    anyOf: [barring, { ...gives, allOf: [b(1, NULL)] }],
  },
  'a chosen piece of the branch': {
    anyOf: [X, { ...gives, allOf: [when(1, NULL), b(1, gives)] }],
  },
  'an own condition': {
    anyOf: [X, barring],
    properties: { z: { controls: { active: '/b !== 1' } } },
  },
  'a shape': { anyOf: [X, barring], ...shape },
  'a shape and a chosen piece': {
    anyOf: [X, barring],
    ...shape,
    allOf: [b(1, gives)],
  },
  'a shape in a chosen piece': { anyOf: [X, barring], allOf: [b(1, shape)] },
  'a shape in the other branch': {
    anyOf: [O({ x: N, ...shape.properties }), barring],
  },
};
const again = { n: { ...Z, controls: { active: '../k === 9' } } };
const DEFINITIONS = {
  'an object': O({ k: N }),
  'an object with a piece': O({}, { allOf: [{ properties: { k: N } }] }),
  'a recursion': O({ k: N, ...again }),
  'a recursion with a piece': O(again, { allOf: [{ properties: { k: N } }] }),
  'a recursion with a branch': O(again, { anyOf: [{ properties: { k: N } }] }),
};
for (const test of ['=== 3', '!== 3'])
  for (const a of [0, 1])
    for (const second of [0, 1])
      for (const [ways, more] of Object.entries(WAYS))
        for (const [definition, target] of Object.entries(DEFINITIONS))
          console.log(
            JSON.stringify({
              name: `branch-children/a definition/${ways}/${definition}/${test}/${a}${second}`,
              schema: {
                ...O(
                  {
                    a: N,
                    b: N,
                    k: N,
                    p: { type: ['object', 'null'], ...more },
                  },
                  {
                    allOf: [
                      { controls: { active: `/p/z/k ${test}` }, ...q(5) },
                      { controls: { active: '/k === 1' }, ...q(6) },
                    ],
                  },
                ),
                $defs: { Z: target },
              },
              inject: {},
              initial: { a, b: second, k: 0, p: { z: { k: '3' } } },
              steps: [
                { set: ['k', 1] },
                { set: ['a', 1 - a] },
                { merge: { p: { z: { k: '4' } } } },
                { set: ['b', 1 - second] },
                { set: ['a', a] },
              ],
            }),
          );
