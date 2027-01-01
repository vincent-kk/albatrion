/**
 * Print the forms of the origin `handler-originals`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/handler-originals.mjs`. They are written by hand. A handler gives, clears or
 * edits an object or a list while conditions hide fields in it, turn its type or declare its rows, and later steps show
 * what the hidden fields kept. `handler-conditions.mjs` enumerates the shapes these leave out.
 */
const number = { type: 'number' };
const object = (properties, more) => ({ type: 'object', properties, ...more });
const list = (items, more) => ({ type: 'array', items, ...more });
const active = (condition) => ({ controls: { active: condition } });
/** A number that shows while the condition holds. */
const when = (condition) => ({ ...number, ...active(condition) });
const piece = (condition, properties) => ({ ...active(condition), properties });
const print = (name, form) =>
  console.log(JSON.stringify({ name: 'handler-originals/' + name, ...form }));

print('order/piece-names-first/off', {
  schema: object(
    { on: number, t: number, o: { type: 'object' } },
    {
      allOf: [
        piece('/on === 1', { o: object({ f: number }) }),
        {
          properties: {
            o: { $ref: '#/$defs/T', properties: { w: number, f: number } },
          },
        },
      ],
      $defs: { T: object({ y: number, e: number }) },
    },
  ),
  inject: {
    '#/$defs/T/properties/e': [{ write: { '/t': 2 } }],
    '#/allOf/1/properties/o/properties/f': [{ write: { '/t': 1 } }],
  },
  initial: { on: 0, o: { e: 1, f: 1 } },
  steps: [{ merge: { o: { e: 5, f: 5 } } }, { merge: { o: { e: 6, f: 6 } } }],
});
print('order/piece-names-first/on', {
  schema: object(
    { on: number, t: number, o: { type: 'object' } },
    {
      allOf: [
        piece('/on === 1', { o: object({ f: number }) }),
        {
          properties: {
            o: { $ref: '#/$defs/T', properties: { w: number, f: number } },
          },
        },
      ],
      $defs: { T: object({ y: number, e: number }) },
    },
  ),
  inject: {
    '#/$defs/T/properties/e': [{ write: { '/t': 2 } }],
    '#/allOf/1/properties/o/properties/f': [{ write: { '/t': 1 } }],
  },
  initial: { on: 1, o: { e: 1, f: 1 } },
  steps: [
    { merge: { o: { e: 5, f: 5 } } },
    { set: ['on', 0] },
    { merge: { o: { e: 6, f: 6 } } },
  ],
});
print('unconditional/piece/field', {
  schema: object(
    { on: number, a: number, x: number },
    { allOf: [{ properties: { x: number } }] },
  ),
  inject: {
    '#/allOf/0/properties/x': [
      { when: 3, write: { '/a': 5 } },
      { when: '', write: { '/a': 6 } },
    ],
  },
  initial: { a: 0, x: 3 },
  steps: [
    { set: ['a', 0] },
    { set: ['x', 4] },
    { set: ['x', 3] },
    { set: ['a', 0] },
    { overwrite: { a: 1, x: 3 } },
    { merge: { x: 4 } },
    { merge: { x: 3 } },
  ],
});
print('unconditional/piece/row', {
  schema: object(
    { on: number, a: number, x: list(number) },
    { allOf: [{ properties: { x: list(number) } }] },
  ),
  inject: {
    '#/allOf/0/properties/x/items': [
      { when: 3, write: { '/a': 5 } },
      { when: '', write: { '/a': 6 } },
    ],
  },
  initial: { a: 0, x: [3, 4] },
  steps: [
    { set: ['a', 0] },
    { set: [['x', 0], 4] },
    { set: [['x', 0], 3] },
    { set: ['a', 0] },
    { push: ['x', 3] },
    { remove: ['x', 0] },
    { overwrite: { a: 1, x: [3] } },
  ],
});
print('unconditional/both/field', {
  schema: object(
    { on: number, a: number, x: number },
    { allOf: [{ properties: { x: number } }] },
  ),
  inject: {
    '#/properties/x': [{ write: { '/a': 9 } }],
    '#/allOf/0/properties/x': [
      { when: 3, write: { '/a': 5 } },
      { when: '', write: { '/a': 6 } },
    ],
  },
  initial: { a: 0, x: 3 },
  steps: [
    { set: ['a', 0] },
    { set: ['x', 4] },
    { set: ['x', 3] },
    { set: ['a', 0] },
    { overwrite: { a: 1, x: 3 } },
    { merge: { x: 4 } },
    { merge: { x: 3 } },
  ],
});
print('unconditional/both/row', {
  schema: object(
    { on: number, a: number, x: list(number) },
    { allOf: [{ properties: { x: list(number) } }] },
  ),
  inject: {
    '#/properties/x/items': [{ write: { '/a': 9 } }],
    '#/allOf/0/properties/x/items': [
      { when: 3, write: { '/a': 5 } },
      { when: '', write: { '/a': 6 } },
    ],
  },
  initial: { a: 0, x: [3, 4] },
  steps: [
    { set: ['a', 0] },
    { set: [['x', 0], 4] },
    { set: [['x', 0], 3] },
    { set: ['a', 0] },
    { push: ['x', 3] },
    { remove: ['x', 0] },
    { overwrite: { a: 1, x: [3] } },
  ],
});
print('unconditional/target/field', {
  schema: object(
    { on: number, a: number },
    {
      allOf: [{ $ref: '#/$defs/P' }, { properties: { x: { title: 't' } } }],
      $defs: { P: object({ x: number }) },
    },
  ),
  inject: {
    '#/$defs/P/properties/x': [
      { when: 3, write: { '/a': 5 } },
      { when: '', write: { '/a': 6 } },
    ],
  },
  initial: { a: 0, x: 3 },
  steps: [
    { set: ['a', 0] },
    { set: ['x', 4] },
    { set: ['x', 3] },
    { set: ['a', 0] },
    { overwrite: { a: 1, x: 3 } },
    { merge: { x: 4 } },
    { merge: { x: 3 } },
  ],
});
print('unconditional/target/row', {
  schema: object(
    { on: number, a: number },
    {
      allOf: [{ $ref: '#/$defs/P' }, { properties: { x: { title: 't' } } }],
      $defs: { P: object({ x: list(number) }) },
    },
  ),
  inject: {
    '#/$defs/P/properties/x/items': [
      { when: 3, write: { '/a': 5 } },
      { when: '', write: { '/a': 6 } },
    ],
  },
  initial: { a: 0, x: [3, 4] },
  steps: [
    { set: ['a', 0] },
    { set: [['x', 0], 4] },
    { set: [['x', 0], 3] },
    { set: ['a', 0] },
    { push: ['x', 3] },
    { remove: ['x', 0] },
    { overwrite: { a: 1, x: [3] } },
  ],
});
print('unconditional/ref-place/field', {
  schema: object(
    { on: number, a: number, x: { $ref: '#/$defs/X' } },
    { allOf: [{ properties: { x: number } }], $defs: { X: number } },
  ),
  inject: {
    '#/$defs/X': [{ write: { '/a': 9 } }],
    '#/allOf/0/properties/x': [
      { when: 3, write: { '/a': 5 } },
      { when: '', write: { '/a': 6 } },
    ],
  },
  initial: { a: 0, x: 3 },
  steps: [
    { set: ['a', 0] },
    { set: ['x', 4] },
    { set: ['x', 3] },
    { set: ['a', 0] },
    { overwrite: { a: 1, x: 3 } },
    { merge: { x: 4 } },
    { merge: { x: 3 } },
  ],
});
print('unconditional/ref-place/row', {
  schema: object(
    { on: number, a: number, x: { $ref: '#/$defs/X' } },
    {
      allOf: [{ properties: { x: list(number) } }],
      $defs: { X: list(number) },
    },
  ),
  inject: {
    '#/$defs/X/items': [{ write: { '/a': 9 } }],
    '#/allOf/0/properties/x/items': [
      { when: 3, write: { '/a': 5 } },
      { when: '', write: { '/a': 6 } },
    ],
  },
  initial: { a: 0, x: [3, 4] },
  steps: [
    { set: ['a', 0] },
    { set: [['x', 0], 4] },
    { set: [['x', 0], 3] },
    { set: ['a', 0] },
    { push: ['x', 3] },
    { remove: ['x', 0] },
    { overwrite: { a: 1, x: [3] } },
  ],
});
print('unconditional/piece/object', {
  schema: object(
    { on: number, a: number, x: object({ q: number }) },
    { allOf: [{ properties: { x: object({ q: number }) } }] },
  ),
  inject: {
    '#/allOf/0/properties/x/properties/q': [
      { when: 3, write: { '/a': 5 } },
      { when: '', write: { '/a': 6 } },
    ],
  },
  initial: { a: 0, x: { q: 3 } },
  steps: [
    { set: ['a', 0] },
    { set: [['x', 'q'], 4] },
    { set: [['x', 'q'], 3] },
    { merge: { x: { q: 4 } } },
    { merge: { a: 0, x: { q: 3 } } },
    { overwrite: { a: 1, x: {} } },
    { overwrite: { a: 1, x: { q: 3 } } },
  ],
});
print('unconditional/both/object', {
  schema: object(
    { on: number, a: number, x: object({ q: number }) },
    { allOf: [{ properties: { x: object({ q: number }) } }] },
  ),
  inject: {
    '#/properties/x/properties/q': [{ write: { '/a': 9 } }],
    '#/allOf/0/properties/x/properties/q': [
      { when: 3, write: { '/a': 5 } },
      { when: '', write: { '/a': 6 } },
    ],
  },
  initial: { a: 0, x: { q: 3 } },
  steps: [
    { set: ['a', 0] },
    { set: [['x', 'q'], 4] },
    { set: [['x', 'q'], 3] },
    { merge: { x: { q: 4 } } },
    { merge: { a: 0, x: { q: 3 } } },
    { overwrite: { a: 1, x: {} } },
    { overwrite: { a: 1, x: { q: 3 } } },
  ],
});
print('unconditional/target/object', {
  schema: object(
    { on: number, a: number },
    {
      allOf: [{ $ref: '#/$defs/P' }, { properties: { x: { title: 't' } } }],
      $defs: { P: object({ x: object({ q: number }) }) },
    },
  ),
  inject: {
    '#/$defs/P/properties/x/properties/q': [
      { when: 3, write: { '/a': 5 } },
      { when: '', write: { '/a': 6 } },
    ],
  },
  initial: { a: 0, x: { q: 3 } },
  steps: [
    { set: ['a', 0] },
    { set: [['x', 'q'], 4] },
    { set: [['x', 'q'], 3] },
    { merge: { x: { q: 4 } } },
    { merge: { a: 0, x: { q: 3 } } },
    { overwrite: { a: 1, x: {} } },
    { overwrite: { a: 1, x: { q: 3 } } },
  ],
});
print('unconditional/ref-place/object', {
  schema: object(
    { on: number, a: number, x: { $ref: '#/$defs/X' } },
    {
      allOf: [{ properties: { x: object({ q: number }) } }],
      $defs: { X: object({ q: number }) },
    },
  ),
  inject: {
    '#/$defs/X/properties/q': [{ write: { '/a': 9 } }],
    '#/allOf/0/properties/x/properties/q': [
      { when: 3, write: { '/a': 5 } },
      { when: '', write: { '/a': 6 } },
    ],
  },
  initial: { a: 0, x: { q: 3 } },
  steps: [
    { set: ['a', 0] },
    { set: [['x', 'q'], 4] },
    { set: [['x', 'q'], 3] },
    { merge: { x: { q: 4 } } },
    { merge: { a: 0, x: { q: 3 } } },
    { overwrite: { a: 1, x: {} } },
    { overwrite: { a: 1, x: { q: 3 } } },
  ],
});
print('names/whole-over-object', {
  schema: object({
    go: number,
    b: { type: 'object', allOf: [piece('./p === 2', { u: number })] },
  }),
  inject: {
    '#/properties/go': [{ when: 1, write: { '/b': { give: { p: 2, u: 0 } } } }],
  },
  initial: { b: { q: 1 } },
  steps: [{ set: ['go', 1] }],
});
print('held/returning-row', {
  schema: object({
    on: number,
    k: number,
    b: object(
      { l: list(object({ p: number }), { ...active('/on === 1') }) },
      {
        allOf: [
          piece('/k === 1', {
            l: { items: { properties: { s: { type: 'number', default: 7 } } } },
          }),
        ],
      },
    ),
  }),
  inject: {
    '#/properties/on': [
      { when: 1, write: { '/b': { give: { l: [{ z: 1 }] } } } },
    ],
  },
  initial: { on: 1, k: 1, b: { l: [{ p: 1, r: 0 }] } },
  steps: [{ merge: { on: 2, k: 0 } }, { merge: { on: 1 } }],
});
print('held/piece-with-input', {
  schema: object(
    { g: number, p: object({ c: number }, { ...active('/g === 1') }) },
    { allOf: [piece('/g === 1', { p: { properties: { v: number } } })] },
  ),
  inject: {},
  initial: { g: 0, p: { c: 1 } },
  steps: [
    { merge: { g: 1, p: { c: 2, v: 4 } } },
    { set: ['g', 0] },
    { set: ['g', 1] },
  ],
});
print('held/piece-with-input-handler', {
  schema: object(
    {
      g: number,
      h: number,
      p: object({ c: number }, { ...active('/g === 1') }),
    },
    { allOf: [piece('/g === 1', { p: { properties: { v: number } } })] },
  ),
  inject: { '#/properties/h': [{ when: 1, write: { '/g': 1 } }] },
  initial: { g: 0, p: { c: 1 } },
  steps: [
    { merge: { g: 1, p: { c: 2, v: 4 } } },
    { set: ['g', 0] },
    { set: ['g', 1] },
  ],
});
print('held/key-whose-field-appeared', {
  schema: object({
    on: number,
    m: number,
    go: number,
    k: number,
    b: object({ h: when('/m === 1'), a: number }, { ...active('/on === 1') }),
  }),
  inject: {
    '#/properties/go': [{ when: 1, write: { '/m': 1, '/k': 1 } }],
    '#/properties/k': [{ when: 1, write: { '/b': { give: { v: 1, h: 5 } } } }],
  },
  initial: { on: 0, m: 0 },
  steps: [
    { overwrite: { on: 1, m: 0, b: { h: 0, a: 1 } } },
    { set: ['on', 0] },
    { overwrite: { on: 1, m: 0, go: 1, b: { h: 0, a: 1 } } },
    { set: ['m', 0] },
    { set: ['m', 1] },
  ],
});
print('held/key-whose-field-appeared-2', {
  schema: object({
    on: number,
    m: number,
    go: number,
    k: number,
    b: object({ h: when('/m === 1'), a: number }, { ...active('/on === 1') }),
  }),
  inject: {
    '#/properties/go': [{ when: 1, write: { '/m': 1, '/k': 1 } }],
    '#/properties/k': [{ when: 1, write: { '/b': { give: { v: 1, h: 5 } } } }],
  },
  initial: { on: 0, b: { a: 2 } },
  steps: [
    { merge: { on: 1, go: 1, b: { h: 0, a: 1 } } },
    { set: ['m', 0] },
    { set: ['m', 1] },
  ],
});
print('held/hidden-name-of-a-held-object', {
  schema: object({
    on: number,
    m: number,
    b: object({ h: when('/m === 1'), a: number }, { ...active('/on === 1') }),
  }),
  inject: {
    '#/properties/on': [
      { when: 1, write: { '/b': { give: { a: 2, h: 5, z: 6 } } } },
    ],
  },
  initial: { on: 0 },
  steps: [{ overwrite: { on: 1, b: { a: 1 } } }, { set: ['m', 1] }],
});
print('held/hidden-name-of-a-kept-object', {
  schema: object({
    on: number,
    m: number,
    b: object({ h: when('/m === 1'), a: number }, { ...active('/on === 1') }),
  }),
  inject: {
    '#/properties/on': [
      { when: 1, write: { '/b': { give: { a: 2, h: 5, z: 6 } } } },
    ],
  },
  initial: { on: 0, b: { a: 1 } },
  steps: [{ set: ['on', 1] }, { set: ['m', 1] }],
});
print('held2/one', {
  schema: object({
    on: number,
    m: number,
    go: number,
    k: number,
    b: object({ h: when('/m === 1'), a: number }, { ...active('/on === 1') }),
  }),
  inject: {
    '#/properties/on': [{ when: 1, write: { '/b': { give: { v: 1 } } } }],
  },
  initial: { on: 0, b: { a: 2 } },
  steps: [{ overwrite: { on: 1, b: { h: 0 } } }],
});
print('held2/two', {
  schema: object({
    on: number,
    m: number,
    go: number,
    k: number,
    b: object({ h: when('/m === 1'), a: number }, { ...active('/on === 1') }),
  }),
  inject: {
    '#/properties/on': [
      { when: 1, write: { '/b': { give: { a: 2, h: 5, z: 6 } } } },
    ],
  },
  initial: { on: 0, b: { a: 2 } },
  steps: [{ overwrite: { on: 1, b: { a: 1 } } }],
});
print('held2/three', {
  schema: object({
    on: number,
    m: number,
    go: number,
    k: number,
    b: object({ h: when('/m === 1'), a: number }, { ...active('/on === 1') }),
  }),
  inject: {
    '#/properties/go': [{ when: 1, write: { '/m': 1, '/k': 1 } }],
    '#/properties/k': [{ when: 1, write: { '/b': { give: { v: 1, h: 5 } } } }],
  },
  initial: { on: 0, b: { a: 2 } },
  steps: [{ overwrite: { on: 1, go: 1, b: { h: 0, a: 1 } } }],
});
print('input/piece', {
  schema: object(
    { g: number, p: object({ c: number }, { ...active('/g === 1') }) },
    { allOf: [piece('/g === 1', { p: { properties: { v: number } } })] },
  ),
  inject: {},
  initial: { g: 0, p: { c: 1 } },
  steps: [
    { overwrite: { g: 1, p: { c: 2, v: 4, w: 5 } } },
    { overwrite: { g: 0 } },
    { set: ['g', 1] },
  ],
});
print('input/piece below', {
  schema: object(
    {
      g: number,
      p: object(
        { q: object({ c: number }, { ...active('/g === 1') }) },
        { ...active('/g === 1') },
      ),
    },
    {
      allOf: [
        piece('/g === 1', {
          p: { properties: { q: { properties: { v: number } } } },
        }),
      ],
    },
  ),
  inject: {},
  initial: { g: 0, p: { q: { c: 1 } } },
  steps: [
    { overwrite: { g: 1, p: { q: { c: 2, v: 4, w: 5 } } } },
    { overwrite: { g: 0 } },
    { set: ['g', 1] },
  ],
});
print('input/conflict', {
  schema: object(
    {
      g: number,
      k: number,
      p: object({ c: number }, { ...active('/g === 1') }),
    },
    { allOf: [piece('/k === 1', { p: number })] },
  ),
  inject: {},
  initial: { g: 0, k: 0, p: { c: 1 } },
  steps: [{ overwrite: { g: 1, k: 1, p: { c: 2, w: 5 } } }, { set: ['k', 0] }],
});
print('input/conflict from nothing', {
  schema: object(
    {
      g: number,
      k: number,
      p: object({ c: number }, { ...active('/g === 1') }),
    },
    { allOf: [piece('/k === 1', { p: number })] },
  ),
  inject: {},
  initial: { g: 0, k: 0 },
  steps: [{ overwrite: { g: 1, k: 1, p: { c: 2, w: 5 } } }, { set: ['k', 0] }],
});
print('input/conflict and piece', {
  schema: object(
    {
      g: number,
      k: number,
      p: object({ c: number }, { ...active('/g === 1') }),
    },
    {
      allOf: [
        piece('/k === 1', { p: number }),
        piece('/k === 0', { p: { properties: { v: number } } }),
      ],
    },
  ),
  inject: {},
  initial: { g: 0, k: 0, p: { c: 1 } },
  steps: [
    { overwrite: { g: 1, k: 1, p: { c: 2, v: 3, w: 5 } } },
    { set: ['k', 0] },
  ],
});
print('other/name of a piece below another type', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: number }),
        piece('/on === 1', { c: object({ q: number }) }),
        piece('/k === 1', { c: { properties: { u: number } } }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/c': { give: { q: 1, u: 2, z: 3 } } } },
    ],
  },
  initial: { on: 0 },
  steps: [
    { set: ['s', 1] },
    { set: ['on', 1] },
    { set: ['k', 1] },
    { set: ['k', 0] },
  ],
});
print('other/and its piece with the type', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: number }),
        piece('/on === 1', { c: object({ q: number }) }),
        piece('/k === 1', { c: { properties: { u: number } } }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/c': { give: { q: 1, u: 2, z: 3 } } } },
    ],
  },
  initial: { on: 0 },
  steps: [{ set: ['s', 1] }, { merge: { on: 1, k: 1 } }, { set: ['k', 0] }],
});
print('other/type and piece in the wave', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: number }),
        piece('/on === 1', { c: object({ q: number }) }),
        piece('/k === 1', { c: { properties: { u: number } } }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      {
        when: 1,
        write: { '/c': { give: { q: 1, u: 2, z: 3 } }, '/on': 1, '/k': 1 },
      },
    ],
  },
  initial: { on: 0 },
  steps: [{ set: ['s', 1] }, { set: ['k', 0] }],
});
print('other/over an object that hides', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: number }),
        piece('/on === 1', { c: object({ q: number }) }),
        piece('/k === 1', { c: { properties: { u: number } } }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/c': { give: { q: 1, u: 2, z: 3 } } } },
    ],
  },
  initial: { on: 1, k: 1, c: { q: 7, u: 8 } },
  steps: [
    { merge: { on: 0, k: 0 } },
    { set: ['s', 1] },
    { merge: { on: 1, k: 1 } },
  ],
});
print('flip/object as the type turns', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: number }),
        piece('/on === 1', { c: object({ q: number }) }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/c': { give: { q: 1, z: 3 } }, '/on': 1 } },
    ],
  },
  initial: { on: 0 },
  steps: [{ set: ['s', 1] }, { set: ['on', 0] }, { set: ['on', 1] }],
});
print('flip/object as the type turns, over a number', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: number }),
        piece('/on === 1', { c: object({ q: number }) }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/c': { give: { q: 1, z: 3 } }, '/on': 1 } },
    ],
  },
  initial: { on: 0, c: 5 },
  steps: [{ set: ['s', 1] }, { set: ['on', 0] }, { set: ['on', 1] }],
});
print('flip/object as the type turns, over an original', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: number }),
        piece('/on === 1', { c: object({ q: number }) }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/c': { give: { q: 1, z: 3 } }, '/on': 1 } },
    ],
  },
  initial: { on: 1, c: { q: 7 } },
  steps: [
    { set: ['on', 0] },
    { set: ['s', 1] },
    { set: ['on', 0] },
    { set: ['on', 1] },
  ],
});
print('flip/path as the type turns', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: number }),
        piece('/on === 1', { c: object({ q: number }) }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/c/q': 1, '/c/z': 3, '/on': 1 } }],
  },
  initial: { on: 0 },
  steps: [{ set: ['s', 1] }, { set: ['on', 0] }, { set: ['on', 1] }],
});
print('flip/path as the type turns, over an original', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: number }),
        piece('/on === 1', { c: object({ q: number }) }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/c/q': 1, '/c/z': 3, '/on': 1 } }],
  },
  initial: { on: 1, c: { q: 7 } },
  steps: [
    { set: ['on', 0] },
    { set: ['s', 1] },
    { set: ['on', 0] },
    { set: ['on', 1] },
  ],
});
print('flip/object as the conflict ends', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/k !== 1', { c: number }),
        { properties: { c: object({ q: number }) } },
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/c': { give: { q: 1, z: 3 } }, '/k': 1 } },
    ],
  },
  initial: { k: 0 },
  steps: [{ set: ['s', 1] }, { set: ['k', 0] }, { set: ['k', 1] }],
});
print('flip/object as the conflict ends, over an original', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/k !== 1', { c: number }),
        { properties: { c: object({ q: number }) } },
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/c': { give: { q: 1, z: 3 } }, '/k': 1 } },
    ],
  },
  initial: { k: 1, c: { q: 7 } },
  steps: [
    { set: ['k', 0] },
    { set: ['s', 1] },
    { set: ['k', 0] },
    { set: ['k', 1] },
  ],
});
print('flip/object in the conflict', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/k !== 1', { c: number }),
        { properties: { c: object({ q: number }) } },
      ],
    },
  ),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/c': { give: { q: 1, z: 3 } } } }],
  },
  initial: { k: 0 },
  steps: [{ set: ['s', 1] }, { set: ['k', 1] }],
});
print('flip/object in the conflict, over an original', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/k !== 1', { c: number }),
        { properties: { c: object({ q: number }) } },
      ],
    },
  ),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/c': { give: { q: 1, z: 3 } } } }],
  },
  initial: { k: 1, c: { q: 7 } },
  steps: [{ set: ['k', 0] }, { set: ['s', 1] }, { set: ['k', 1] }],
});
print('flip/path in the conflict', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/k !== 1', { c: number }),
        { properties: { c: object({ q: number }) } },
      ],
    },
  ),
  inject: { '#/properties/s': [{ when: 1, write: { '/c/q': 1, '/c/z': 3 } }] },
  initial: { k: 0 },
  steps: [{ set: ['s', 1] }, { set: ['k', 1] }],
});
print('flip/list as the type turns', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: number }),
        piece('/on === 1', { c: list(number) }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/c': { give: [1, 2] }, '/on': 1 } },
    ],
  },
  initial: { on: 0 },
  steps: [{ set: ['s', 1] }, { set: ['on', 0] }, { set: ['on', 1] }],
});
print('flip/list as the type turns, over an original', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: number }),
        piece('/on === 1', { c: list(number) }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/c': { give: [1, 2] }, '/on': 1 } },
    ],
  },
  initial: { on: 1, c: [7] },
  steps: [
    { set: ['on', 0] },
    { set: ['s', 1] },
    { set: ['on', 0] },
    { set: ['on', 1] },
  ],
});
print('flip/list of objects as the type turns', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: number }),
        piece('/on === 1', { c: list(object({ q: number })) }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/c': { give: [{ q: 1, z: 3 }] }, '/on': 1 } },
    ],
  },
  initial: { on: 0 },
  steps: [{ set: ['s', 1] }, { set: ['on', 0] }, { set: ['on', 1] }],
});
print('flip/object as a list turns to it', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: list(number) }),
        piece('/on === 1', { c: object({ q: number }) }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/c': { give: { q: 1, z: 3 } }, '/on': 1 } },
    ],
  },
  initial: { on: 0, c: [4] },
  steps: [{ set: ['s', 1] }, { set: ['on', 0] }, { set: ['on', 1] }],
});
print('flip/list as an object turns to it', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: object({ q: number }) }),
        piece('/on === 1', { c: list(number) }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/c': { give: [1, 2] }, '/on': 1 } },
    ],
  },
  initial: { on: 0, c: { q: 4 } },
  steps: [{ set: ['s', 1] }, { set: ['on', 0] }, { set: ['on', 1] }],
});
print('flip/object as the type turns in the next wave', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: number }),
        piece('/on === 1', { c: object({ q: number }) }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/c': { give: { q: 1, z: 3 } }, '/k': 1 } },
    ],
    '#/properties/k': [{ when: 1, write: { '/on': 1 } }],
  },
  initial: { on: 0 },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('flip2/number over an object original, turns', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: number }),
        piece('/on === 1', { c: object({ q: number }) }),
      ],
    },
  ),
  inject: { '#/properties/s': [{ when: 1, write: { '/c': 5, '/on': 1 } }] },
  initial: { on: 1, c: { q: 7 } },
  steps: [
    { set: ['on', 0] },
    { set: ['s', 1] },
    { set: ['on', 0] },
    { set: ['on', 1] },
  ],
});
print('flip2/number over an object original', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: number }),
        piece('/on === 1', { c: object({ q: number }) }),
      ],
    },
  ),
  inject: { '#/properties/s': [{ when: 1, write: { '/c': 5 } }] },
  initial: { on: 1, c: { q: 7 } },
  steps: [{ set: ['on', 0] }, { set: ['s', 1] }, { set: ['on', 1] }],
});
print('flip2/cleared over an object original, turns', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: number }),
        piece('/on === 1', { c: object({ q: number }) }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/c': { clear: 1 }, '/on': 1 } }],
  },
  initial: { on: 1, c: { q: 7 } },
  steps: [
    { set: ['on', 0] },
    { set: ['s', 1] },
    { set: ['on', 0] },
    { set: ['on', 1] },
  ],
});
print('flip2/cleared over an object original', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: number }),
        piece('/on === 1', { c: object({ q: number }) }),
      ],
    },
  ),
  inject: { '#/properties/s': [{ when: 1, write: { '/c': { clear: 1 } } }] },
  initial: { on: 1, c: { q: 7 } },
  steps: [{ set: ['on', 0] }, { set: ['s', 1] }, { set: ['on', 1] }],
});
print('flip2/number over a list original, turns', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: number }),
        piece('/on === 1', { c: list(number) }),
      ],
    },
  ),
  inject: { '#/properties/s': [{ when: 1, write: { '/c': 5, '/on': 1 } }] },
  initial: { on: 1, c: [7] },
  steps: [
    { set: ['on', 0] },
    { set: ['s', 1] },
    { set: ['on', 0] },
    { set: ['on', 1] },
  ],
});
print('flip2/cleared over a list original, turns', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: number }),
        piece('/on === 1', { c: list(number) }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/c': { clear: 1 }, '/on': 1 } }],
  },
  initial: { on: 1, c: [7] },
  steps: [
    { set: ['on', 0] },
    { set: ['s', 1] },
    { set: ['on', 0] },
    { set: ['on', 1] },
  ],
});
print('flip2/list, then turns', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: number }),
        piece('/on === 1', { c: list(number) }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/c': { give: [1, 2] } } }],
  },
  initial: { on: 0 },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('flip2/list over a list original, then turns', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: number }),
        piece('/on === 1', { c: list(number) }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/c': { give: [1, 2] } } }],
  },
  initial: { on: 1, c: [7] },
  steps: [{ set: ['on', 0] }, { set: ['s', 1] }, { set: ['on', 1] }],
});
print('flip2/list of objects, then turns', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: number }),
        piece('/on === 1', { c: list(object({ q: number })) }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/c': { give: [{ q: 1, z: 3 }] } } },
    ],
  },
  initial: { on: 0 },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('flip2/row inside, turns', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: number }),
        piece('/on === 1', { c: list(number) }),
      ],
    },
  ),
  inject: { '#/properties/s': [{ when: 1, write: { '/c/0': 8, '/on': 1 } }] },
  initial: { on: 1, c: [7] },
  steps: [
    { set: ['on', 0] },
    { set: ['s', 1] },
    { set: ['on', 0] },
    { set: ['on', 1] },
  ],
});
print('flip2/row of an object inside, turns', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: number }),
        piece('/on === 1', { c: list(object({ q: number })) }),
      ],
    },
  ),
  inject: { '#/properties/s': [{ when: 1, write: { '/c/0/q': 8, '/on': 1 } }] },
  initial: { on: 1, c: [{ q: 7, z: 1 }] },
  steps: [
    { set: ['on', 0] },
    { set: ['s', 1] },
    { set: ['on', 0] },
    { set: ['on', 1] },
  ],
});
print('flip2/row given inside, turns', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: number }),
        piece('/on === 1', { c: list(object({ q: number })) }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/c/0': { give: { q: 8, w: 2 } }, '/on': 1 } },
    ],
  },
  initial: { on: 1, c: [{ q: 7, z: 1 }] },
  steps: [
    { set: ['on', 0] },
    { set: ['s', 1] },
    { set: ['on', 0] },
    { set: ['on', 1] },
  ],
});
print('flip2/list in the conflict that ends', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/k !== 1', { c: number }),
        { properties: { c: list(number) } },
      ],
    },
  ),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/c': { give: [1, 2] }, '/k': 1 } }],
  },
  initial: { k: 0 },
  steps: [{ set: ['s', 1] }, { set: ['k', 0] }, { set: ['k', 1] }],
});
print('flip2/list in the conflict that ends, over an original', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/k !== 1', { c: number }),
        { properties: { c: list(number) } },
      ],
    },
  ),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/c': { give: [1, 2] }, '/k': 1 } }],
  },
  initial: { k: 1, c: [7] },
  steps: [
    { set: ['k', 0] },
    { set: ['s', 1] },
    { set: ['k', 0] },
    { set: ['k', 1] },
  ],
});
print('flip2/object with a hidden field, turns', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: number }),
        piece('/on === 1', { c: object({ q: when('/k === 1'), r: number }) }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/c': { give: { q: 1, r: 2, z: 3 } }, '/on': 1 } },
    ],
  },
  initial: { on: 0 },
  steps: [{ set: ['s', 1] }, { set: ['k', 1] }],
});
print('flip2/object beside null, turns', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: { type: ['number', 'null'] } }),
        piece('/on === 1', {
          c: { type: ['object', 'null'], properties: { q: number } },
        }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/c': { give: { q: 1, z: 3 } }, '/on': 1 } },
    ],
  },
  initial: { on: 0, c: null },
  steps: [{ set: ['s', 1] }, { set: ['on', 0] }, { set: ['on', 1] }],
});
print('flip2/inside a given object, turns', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { b: { properties: { c: number } } }),
        piece('/on === 1', { b: { properties: { c: object({ q: number }) } } }),
        { properties: { b: object({}) } },
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/b': { give: { c: { q: 1, z: 3 } } }, '/on': 1 } },
    ],
  },
  initial: { on: 0 },
  steps: [{ set: ['s', 1] }, { set: ['on', 0] }, { set: ['on', 1] }],
});
print('flip2/inside a given object over an original, turns', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { b: { properties: { c: number } } }),
        piece('/on === 1', { b: { properties: { c: object({ q: number }) } } }),
        { properties: { b: object({}) } },
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/b': { give: { c: { q: 1, z: 3 } } }, '/on': 1 } },
    ],
  },
  initial: { on: 1, b: { c: { q: 7 } } },
  steps: [
    { set: ['on', 0] },
    { set: ['s', 1] },
    { set: ['on', 0] },
    { set: ['on', 1] },
  ],
});
print('flip2/hidden number turns to an object', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: when('/k === 1') }),
        piece('/on === 1', { c: object({ q: number }) }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/c': { give: { q: 1, z: 3 } }, '/on': 1 } },
    ],
  },
  initial: { on: 0, k: 0 },
  steps: [{ set: ['s', 1] }, { set: ['on', 0] }, { set: ['on', 1] }],
});
print('flip3/over an object it could not read', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: number }),
        piece('/on === 1', { c: object({ q: number }) }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/c': { give: { q: 1, z: 3 } }, '/on': 1 } },
    ],
  },
  initial: { on: 0, c: { w: 7 } },
  steps: [{ set: ['s', 1] }, { set: ['on', 0] }, { set: ['on', 1] }],
});
print('flip4/object over an original, turns later', {
  schema: object(
    { on: number, k: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: number }),
        piece('/on === 1', { c: object({ q: number }) }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/c': { give: { q: 1, z: 3 } } } }],
  },
  initial: { on: 1, c: { q: 7 } },
  steps: [{ set: ['on', 0] }, { set: ['s', 1] }, { set: ['on', 1] }],
});
print('conf/from nothing', {
  schema: object(
    { on: number, t: number, s: number, c: object({ q: number }) },
    { allOf: [piece('/on === 1', { c: number })] },
  ),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/c': { give: { q: 1, z: 3 } } } }],
  },
  initial: { on: 0 },
  steps: [{ set: ['on', 1] }, { set: ['s', 1] }, { set: ['on', 0] }],
});
print('conf/over an object', {
  schema: object(
    { on: number, t: number, s: number, c: object({ q: number }) },
    { allOf: [piece('/on === 1', { c: number })] },
  ),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/c': { give: { q: 1, z: 3 } } } }],
  },
  initial: { on: 0, c: { q: 7 } },
  steps: [{ set: ['on', 1] }, { set: ['s', 1] }, { set: ['on', 0] }],
});
print('conf/cleared', {
  schema: object(
    { on: number, t: number, s: number, c: object({ q: number }) },
    { allOf: [piece('/on === 1', { c: number })] },
  ),
  inject: { '#/properties/s': [{ when: 1, write: { '/c': { clear: 1 } } }] },
  initial: { on: 0, c: { q: 7 } },
  steps: [{ set: ['on', 1] }, { set: ['s', 1] }, { set: ['on', 0] }],
});
print('origin/object over an object', {
  schema: object({
    on: number,
    t: number,
    s: number,
    b: object({ h: when('/on === 1'), a: number }),
  }),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/b': { give: { a: 2 } } } }],
  },
  initial: { on: 0, b: { h: 3, a: 1 } },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('origin/list of the same length', {
  schema: object({
    on: number,
    t: number,
    s: number,
    l: list(object({ h: when('/on === 1'), a: number })),
  }),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/l': { give: [{ a: 1 }] } } }],
  },
  initial: { on: 0, l: [{ h: 3, a: 1 }] },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('origin/cleared and given', {
  schema: object({
    on: number,
    t: number,
    s: number,
    b: object({ h: when('/on === 1'), a: number }),
  }),
  inject: {
    '#/properties/t': [{ when: 1, write: { '/b': { clear: 1 } } }],
    '#/properties/s': [{ when: 1, write: { '/b': { give: { a: 2 } } } }],
  },
  initial: { on: 0, b: { h: 3, a: 1 } },
  steps: [{ merge: { t: 1, s: 1 } }, { set: ['on', 1] }],
});
print('origin/left out and given', {
  schema: object({
    on: number,
    t: number,
    s: number,
    o: object({ b: object({ h: when('/on === 1'), a: number }) }),
  }),
  inject: {
    '#/properties/t': [{ when: 1, write: { '/o': { give: {} } } }],
    '#/properties/s': [{ when: 1, write: { '/o/b': { give: { a: 2 } } } }],
  },
  initial: { on: 0, o: { b: { h: 3, a: 1 } } },
  steps: [{ merge: { t: 1, s: 1 } }, { set: ['on', 1] }],
});
print('origin/cleared and given around', {
  schema: object({
    on: number,
    t: number,
    s: number,
    o: object({ b: object({ h: when('/on === 1'), a: number }) }),
  }),
  inject: {
    '#/properties/t': [{ when: 1, write: { '/o/b': { clear: 1 } } }],
    '#/properties/s': [{ when: 1, write: { '/o': { give: { b: { a: 2 } } } } }],
  },
  initial: { on: 0, o: { b: { h: 3, a: 1 } } },
  steps: [{ merge: { t: 1, s: 1 } }, { set: ['on', 1] }],
});
print('origin/left out between', {
  schema: object({
    on: number,
    t: number,
    s: number,
    o: object({ b: object({ h: when('/on === 1'), a: number }) }),
  }),
  inject: {
    '#/properties/t': [{ when: 1, write: { '/o': { give: { z: 1 } } } }],
    '#/properties/s': [{ when: 1, write: { '/o': { give: { b: { a: 2 } } } } }],
  },
  initial: { on: 0, o: { b: { h: 3, a: 1 } } },
  steps: [{ merge: { t: 1, s: 1 } }, { set: ['on', 1] }],
});
print('origin/cleared and opened by a path', {
  schema: object({
    on: number,
    t: number,
    s: number,
    o: object({ b: object({ h: when('/on === 1'), a: number }) }),
  }),
  inject: {
    '#/properties/t': [{ when: 1, write: { '/o': { give: {} } } }],
    '#/properties/s': [{ when: 1, write: { '/o/b/a': 2 } }],
  },
  initial: { on: 0, o: { b: { h: 3, a: 1 } } },
  steps: [{ merge: { t: 1, s: 1 } }, { set: ['on', 1] }],
});
print('origin/made on the way', {
  schema: object({
    on: number,
    t: number,
    s: number,
    b: object({ c: object({ q: number }, { ...active('/on === 1') }) }),
  }),
  inject: { '#/properties/s': [{ when: 1, write: { '/b/c/q': 5 } }] },
  initial: { on: 0 },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('origin/made on the way beside', {
  schema: object({
    on: number,
    t: number,
    s: number,
    b: object({ h: when('/on === 1'), a: number }),
  }),
  inject: { '#/properties/s': [{ when: 1, write: { '/b/h': 5 } }] },
  initial: { on: 0 },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('origin/given anew', {
  schema: object({
    on: number,
    t: number,
    s: number,
    b: object({ h: when('/on === 1'), a: number }),
  }),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/b': { give: { h: 5 } } } }],
  },
  initial: { on: 0 },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('origin/row of its own answer', {
  schema: object({
    on: number,
    t: number,
    s: number,
    l: list(object({ p: number, h: when('../p === 1') })),
  }),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/l': { give: [{ p: 1, h: 5 }] } } },
    ],
  },
  initial: { on: 0 },
  steps: [{ set: ['s', 1] }],
});
print('origin/default of a piece', {
  schema: object({
    on: number,
    t: number,
    s: number,
    b: object(
      { p: number },
      { allOf: [piece('./p === 2', { u: { type: 'number', default: 7 } })] },
    ),
  }),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/b': { give: { p: 2, u: 1 } } } }],
  },
  initial: { on: 0 },
  steps: [{ set: ['s', 1] }],
});
print('origin/cleared as it opens', {
  schema: object({
    on: number,
    t: number,
    s: number,
    b: object({ h: when('/on === 1'), a: number }),
  }),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/on': 1, '/b': { clear: 1 } } }],
  },
  initial: { on: 0, b: { h: 3, a: 1 } },
  steps: [{ set: ['s', 1] }],
});
print('origin/protected list', {
  schema: object({
    on: number,
    t: number,
    s: number,
    b: object({
      h: when('/on === 1'),
      l: list(object({ q: when('/on === 1') })),
    }),
  }),
  inject: { '#/properties/s': [{ when: 1, write: { '/b': { give: {} } } }] },
  initial: { on: 0 },
  steps: [{ merge: { s: 1, b: { h: 3, l: [{ q: 2 }] } } }, { set: ['on', 1] }],
});
print('origin/kept by the pieces of the start', {
  schema: object({
    on: number,
    t: number,
    s: number,
    b: object({
      l: list(
        object({ p: number }, { allOf: [piece('/on === 1', { r: number })] }),
        { ...active('/on === 1') },
      ),
    }),
  }),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/b': { give: { l: [{ p: 0, r: 2, z: 1 }] } } } },
    ],
  },
  initial: { on: 0 },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('origin/inside what a number holds', {
  schema: object(
    { on: number, t: number, s: number },
    {
      allOf: [
        piece('/on !== 1', { c: list(number) }),
        piece('/on === 1', { c: list(list(number)) }),
      ],
    },
  ),
  inject: { '#/properties/s': [{ when: 1, write: { '/c/0/0': 8 } }] },
  initial: { on: 1, c: [[3]] },
  steps: [{ set: ['on', 0] }, { set: ['s', 1] }, { set: ['on', 1] }],
});
print('origin2/edited after the clear', {
  schema: object({
    on: number,
    t: number,
    s: number,
    b: object({ h: when('/on === 1'), a: number }),
  }),
  inject: {
    '#/properties/t': [{ when: 1, write: { '/b': { clear: 1 } } }],
    '#/properties/s': [
      { when: 1, write: { '/b': { give: { a: 2 } }, '/b/a': 5 } },
    ],
  },
  initial: { on: 0, b: { h: 3, a: 1 } },
  steps: [{ merge: { t: 1, s: 1 } }, { set: ['on', 1] }],
});
print('origin3/given twice after the clear', {
  schema: object({
    on: number,
    t: number,
    s: number,
    b: object({ h: when('/on === 1'), a: number }),
  }),
  inject: {
    '#/properties/t': [{ when: 1, write: { '/b': { clear: 1 } } }],
    '#/properties/s': [
      {
        when: 1,
        write: { '/b': { give: { a: 2 } }, './../b': { give: { a: 3 } } },
      },
    ],
  },
  initial: { on: 0, b: { h: 3, a: 1 } },
  steps: [{ merge: { t: 1, s: 1 } }, { set: ['on', 1] }],
});
print('ext/two types, made', {
  schema: object(
    { on: number, k: number, t: number, s: number, b: object({}) },
    {
      allOf: [
        piece('/on === 1', { b: { properties: { c: object({ q: number }) } } }),
        piece('/on === 2', { b: { properties: { c: number } } }),
      ],
    },
  ),
  inject: { '#/properties/s': [{ when: 1, write: { '/b/c/q': 5 } }] },
  initial: { on: 0 },
  steps: [
    { set: ['s', 1] },
    { set: ['on', 1] },
    { set: ['on', 2] },
    { set: ['on', 1] },
  ],
});
print('ext/two types, made, hidden by its own', {
  schema: object(
    {
      on: number,
      k: number,
      t: number,
      s: number,
      b: object({ c: object({ q: number }, { ...active('/on === 1') }) }),
    },
    { allOf: [piece('/k === 1', { b: { properties: { c: number } } })] },
  ),
  inject: { '#/properties/s': [{ when: 1, write: { '/b/c/q': 5 } }] },
  initial: { on: 0 },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('ext/two types, one hidden list', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    b: object({
      c: {
        type: ['array', 'object'],
        properties: { q: number },
        items: number,
        ...active('/on === 1'),
      },
    }),
  }),
  inject: { '#/properties/s': [{ when: 1, write: { '/b/c/q': 5 } }] },
  initial: { on: 0 },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('ext/two types, list', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    b: object({
      c: {
        type: ['array', 'object'],
        properties: { q: number },
        items: number,
        ...active('/on === 1'),
      },
    }),
  }),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/b': { give: { c: [4] } } } }],
  },
  initial: { on: 0 },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('ext/given in a later wave', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    b: object({ h: when('/on === 1'), a: number }),
  }),
  inject: {
    '#/properties/t': [{ when: 1, write: { '/b': { clear: 1 }, '/s': 1 } }],
    '#/properties/s': [{ when: 1, write: { '/b': { give: { a: 2 } } } }],
  },
  initial: { on: 0, b: { h: 3, a: 1 } },
  steps: [{ set: ['t', 1] }, { set: ['on', 1] }],
});
print('ext/cleared in one input, given in the next', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    b: object({ h: when('/on === 1'), a: number }),
  }),
  inject: {
    '#/properties/t': [{ when: 1, write: { '/b': { clear: 1 } } }],
    '#/properties/s': [{ when: 1, write: { '/b': { give: { a: 2 } } } }],
  },
  initial: { on: 0, b: { h: 3, a: 1 } },
  steps: [{ set: ['t', 1] }, { set: ['s', 1] }, { set: ['on', 1] }],
});
print('ext/nested lists', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    l: list(
      object({
        m: list(object({ h: when('/on === 1'), a: number })),
        a: number,
      }),
    ),
  }),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/l/0/m': { give: [{ a: 1 }, { a: 2, h: 6 }] } } },
    ],
  },
  initial: { on: 0, l: [{ m: [{ h: 3, a: 1 }, { h: 4 }] }] },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('ext/a row given by its place', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    l: list(object({ h: when('/on === 1'), a: number })),
  }),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/l/1': { give: { a: 5 } } } }],
  },
  initial: {
    on: 0,
    l: [
      { h: 3, a: 1 },
      { h: 4, a: 2 },
    ],
  },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('ext/a row given by its place after the list', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    l: list(object({ h: when('/on === 1'), a: number })),
  }),
  inject: {
    '#/properties/t': [
      { when: 1, write: { '/l': { give: [{ a: 7 }, { a: 8, h: 9 }] } } },
    ],
    '#/properties/s': [{ when: 1, write: { '/l/1/a': 5 } }],
  },
  initial: {
    on: 0,
    l: [
      { h: 3, a: 1 },
      { h: 4, a: 2 },
    ],
  },
  steps: [{ merge: { t: 1, s: 1 } }, { set: ['on', 1] }],
});
print('ext/longer list with hidden fields', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    l: list(object({ h: when('/on === 1'), a: number })),
  }),
  inject: {
    '#/properties/s': [
      {
        when: 1,
        write: {
          '/l': {
            give: [
              { a: 1, h: 5 },
              { a: 2, h: 6 },
            ],
          },
        },
      },
    ],
  },
  initial: { on: 0, l: [{ h: 3, a: 1 }] },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('ext/type to object and made', {
  schema: object(
    { on: number, k: number, t: number, s: number, b: number },
    { allOf: [piece('/k === 1', { b: number })] },
  ),
  inject: { '#/properties/s': [{ when: 1, write: { '/b/h': 5, '/b/a': 6 } }] },
  initial: { on: 0, k: 0, b: 1 },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('ext/number to object', {
  schema: object(
    { on: number, k: number, t: number, s: number },
    {
      allOf: [
        piece('/k === 0', { b: number }),
        piece('/k === 1', { b: object({ h: when('/on === 1'), a: number }) }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/b': { give: { a: 6 } } } }],
  },
  initial: { on: 0, k: 1, b: { h: 3, a: 1 } },
  steps: [
    { set: ['k', 0] },
    { set: ['s', 1] },
    { set: ['k', 1] },
    { set: ['on', 1] },
  ],
});
print('ext/number to object, path', {
  schema: object(
    { on: number, k: number, t: number, s: number },
    {
      allOf: [
        piece('/k === 0', { b: number }),
        piece('/k === 1', { b: object({ h: when('/on === 1'), a: number }) }),
      ],
    },
  ),
  inject: { '#/properties/s': [{ when: 1, write: { '/b/a': 6 } }] },
  initial: { on: 0, k: 1, b: { h: 3, a: 1 } },
  steps: [
    { set: ['k', 0] },
    { set: ['b', 7] },
    { merge: { k: 1, s: 1 } },
    { set: ['on', 1] },
  ],
});
print('ext/null then object', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    b: {
      type: ['object', 'null'],
      properties: { h: when('/on === 1'), a: number },
    },
  }),
  inject: {
    '#/properties/t': [{ when: 1, write: { '/b': { give: { z: 1 } } } }],
    '#/properties/s': [{ when: 1, write: { '/b/a': 6 } }],
  },
  initial: { on: 0, b: { h: 3, a: 1 } },
  steps: [{ set: ['b', null] }, { set: ['s', 1] }, { set: ['on', 1] }],
});
print('ext/hidden object with hidden field', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    b: object({
      c: object({ h: when('/k === 1'), a: number }, { ...active('/on === 1') }),
      a: number,
    }),
  }),
  inject: {
    '#/properties/t': [{ when: 1, write: { '/b': { clear: 1 } } }],
    '#/properties/s': [
      { when: 1, write: { '/b': { give: { c: { h: 8, a: 9 } } } } },
    ],
  },
  initial: { on: 0, k: 0, b: { c: { h: 3, a: 1 } } },
  steps: [{ merge: { t: 1, s: 1 } }, { set: ['on', 1] }, { set: ['k', 1] }],
});
print('ext/hidden object given over', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    b: object({
      c: object({ h: when('/k === 1'), a: number }, { ...active('/on === 1') }),
      a: number,
    }),
  }),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/b': { give: { c: { h: 8, a: 9 } } } } },
    ],
  },
  initial: { on: 0, k: 0, b: { c: { h: 3, a: 1 } } },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }, { set: ['k', 1] }],
});
print('ext/object opens with a hidden field', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    c: object({ h: when('/k === 1'), a: number }, { ...active('/on === 1') }),
  }),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/on': 1, '/c': { give: { h: 8, a: 9 } } } },
    ],
  },
  initial: { on: 0, k: 0 },
  steps: [{ set: ['s', 1] }, { set: ['k', 1] }],
});
print('ext/tuple', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    l: {
      type: 'array',
      prefixItems: [
        object({ h: when('/on === 1'), a: number }),
        when('/on === 1'),
      ],
    },
  }),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/l': { give: [{ a: 1 }, 5, 6] } } },
    ],
  },
  initial: { on: 0, l: [{ h: 3 }, 4] },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('ext/row without a field then', {
  schema: object(
    { on: number, k: number, t: number, s: number, l: { type: 'array' } },
    { allOf: [piece('/on === 1', { l: { items: object({ q: number }) } })] },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/l': { give: [{ q: 5 }, { q: 6 }] } } },
    ],
  },
  initial: { on: 0, l: [1] },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }, { set: ['on', 0] }],
});
print('keep/protected object cleared', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    b: object({ h: when('/on === 1'), a: number }),
  }),
  inject: { '#/properties/s': [{ when: 1, write: { '/b': { clear: 1 } } }] },
  initial: { on: 0 },
  steps: [{ merge: { s: 1, b: { h: 3, a: 1 } } }, { set: ['on', 1] }],
});
print('keep/protected object cleared and given', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    b: object({ h: when('/on === 1'), a: number }),
  }),
  inject: {
    '#/properties/t': [{ when: 1, write: { '/b': { clear: 1 } } }],
    '#/properties/s': [{ when: 1, write: { '/b': { give: { a: 2 } } } }],
  },
  initial: { on: 0 },
  steps: [{ merge: { t: 1, s: 1, b: { h: 3, a: 1 } } }, { set: ['on', 1] }],
});
print('keep/protected list given', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    l: list(object({ h: when('/on === 1'), a: number })),
  }),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/l': { give: [{ a: 2 }] } } }],
  },
  initial: { on: 0 },
  steps: [{ merge: { s: 1, l: [{ h: 3, a: 1 }] } }, { set: ['on', 1] }],
});
print('keep/protected list given in a later wave', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    l: list(object({ h: when('/on === 1'), a: number })),
  }),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/k': 1 } }],
    '#/properties/k': [{ when: 1, write: { '/l': { give: [{ a: 2 }] } } }],
  },
  initial: { on: 0 },
  steps: [{ merge: { s: 1, l: [{ h: 3, a: 1 }] } }, { set: ['on', 1] }],
});
print('keep/protected list cleared in a later wave', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    l: list(object({ h: when('/on === 1'), a: number })),
  }),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/k': 1 } }],
    '#/properties/k': [{ when: 1, write: { '/l': { clear: 1 } } }],
  },
  initial: { on: 0 },
  steps: [{ merge: { s: 1, l: [{ h: 3, a: 1 }] } }, { set: ['on', 1] }],
});
print('keep/protected list below an object, later', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    b: object({ l: list(object({ h: when('/on === 1'), a: number })) }),
  }),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/k': 1 } }],
    '#/properties/k': [{ when: 1, write: { '/b': { give: {} } } }],
  },
  initial: { on: 0 },
  steps: [{ merge: { s: 1, b: { l: [{ h: 3, a: 1 }] } } }, { set: ['on', 1] }],
});
print('keep/protected list below a cleared object, later', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    b: object({ l: list(object({ h: when('/on === 1'), a: number })) }),
  }),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/k': 1 } }],
    '#/properties/k': [{ when: 1, write: { '/b': { clear: 1 } } }],
  },
  initial: { on: 0 },
  steps: [{ merge: { s: 1, b: { l: [{ h: 3, a: 1 }] } } }, { set: ['on', 1] }],
});
print('keep/protected row in a shown list, later', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    l: list(
      object({
        c: object(
          { h: when('/on === 1'), a: number },
          { ...active('/k !== 5') },
        ),
        a: number,
      }),
    ),
  }),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/t': 1 } }],
    '#/properties/t': [{ when: 1, write: { '/l': { give: [{ a: 2 }] } } }],
  },
  initial: { on: 0, k: 5, l: [{ c: { h: 3, a: 1 }, a: 1 }] },
  steps: [{ merge: { s: 1, k: 0 } }, { set: ['on', 1] }],
});
print('keep/protected object in a given object', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    b: object({
      c: object({ h: when('/on === 1'), a: number }, { ...active('/k !== 5') }),
      a: number,
    }),
  }),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/t': 1 } }],
    '#/properties/t': [{ when: 1, write: { '/b': { give: { a: 2 } } } }],
  },
  initial: { on: 0, k: 5, b: { c: { h: 3, a: 1 }, a: 1 } },
  steps: [{ merge: { s: 1, k: 0 } }, { set: ['on', 1] }],
});
print('keep/protected list in a given object', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    b: object({
      c: list(object({ h: when('/on === 1'), a: number }), {
        ...active('/k !== 5'),
      }),
      a: number,
    }),
  }),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/t': 1 } }],
    '#/properties/t': [{ when: 1, write: { '/b': { give: { a: 2 } } } }],
  },
  initial: { on: 0, k: 5, b: { c: [{ h: 3, a: 1 }], a: 1 } },
  steps: [{ merge: { s: 1, k: 0 } }, { set: ['on', 1] }],
});
print('keep/protected list in a shown list, later', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    l: list(
      object({
        c: list(object({ h: when('/on === 1'), a: number }), {
          ...active('/k !== 5'),
        }),
        a: number,
      }),
    ),
  }),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/t': 1 } }],
    '#/properties/t': [{ when: 1, write: { '/l': { give: [{ a: 2 }] } } }],
  },
  initial: { on: 0, k: 5, l: [{ c: [{ h: 3, a: 1 }], a: 1 }] },
  steps: [{ merge: { s: 1, k: 0 } }, { set: ['on', 1] }],
});
print('keep/hidden rows of a protected list', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    b: object({ c: list(when('/on === 1')), a: number }),
  }),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/b': { give: { a: 2 } } } }],
  },
  initial: { on: 0 },
  steps: [{ merge: { s: 1, b: { c: [4], a: 1 } } }, { set: ['on', 1] }],
});
print('keep/hidden rows of a list left out', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    b: object({ c: list(when('/on === 1')), a: number }),
  }),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/b': { give: { a: 2, c: [5] } } } },
    ],
  },
  initial: { on: 0, b: { c: [4], a: 1 } },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('keep/hidden rows in a row left out', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    l: list(object({ c: list(when('/on === 1')), a: number })),
  }),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/l': { give: [{ a: 2, c: [5, 6] }] } } },
    ],
  },
  initial: { on: 0, l: [{ c: [4], a: 1 }] },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('keep/made with a name beside', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    b: object({ h: when('/on === 1'), a: number }),
  }),
  inject: { '#/properties/s': [{ when: 1, write: { '/b/a': 1, '/b/h': 5 } }] },
  initial: { on: 0 },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('keep/made on the way inside a hidden', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    b: object(
      { c: object({ h: when('/on === 1'), a: number }), a: number },
      { ...active('/k === 1') },
    ),
  }),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/b/c/h': 5, '/b/a': 1 } }],
  },
  initial: { on: 0 },
  steps: [{ set: ['s', 1] }, { set: ['k', 1] }, { set: ['on', 1] }],
});
print('keep/whole inside a made one', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    b: object({ c: object({ h: when('/on === 1'), a: number }) }),
  }),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/b/c': { give: { h: 5, a: 1 } } } },
    ],
  },
  initial: { on: 0 },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('keep/whole inside a made one that showed', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    b: {
      type: ['object', 'null'],
      properties: { c: object({ h: when('/on === 1'), a: number }) },
    },
  }),
  inject: {
    '#/properties/t': [{ when: 1, write: { '/b': { clear: 1 }, '/k': 1 } }],
    '#/properties/k': [{ when: 1, write: { '/b/c': { give: { a: 2 } } } }],
  },
  initial: { on: 0, b: { c: { h: 3, a: 1 } } },
  steps: [{ set: ['t', 1] }, { set: ['on', 1] }],
});
print('keep2/protected object deeper in a list', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    l: list(
      object({
        a: number,
        d: object({
          c: object(
            { h: when('/on === 1'), a: number },
            { ...active('/k !== 5') },
          ),
        }),
      }),
    ),
  }),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/t': 1 } }],
    '#/properties/t': [{ when: 1, write: { '/l': { give: [{ a: 2 }] } } }],
  },
  initial: { on: 0, k: 5, l: [{ d: { c: { h: 3, a: 1 } }, a: 1 }] },
  steps: [{ merge: { s: 1, k: 0 } }, { set: ['on', 1] }],
});
print('rowkeep/hidden rows', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    l: list(when('/on === 1')),
  }),
  inject: { '#/properties/s': [{ when: 1, write: { '/l': { give: [5] } } }] },
  initial: { on: 0, l: [4] },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('rowkeep/rows a piece had', {
  schema: object(
    { on: number, k: number, t: number, s: number, l: { type: 'array' } },
    { allOf: [piece('/on === 1', { l: { items: number } })] },
  ),
  inject: { '#/properties/s': [{ when: 1, write: { '/l': { give: [5] } } }] },
  initial: { on: 1, l: [4] },
  steps: [{ set: ['on', 0] }, { set: ['s', 1] }, { set: ['on', 1] }],
});
print('rowkeep/rows a piece had, equal', {
  schema: object(
    { on: number, k: number, t: number, s: number, l: { type: 'array' } },
    { allOf: [piece('/on === 1', { l: { items: number } })] },
  ),
  inject: { '#/properties/s': [{ when: 1, write: { '/l': { give: [4] } } }] },
  initial: { on: 1, l: [4] },
  steps: [{ set: ['on', 0] }, { set: ['s', 1] }, { set: ['on', 1] }],
});
print('rowkeep/object rows a piece had', {
  schema: object(
    { on: number, k: number, t: number, s: number, l: { type: 'array' } },
    { allOf: [piece('/on === 1', { l: { items: object({ q: number }) } })] },
  ),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/l': { give: [{ q: 5 }] } } }],
  },
  initial: { on: 1, l: [{ q: 4, z: 1 }] },
  steps: [{ set: ['on', 0] }, { set: ['s', 1] }, { set: ['on', 1] }],
});
print('rowkeep/object rows a piece had, equal', {
  schema: object(
    { on: number, k: number, t: number, s: number, l: { type: 'array' } },
    { allOf: [piece('/on === 1', { l: { items: object({ q: number }) } })] },
  ),
  inject: { '#/properties/s': [{ when: 1, write: { '/l': { give: [{}] } } }] },
  initial: { on: 1, l: [{ q: 4, z: 1 }] },
  steps: [{ set: ['on', 0] }, { set: ['s', 1] }, { set: ['on', 1] }],
});
print('rowkeep/one row a piece had', {
  schema: object(
    { on: number, k: number, t: number, s: number, l: { type: 'array' } },
    { allOf: [piece('/on === 1', { l: { items: number } })] },
  ),
  inject: { '#/properties/s': [{ when: 1, write: { '/l/0': 5 } }] },
  initial: { on: 1, l: [4, 6] },
  steps: [{ set: ['on', 0] }, { set: ['s', 1] }, { set: ['on', 1] }],
});
print('rowkeep/longer than the piece had', {
  schema: object(
    { on: number, k: number, t: number, s: number, l: { type: 'array' } },
    { allOf: [piece('/on === 1', { l: { items: number } })] },
  ),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/l': { give: [5, 6] } } }],
  },
  initial: { on: 1, l: [4] },
  steps: [{ set: ['on', 0] }, { set: ['s', 1] }, { set: ['on', 1] }],
});
print('rowkeep/shorter and longer again', {
  schema: object(
    { on: number, k: number, t: number, s: number, l: { type: 'array' } },
    { allOf: [piece('/on === 1', { l: { items: number } })] },
  ),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/l': { give: [5] } } }],
    '#/properties/t': [{ when: 1, write: { '/l': { give: [7, 8] } } }],
  },
  initial: { on: 1, l: [4, 6] },
  steps: [
    { set: ['on', 0] },
    { set: ['s', 1] },
    { set: ['t', 1] },
    { set: ['on', 1] },
  ],
});
print('rowkeep/made in a hidden object', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    b: object({
      a: number,
      c: object({ q: number }, { ...active('/on === 1') }),
    }),
  }),
  inject: { '#/properties/s': [{ when: 1, write: { '/b/c/q': 5 } }] },
  initial: { on: 0, b: { a: 1 } },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('rowkeep/made in a hidden object with an original', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    b: object({
      a: number,
      c: object({ q: number }, { ...active('/on === 1') }),
    }),
  }),
  inject: { '#/properties/s': [{ when: 1, write: { '/b/c/q': 5 } }] },
  initial: { on: 0, b: { a: 1, c: { q: 3 } } },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('rowkeep/edited in a hidden number', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    b: object({ a: number, c: when('/on === 1') }),
  }),
  inject: { '#/properties/s': [{ when: 1, write: { '/b/c/q/0': 5 } }] },
  initial: { on: 0, b: { a: 1, c: { q: [3] } } },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('rowkeep/edited in a number that hides', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    b: object({ a: number, c: when('/on === 1') }),
  }),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/b/c/q/0': 5, '/on': 0 } }],
  },
  initial: { on: 1, b: { a: 1, c: { q: [3] } } },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('wait/edited in a waiting row', {
  schema: object(
    {
      on: number,
      k: number,
      s: number,
      l: { type: 'array', ...active('/k !== 5') },
    },
    {
      allOf: [
        piece('/on !== 1', { l: { items: number } }),
        piece('/on === 1', { l: { items: list(number) } }),
      ],
    },
  ),
  inject: { '#/properties/s': [{ when: 1, write: { '/l/0/0': 8 } }] },
  initial: { on: 1, k: 0, l: [[3]] },
  steps: [
    { merge: { on: 0, k: 5 } },
    { merge: { k: 0, s: 1 } },
    { set: ['on', 1] },
  ],
});
print('wait/edited in a row that shows', {
  schema: object(
    {
      on: number,
      k: number,
      s: number,
      l: { type: 'array', ...active('/k !== 5') },
    },
    {
      allOf: [
        piece('/on !== 1', { l: { items: number } }),
        piece('/on === 1', { l: { items: list(number) } }),
      ],
    },
  ),
  inject: { '#/properties/s': [{ when: 1, write: { '/l/0/0': 8 } }] },
  initial: { on: 1, k: 0, l: [[3]] },
  steps: [{ merge: { on: 0 } }, { merge: { s: 1 } }, { set: ['on', 1] }],
});
print('wait/given to a waiting row', {
  schema: object(
    {
      on: number,
      k: number,
      s: number,
      l: { type: 'array', ...active('/k !== 5') },
    },
    {
      allOf: [
        piece('/on !== 1', { l: { items: number } }),
        piece('/on === 1', { l: { items: list(number) } }),
      ],
    },
  ),
  inject: { '#/properties/s': [{ when: 1, write: { '/l/0': 8 } }] },
  initial: { on: 1, k: 0, l: [[3]] },
  steps: [
    { merge: { on: 0, k: 5 } },
    { merge: { k: 0, s: 1 } },
    { set: ['on', 1] },
  ],
});
print('late/rows of a piece that ends in a later wave', {
  schema: object(
    {
      on: number,
      t: number,
      s: number,
      k: number,
      b: object({ l: { type: 'array', ...active('/k === 1') } }),
    },
    {
      allOf: [
        piece('/on === 1', { b: { properties: { l: { items: number } } } }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/b': { give: { l: [4, 5] } }, '/t': 1 } },
    ],
    '#/properties/t': [{ when: 1, write: { '/on': 0 } }],
  },
  initial: { on: 1, k: 0 },
  steps: [{ set: ['s', 1] }, { set: ['k', 1] }, { set: ['on', 1] }],
});
print('mis/an object that holds a list, edited', {
  schema: object({
    on: number,
    t: number,
    s: number,
    b: object({ a: number, h: when('/on === 1') }),
  }),
  inject: { '#/properties/s': [{ when: 1, write: { '/b/0': 8 } }] },
  initial: { on: 0, b: [3, { z: 1 }] },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('mis/a list that holds an object, edited', {
  schema: object({
    on: number,
    t: number,
    s: number,
    l: list(when('/on === 1')),
  }),
  inject: { '#/properties/s': [{ when: 1, write: { '/l/a': 8 } }] },
  initial: { on: 0, l: { a: 3 } },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('two/number first, made', {
  schema: object(
    { on: number, k: number, t: number, s: number, b: object({}) },
    {
      allOf: [
        piece('/on === 2', { b: { properties: { c: number } } }),
        piece('/on === 1', { b: { properties: { c: object({ q: number }) } } }),
      ],
    },
  ),
  inject: { '#/properties/s': [{ when: 1, write: { '/b/c/q': 5 } }] },
  initial: { on: 0 },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }, { set: ['on', 2] }],
});
print('two/number first, given', {
  schema: object(
    { on: number, k: number, t: number, s: number, b: object({}) },
    {
      allOf: [
        piece('/on === 2', { b: { properties: { c: number } } }),
        piece('/on === 1', { b: { properties: { c: object({ q: number }) } } }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/b': { give: { c: { q: 5 } } } } }],
  },
  initial: { on: 0 },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }, { set: ['on', 2] }],
});
print('two/number first, hidden by its own, made', {
  schema: object(
    {
      on: number,
      k: number,
      t: number,
      s: number,
      b: object({ c: { ...active('/k === 1') } }),
    },
    {
      allOf: [
        piece('/on === 2', { b: { properties: { c: number } } }),
        piece('/on !== 2', { b: { properties: { c: object({ q: number }) } } }),
      ],
    },
  ),
  inject: { '#/properties/s': [{ when: 1, write: { '/b/c/q': 5 } }] },
  initial: { on: 0, k: 0 },
  steps: [{ set: ['s', 1] }, { set: ['k', 1] }, { set: ['on', 2] }],
});
print('two/number first, hidden by its own, given', {
  schema: object(
    {
      on: number,
      k: number,
      t: number,
      s: number,
      b: object({ c: { ...active('/k === 1') } }),
    },
    {
      allOf: [
        piece('/on === 2', { b: { properties: { c: number } } }),
        piece('/on !== 2', { b: { properties: { c: object({ q: number }) } } }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/b': { give: { c: { q: 5, z: 1 } } } } },
    ],
  },
  initial: { on: 0, k: 0 },
  steps: [{ set: ['s', 1] }, { set: ['k', 1] }, { set: ['on', 2] }],
});
print('two/object first, hidden by its own, made', {
  schema: object(
    {
      on: number,
      k: number,
      t: number,
      s: number,
      b: object({ c: { ...active('/k === 1') } }),
    },
    {
      allOf: [
        piece('/on !== 2', { b: { properties: { c: object({ q: number }) } } }),
        piece('/on === 2', { b: { properties: { c: number } } }),
      ],
    },
  ),
  inject: { '#/properties/s': [{ when: 1, write: { '/b/c/q': 5 } }] },
  initial: { on: 0, k: 0 },
  steps: [{ set: ['s', 1] }, { set: ['k', 1] }, { set: ['on', 2] }],
});
print('two/number applies, made', {
  schema: object(
    {
      on: number,
      k: number,
      t: number,
      s: number,
      b: object({ c: { ...active('/k === 1') } }),
    },
    {
      allOf: [
        piece('/on === 2', { b: { properties: { c: number } } }),
        piece('/on !== 2', { b: { properties: { c: object({ q: number }) } } }),
      ],
    },
  ),
  inject: { '#/properties/s': [{ when: 1, write: { '/b/c/q': 5 } }] },
  initial: { on: 2, k: 0 },
  steps: [{ set: ['s', 1] }, { set: ['k', 1] }, { set: ['on', 1] }],
});
print('two/number applies, given', {
  schema: object(
    {
      on: number,
      k: number,
      t: number,
      s: number,
      b: object({ c: { ...active('/k === 1') } }),
    },
    {
      allOf: [
        piece('/on === 2', { b: { properties: { c: number } } }),
        piece('/on !== 2', { b: { properties: { c: object({ q: number }) } } }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/b': { give: { c: { q: 5, z: 1 } } } } },
    ],
  },
  initial: { on: 2, k: 0 },
  steps: [{ set: ['s', 1] }, { set: ['k', 1] }, { set: ['on', 1] }],
});
print('two/deeper names', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    b: object({
      l: list(
        object({
          m: object(
            { p: number },
            { allOf: [piece('/on === 1', { r: number })] },
          ),
        }),
        { ...active('/on === 1') },
      ),
    }),
  }),
  inject: {
    '#/properties/s': [
      {
        when: 1,
        write: { '/b': { give: { l: [{ m: { p: 0, r: 2, z: 1 } }] } } },
      },
    ],
  },
  initial: { on: 0 },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('hidlist/objects, shown, then rows', {
  schema: object(
    {
      on: number,
      k: number,
      t: number,
      s: number,
      b: object({ l: { type: 'array', ...active('/k === 1') } }),
    },
    {
      allOf: [
        piece('/on === 1', {
          b: { properties: { l: { items: object({ q: number }) } } },
        }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/b': { give: { l: [{ q: 4, z: 1 }] } } } },
    ],
  },
  initial: { on: 0, k: 0 },
  steps: [{ set: ['s', 1] }, { set: ['k', 1] }, { set: ['on', 1] }],
});
print('hidlist/objects, both at once', {
  schema: object(
    {
      on: number,
      k: number,
      t: number,
      s: number,
      b: object({ l: { type: 'array', ...active('/k === 1') } }),
    },
    {
      allOf: [
        piece('/on === 1', {
          b: { properties: { l: { items: object({ q: number }) } } },
        }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/b': { give: { l: [{ q: 4, z: 1 }] } } } },
    ],
  },
  initial: { on: 0, k: 0 },
  steps: [{ set: ['s', 1] }, { merge: { on: 1, k: 1 } }],
});
print('hidlist/objects, rows, then shown', {
  schema: object(
    {
      on: number,
      k: number,
      t: number,
      s: number,
      b: object({ l: { type: 'array', ...active('/k === 1') } }),
    },
    {
      allOf: [
        piece('/on === 1', {
          b: { properties: { l: { items: object({ q: number }) } } },
        }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/b': { give: { l: [{ q: 4, z: 1 }] } } } },
    ],
  },
  initial: { on: 0, k: 0 },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }, { set: ['k', 1] }],
});
print('hidlist/objects, rows on at the start, off when it shows', {
  schema: object(
    {
      on: number,
      k: number,
      t: number,
      s: number,
      b: object({ l: { type: 'array', ...active('/k === 1') } }),
    },
    {
      allOf: [
        piece('/on === 1', {
          b: { properties: { l: { items: object({ q: number }) } } },
        }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/b': { give: { l: [{ q: 4, z: 1 }] } } } },
    ],
  },
  initial: { on: 1, k: 0 },
  steps: [{ set: ['s', 1] }, { merge: { on: 0, k: 1 } }, { set: ['on', 1] }],
});
print('hidlist/objects, rows come with the write', {
  schema: object(
    {
      on: number,
      k: number,
      t: number,
      s: number,
      b: object({ l: { type: 'array', ...active('/k === 1') } }),
    },
    {
      allOf: [
        piece('/on === 1', {
          b: { properties: { l: { items: object({ q: number }) } } },
        }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/b': { give: { l: [{ q: 4, z: 1 }] } }, '/on': 1 } },
    ],
  },
  initial: { on: 0, k: 0 },
  steps: [{ set: ['s', 1] }, { set: ['k', 1] }],
});
print('hidlist/objects, in an object that appears', {
  schema: object(
    {
      on: number,
      k: number,
      t: number,
      s: number,
      b: object(
        { l: { type: 'array', ...active('/k === 1') } },
        { ...active('/on !== 5') },
      ),
    },
    {
      allOf: [
        piece('/on === 1', {
          b: { properties: { l: { items: object({ q: number }) } } },
        }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/b': { give: { l: [{ q: 4, z: 1 }] } }, '/on': 0 } },
    ],
  },
  initial: { on: 5, k: 0 },
  steps: [{ set: ['s', 1] }, { set: ['k', 1] }, { set: ['on', 1] }],
});
print('hidlist/numbers, shown, then rows', {
  schema: object(
    {
      on: number,
      k: number,
      t: number,
      s: number,
      b: object({ l: { type: 'array', ...active('/k === 1') } }),
    },
    {
      allOf: [
        piece('/on === 1', { b: { properties: { l: { items: number } } } }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/b': { give: { l: [4, 5] } } } }],
  },
  initial: { on: 0, k: 0 },
  steps: [{ set: ['s', 1] }, { set: ['k', 1] }, { set: ['on', 1] }],
});
print('hidlist/numbers, both at once', {
  schema: object(
    {
      on: number,
      k: number,
      t: number,
      s: number,
      b: object({ l: { type: 'array', ...active('/k === 1') } }),
    },
    {
      allOf: [
        piece('/on === 1', { b: { properties: { l: { items: number } } } }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/b': { give: { l: [4, 5] } } } }],
  },
  initial: { on: 0, k: 0 },
  steps: [{ set: ['s', 1] }, { merge: { on: 1, k: 1 } }],
});
print('hidlist/numbers, rows, then shown', {
  schema: object(
    {
      on: number,
      k: number,
      t: number,
      s: number,
      b: object({ l: { type: 'array', ...active('/k === 1') } }),
    },
    {
      allOf: [
        piece('/on === 1', { b: { properties: { l: { items: number } } } }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/b': { give: { l: [4, 5] } } } }],
  },
  initial: { on: 0, k: 0 },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }, { set: ['k', 1] }],
});
print('hidlist/numbers, rows on at the start, off when it shows', {
  schema: object(
    {
      on: number,
      k: number,
      t: number,
      s: number,
      b: object({ l: { type: 'array', ...active('/k === 1') } }),
    },
    {
      allOf: [
        piece('/on === 1', { b: { properties: { l: { items: number } } } }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/b': { give: { l: [4, 5] } } } }],
  },
  initial: { on: 1, k: 0 },
  steps: [{ set: ['s', 1] }, { merge: { on: 0, k: 1 } }, { set: ['on', 1] }],
});
print('hidlist/numbers, rows come with the write', {
  schema: object(
    {
      on: number,
      k: number,
      t: number,
      s: number,
      b: object({ l: { type: 'array', ...active('/k === 1') } }),
    },
    {
      allOf: [
        piece('/on === 1', { b: { properties: { l: { items: number } } } }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/b': { give: { l: [4, 5] } }, '/on': 1 } },
    ],
  },
  initial: { on: 0, k: 0 },
  steps: [{ set: ['s', 1] }, { set: ['k', 1] }],
});
print('hidlist/numbers, in an object that appears', {
  schema: object(
    {
      on: number,
      k: number,
      t: number,
      s: number,
      b: object(
        { l: { type: 'array', ...active('/k === 1') } },
        { ...active('/on !== 5') },
      ),
    },
    {
      allOf: [
        piece('/on === 1', { b: { properties: { l: { items: number } } } }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/b': { give: { l: [4, 5] } }, '/on': 0 } },
    ],
  },
  initial: { on: 5, k: 0 },
  steps: [{ set: ['s', 1] }, { set: ['k', 1] }, { set: ['on', 1] }],
});
print('hidlist/no items at all', {
  schema: object({
    on: number,
    k: number,
    t: number,
    s: number,
    b: object({ l: { type: 'array', ...active('/k === 1') } }),
  }),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/b': { give: { l: [4, 5] } } } }],
  },
  initial: { on: 0, k: 0 },
  steps: [
    { set: ['s', 1] },
    { set: ['k', 1] },
    { set: ['k', 0] },
    { set: ['k', 1] },
  ],
});
print('hidlist/hidden rows inside', {
  schema: object(
    {
      on: number,
      k: number,
      t: number,
      s: number,
      b: object({
        l: list(object({ m: { type: 'array' } }), { ...active('/k === 1') }),
      }),
    },
    {
      allOf: [
        piece('/on === 1', {
          b: {
            properties: {
              l: { items: { properties: { m: { items: number } } } },
            },
          },
        }),
      ],
    },
  ),
  inject: {
    '#/properties/s': [
      { when: 1, write: { '/b': { give: { l: [{ m: [4] }] } } } },
    ],
  },
  initial: { on: 0, k: 0 },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }, { set: ['k', 1] }],
});
print('joint-values/aimed/self-hide', {
  schema: object({
    on: number,
    x: { type: 'number', ...active('/on === 1'), default: 1 },
  }),
  inject: { '#/properties/x': [{ when: 1, write: { '/on': 0 } }] },
  initial: { on: 1, x: 0 },
  steps: [
    { set: ['x', 1] },
    { set: ['on', 1] },
    { set: ['on', 0] },
    { set: ['on', 1] },
  ],
});
print('joint-values/aimed/hide-later', {
  schema: object({
    on: number,
    a: number,
    b: { type: 'number', ...active('/on === 1'), default: 1 },
    out: number,
  }),
  inject: {
    '#/properties/a': [{ when: 1, write: { '/on': 0 } }],
    '#/properties/b': [{ when: 1, write: { '/out': 7 } }],
  },
  initial: { on: 1, a: 0, b: 0 },
  steps: [
    { merge: { a: 1, b: 1 } },
    { set: ['on', 1] },
    { merge: { a: 0, b: 0 } },
    { merge: { a: 1, b: 1 } },
  ],
});
print('joint-values/aimed/show-handler', {
  schema: object({
    on: number,
    a: number,
    b: { type: 'number', ...active('/on === 1'), default: 1 },
    out: number,
  }),
  inject: {
    '#/properties/a': [{ when: 1, write: { '/on': 1, '/b': 6 } }],
    '#/properties/b': [{ write: { '/out': { add: 2 } } }],
  },
  initial: { on: 0, a: 0 },
  steps: [
    { set: ['a', 1] },
    { set: ['on', 0] },
    { set: ['a', 0] },
    { set: ['a', 1] },
  ],
});
print('joint-values/aimed/two-lists', {
  schema: object({
    a: number,
    b: number,
    rows: list(number),
    x: { type: 'number', ...active('/rows/0 === 3'), default: 8 },
  }),
  inject: {
    '#/properties/a': [{ when: 1, write: { '/rows': { give: [1, 2] } } }],
    '#/properties/b': [{ when: 1, write: { '/rows': { give: [3] } } }],
  },
  initial: { a: 0, b: 0, rows: [7] },
  steps: [
    { merge: { a: 1, b: 1 } },
    { merge: { a: 0, b: 0 } },
    { set: ['a', 1] },
    { set: ['b', 1] },
  ],
});
print('joint-values/aimed/whole-box-false', {
  schema: object({
    on: number,
    a: number,
    b: number,
    box: object({
      x: number,
      h: { type: 'number', ...active('/on === 1'), default: 1 },
    }),
  }),
  inject: {
    '#/properties/a': [{ when: 1, write: { '/box/x': 2 } }],
    '#/properties/b': [
      { when: 1, write: { '/box': { give: { x: 3, h: 5 } } } },
    ],
  },
  initial: { on: 0, a: 0, b: 0, box: { h: 9, x: 4 } },
  steps: [
    { merge: { a: 1, b: 1 } },
    { set: ['on', 1] },
    { set: ['on', 0] },
    { set: ['on', 1] },
  ],
});
print('joint-values/aimed/whole-box-true', {
  schema: object({
    on: number,
    a: number,
    b: number,
    box: object({
      x: number,
      h: { type: 'number', ...active('/on === 1'), default: 1 },
    }),
  }),
  inject: {
    '#/properties/a': [{ when: 1, write: { '/box': { clear: 1 } } }],
    '#/properties/b': [
      { when: 1, write: { '/box': { give: { x: 3, h: 5 } } } },
    ],
  },
  initial: { on: 0, a: 0, b: 0, box: { h: 9, x: 4 } },
  steps: [
    { merge: { a: 1, b: 1 } },
    { set: ['on', 1] },
    { set: ['on', 0] },
    { set: ['on', 1] },
  ],
});
print('joint-values/aimed/appear-disappear-return', {
  schema: object({
    a: number,
    on: number,
    b: number,
    c: number,
    x: { type: 'number', ...active('/on === 1'), default: 1 },
    out: number,
  }),
  inject: {
    '#/properties/a': [{ when: 1, write: { '/on': 1, '/b': 1 } }],
    '#/properties/b': [{ when: 1, write: { '/on': 0, '/c': 1 } }],
    '#/properties/c': [{ when: 1, write: { '/on': 1, '/out': 3 } }],
    '#/properties/x': [{ when: 1, write: { '/out': 8 } }],
  },
  initial: { a: 0, on: 0, b: 0, c: 0 },
  steps: [
    { set: ['a', 1] },
    { set: ['on', 0] },
    { merge: { a: 0, b: 0, c: 0 } },
    { set: ['a', 1] },
  ],
});
print('joint-values/aimed/rollback', {
  schema: object({
    a: number,
    b: number,
    out: number,
    flag: { type: 'number', ...active('/b === 1'), default: 7 },
  }),
  inject: {
    '#/properties/a': [
      { when: 1, write: { '/b': 1, '/out': 10 } },
      { when: 2, write: { '/b': 2 } },
    ],
    '#/properties/b': [
      { when: 1, write: { '/a': 2 } },
      { when: 2, write: { '/a': 1 } },
    ],
  },
  initial: { a: 0, b: 0, out: 4 },
  steps: [
    { merge: { a: 1, out: 6 } },
    { set: ['out', 8] },
    { set: ['a', 1] },
    { set: ['out', 9] },
  ],
});
print('joint-values/row/2', {
  schema: object({
    on: number,
    out: number,
    rows: {
      type: 'array',
      prefixItems: [
        object(
          {
            p: number,
            h: { type: 'number', ...active('/rows/0/p === 1'), default: 10 },
            k: { type: 'number', default: 2 },
          },
          {
            allOf: [piece('./p === 1', { u: { type: 'number', default: 8 } })],
          },
        ),
      ],
      items: object(
        { p: number, h: when('/on === 1'), k: { type: 'number', default: 2 } },
        { allOf: [piece('./p === 1', { u: { type: 'number', default: 5 } })] },
      ),
    },
    calc: { type: 'number', controls: { derived: '/rows/0/p + 10' } },
  }),
  inject: {
    '#/properties/rows/prefixItems/0/properties/p': [
      { write: { '../k': { add: 14 }, '/out': 14, '../more': 16 } },
    ],
    '#/properties/rows/prefixItems/0/properties/h': [
      { write: { '/next': { add: 14 } } },
    ],
    '#/properties/rows/items/properties/p': [
      { write: { '../k': { add: 10 }, '/out': 13, '../more': 10 } },
    ],
  },
  initial: {
    on: 0,
    rows: [
      { p: 1, h: 18 },
      { p: 0, h: 3 },
    ],
  },
  steps: [
    { insert: ['rows', 0, { p: 1, h: 8 }] },
    { set: ['on', 1] },
    { remove: ['rows', 0] },
    { set: [['rows', 0, 'p'], 1] },
  ],
});
print('joint-values/row/135', {
  schema: object({
    on: number,
    out: number,
    rows: {
      type: 'array',
      prefixItems: [
        object(
          {
            p: number,
            h: when('../p === 1'),
            k: { type: 'number', default: 2 },
          },
          {
            allOf: [piece('./p === 1', { u: { type: 'number', default: 19 } })],
          },
        ),
      ],
      items: object(
        {
          p: number,
          h: when('/rows/1/p === 1'),
          k: { type: 'number', default: 7 },
        },
        { allOf: [piece('./p === 1', { u: { type: 'number', default: 12 } })] },
      ),
    },
    calc: { type: 'number', controls: { derived: '/rows/0/p + 18' } },
  }),
  inject: {
    '#/properties/rows/prefixItems/0/properties/p': [
      { write: { '../k': { add: 6 }, '/out': 2, '../more': 16 } },
    ],
    '#/properties/rows/prefixItems/0/properties/h': [
      { write: { '/next': { add: 2 } } },
    ],
    '#/properties/rows/items/properties/p': [
      { write: { '../k': { add: 7 }, '/out': 7, '../more': 3 } },
    ],
  },
  initial: {
    on: 0,
    rows: [
      { p: 1, h: 19 },
      { p: 0, h: 11 },
    ],
  },
  steps: [
    { insert: ['rows', 0, { p: 1, h: 11 }] },
    { set: ['on', 1] },
    { remove: ['rows', 0] },
    { set: [['rows', 0, 'p'], 0] },
  ],
});
print('joint-values/row/253', {
  schema: object({
    on: number,
    out: number,
    rows: {
      type: 'array',
      prefixItems: [
        object(
          {
            p: number,
            h: when('/rows/0/p === 1'),
            k: { type: 'number', default: 8 },
          },
          {
            allOf: [piece('/on === 1', { u: { type: 'number', default: 11 } })],
          },
        ),
      ],
      items: object(
        {
          p: number,
          h: when('/rows/0/p === 1'),
          k: { type: 'number', default: 13 },
        },
        { allOf: [piece('/on === 1', { u: { type: 'number', default: 12 } })] },
      ),
    },
    calc: { type: 'number', controls: { derived: '/rows/0/p + 3' } },
  }),
  inject: {
    '#/properties/rows/prefixItems/0/properties/p': [
      { write: { '../k': { add: 4 }, '/out': 8, '../more': 12 } },
    ],
    '#/properties/rows/prefixItems/0/properties/h': [
      { write: { '/next': { add: 5 } } },
    ],
    '#/properties/rows/items/properties/p': [
      { write: { '../k': { add: 15 }, '/out': 2, '../u': 18 } },
    ],
  },
  initial: {
    on: 1,
    rows: [
      { p: 1, h: 10 },
      { p: 0, h: 10 },
    ],
  },
  steps: [
    { insert: ['rows', 0, { p: 1, h: 17 }] },
    { set: ['on', 0] },
    { remove: ['rows', 0] },
    { set: [['rows', 0, 'p'], 1] },
    {
      set: [
        'rows',
        [
          { p: 0, h: 10 },
          { p: 1, h: 10 },
        ],
      ],
    },
  ],
});
print('joint-values/row/265', {
  schema: object({
    on: number,
    out: number,
    rows: {
      type: 'array',
      prefixItems: [
        object(
          {
            p: number,
            h: { type: 'number', ...active('../p === 1'), default: 3 },
            k: { type: 'number', default: 15 },
          },
          {
            allOf: [piece('./p === 1', { u: { type: 'number', default: 4 } })],
          },
        ),
      ],
      items: object(
        {
          p: number,
          h: { type: 'number', ...active('../p === 1'), default: 9 },
          k: { type: 'number', default: 13 },
        },
        { allOf: [piece('./p === 1', { u: { type: 'number', default: 7 } })] },
      ),
    },
    calc: { type: 'number', controls: { derived: '/rows/0/p + 10' } },
  }),
  inject: {
    '#/properties/rows/prefixItems/0/properties/p': [
      { write: { '../k': { add: 11 }, '/out': 18, '../more': 5 } },
    ],
    '#/properties/rows/prefixItems/0/properties/h': [
      { write: { '/next': { add: 6 } } },
    ],
    '#/properties/rows/items/properties/p': [
      { write: { '../k': { add: 11 }, '/out': 18, '../u': 8 } },
    ],
  },
  initial: {
    on: 1,
    rows: [
      { p: 1, h: 2 },
      { p: 0, h: 9 },
    ],
  },
  steps: [
    { insert: ['rows', 0, { p: 1, h: 6 }] },
    { set: ['on', 0] },
    { remove: ['rows', 0] },
    { set: [['rows', 0, 'p'], 0] },
  ],
});
print('joint-values/row/308', {
  schema: object({
    on: number,
    out: number,
    rows: {
      type: 'array',
      prefixItems: [
        object(
          {
            p: number,
            h: { type: 'number', ...active('/rows/0/p === 1'), default: 11 },
            k: { type: 'number', default: 15 },
          },
          {
            allOf: [piece('/on === 1', { u: { type: 'number', default: 7 } })],
          },
        ),
      ],
      items: object(
        {
          p: number,
          h: { type: 'number', ...active('/rows/1/p === 1'), default: 17 },
          k: { type: 'number', default: 13 },
        },
        { allOf: [piece('./p === 1', { u: { type: 'number', default: 19 } })] },
      ),
    },
    calc: { type: 'number', controls: { derived: '/rows/0/p + 9' } },
  }),
  inject: {
    '#/properties/rows/prefixItems/0/properties/p': [
      { write: { '../k': { add: 13 }, '/out': 8, '../more': 16 } },
    ],
    '#/properties/rows/prefixItems/0/properties/h': [
      { write: { '/next': { add: 3 } } },
    ],
    '#/properties/rows/items/properties/p': [
      { write: { '../k': { add: 8 }, '/out': 10, '../u': 11 } },
    ],
  },
  initial: {
    on: 0,
    rows: [
      { p: 1, h: 13 },
      { p: 0, h: 12 },
    ],
  },
  steps: [
    { insert: ['rows', 0, { p: 1, h: 18 }] },
    { set: ['on', 1] },
    { remove: ['rows', 0] },
    { set: [['rows', 0, 'p'], 0] },
    {
      set: [
        'rows',
        [
          { p: 0, h: 12 },
          { p: 1, h: 13 },
        ],
      ],
    },
  ],
});
print('joint-values/row/316', {
  schema: object({
    on: number,
    out: number,
    rows: {
      type: 'array',
      prefixItems: [
        object(
          {
            p: number,
            h: { type: 'number', ...active('../p === 1'), default: 16 },
            k: { type: 'number', default: 2 },
          },
          {
            allOf: [piece('/on === 1', { u: { type: 'number', default: 8 } })],
          },
        ),
      ],
      items: object(
        {
          p: number,
          h: { type: 'number', ...active('/rows/0/p === 1'), default: 11 },
          k: { type: 'number', default: 2 },
        },
        { allOf: [piece('./p === 1', { u: { type: 'number', default: 12 } })] },
      ),
    },
    calc: { type: 'number', controls: { derived: '/rows/0/p + 2' } },
  }),
  inject: {
    '#/properties/rows/prefixItems/0/properties/p': [
      { write: { '../k': { add: 13 }, '/out': 12, '../u': 2 } },
    ],
    '#/properties/rows/prefixItems/0/properties/h': [
      { write: { '/next': { add: 15 } } },
    ],
    '#/properties/rows/items/properties/p': [
      { write: { '../k': { add: 17 }, '/out': 6, '../u': 11 } },
    ],
  },
  initial: {
    on: 1,
    rows: [
      { p: 1, h: 12 },
      { p: 0, h: 3 },
    ],
  },
  steps: [
    { insert: ['rows', 0, { p: 1, h: 8 }] },
    { set: ['on', 0] },
    { remove: ['rows', 0] },
    { set: [['rows', 0, 'p'], 1] },
    {
      set: [
        'rows',
        [
          { p: 0, h: 3 },
          { p: 1, h: 12 },
        ],
      ],
    },
  ],
});
print('joint-values/row/320', {
  schema: object({
    on: number,
    out: number,
    rows: {
      type: 'array',
      prefixItems: [
        object(
          {
            p: number,
            h: when('../p === 1'),
            k: { type: 'number', default: 10 },
          },
          {
            allOf: [piece('./p === 1', { u: { type: 'number', default: 19 } })],
          },
        ),
      ],
      items: object(
        {
          p: number,
          h: { type: 'number', ...active('/rows/0/p === 1'), default: 18 },
          k: { type: 'number', default: 6 },
        },
        { allOf: [piece('/on === 1', { u: { type: 'number', default: 10 } })] },
      ),
    },
    calc: { type: 'number', controls: { derived: '/rows/0/p + 18' } },
  }),
  inject: {
    '#/properties/rows/prefixItems/0/properties/p': [
      { write: { '../k': { add: 7 }, '/out': 2, '../u': 17 } },
    ],
    '#/properties/rows/prefixItems/0/properties/h': [
      { write: { '/next': { add: 19 } } },
    ],
    '#/properties/rows/items/properties/p': [
      { write: { '../k': { add: 12 }, '/out': 6, '../h': 7 } },
    ],
  },
  initial: {
    on: 1,
    rows: [
      { p: 1, h: 7 },
      { p: 0, h: 2 },
    ],
  },
  steps: [
    { insert: ['rows', 0, { p: 1, h: 10 }] },
    { set: ['on', 0] },
    { remove: ['rows', 0] },
    { set: [['rows', 0, 'p'], 0] },
    {
      set: [
        'rows',
        [
          { p: 0, h: 2 },
          { p: 1, h: 7 },
        ],
      ],
    },
  ],
});
print('joint-values/row/324', {
  schema: object({
    on: number,
    out: number,
    rows: {
      type: 'array',
      prefixItems: [
        object(
          {
            p: number,
            h: when('../p === 1'),
            k: { type: 'number', default: 4 },
          },
          {
            allOf: [piece('./p === 1', { u: { type: 'number', default: 5 } })],
          },
        ),
      ],
      items: object(
        {
          p: number,
          h: when('/rows/1/p === 1'),
          k: { type: 'number', default: 17 },
        },
        { allOf: [piece('./p === 1', { u: { type: 'number', default: 8 } })] },
      ),
    },
    calc: { type: 'number', controls: { derived: '/rows/0/p + 8' } },
  }),
  inject: {
    '#/properties/rows/prefixItems/0/properties/p': [
      { write: { '../k': { add: 5 }, '/out': 9, '../more': 3 } },
    ],
    '#/properties/rows/prefixItems/0/properties/h': [
      { write: { '/next': { add: 2 } } },
    ],
    '#/properties/rows/items/properties/p': [
      { write: { '../k': { add: 7 }, '/out': 8, '../u': 13 } },
    ],
  },
  initial: {
    on: 0,
    rows: [
      { p: 1, h: 8 },
      { p: 0, h: 17 },
    ],
  },
  steps: [
    { insert: ['rows', 0, { p: 1, h: 13 }] },
    { set: ['on', 1] },
    { remove: ['rows', 0] },
    { set: [['rows', 0, 'p'], 1] },
    {
      set: [
        'rows',
        [
          { p: 0, h: 17 },
          { p: 1, h: 8 },
        ],
      ],
    },
  ],
});
print('questions/fragment-with-its-key/caller', {
  schema: object({
    s: number,
    b: object({ p: number }, { allOf: [piece('./p === 2', { u: number })] }),
  }),
  initial: {},
  steps: [{ merge: { b: { p: 2, u: 5 } } }],
});
print('questions/fragment-with-its-key/handler', {
  schema: object({
    s: number,
    b: object({ p: number }, { allOf: [piece('./p === 2', { u: number })] }),
  }),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/b': { give: { p: 2, u: 5 } } } }],
  },
  initial: {},
  steps: [{ set: ['s', 1] }],
});
print('questions/fragment-with-its-key/handler-over-an-object', {
  schema: object({
    s: number,
    b: object({ p: number }, { allOf: [piece('./p === 2', { u: number })] }),
  }),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/b': { give: { p: 2, u: 5 } } } }],
  },
  initial: { b: { p: 0 } },
  steps: [{ set: ['s', 1] }],
});
print('questions/fragment-with-its-key/caller-over-an-object', {
  schema: object({
    s: number,
    b: object({ p: number }, { allOf: [piece('./p === 2', { u: number })] }),
  }),
  initial: { b: { p: 0 } },
  steps: [{ merge: { b: { p: 2, u: 5 } } }],
});
print('questions/hidden-in-nothing/handler-path', {
  schema: object({
    s: number,
    on: number,
    b: object({ a: number, h: when('/on === 1') }),
  }),
  inject: { '#/properties/s': [{ when: 1, write: { '/b/h': 5 } }] },
  initial: { on: 0 },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('questions/hidden-in-nothing/caller-merge', {
  schema: object({
    s: number,
    on: number,
    b: object({ a: number, h: when('/on === 1') }),
  }),
  initial: { on: 0 },
  steps: [{ merge: { b: { h: 5 } } }, { set: ['on', 1] }],
});
print('questions/hidden-in-an-object/handler-path', {
  schema: object({
    s: number,
    on: number,
    b: object({ a: number, h: when('/on === 1') }),
  }),
  inject: { '#/properties/s': [{ when: 1, write: { '/b/h': 5 } }] },
  initial: { on: 0, b: { a: 1 } },
  steps: [{ set: ['s', 1] }, { set: ['on', 1] }],
});
print('questions/hidden-in-an-object/caller-merge', {
  schema: object({
    s: number,
    on: number,
    b: object({ a: number, h: when('/on === 1') }),
  }),
  initial: { on: 0, b: { a: 1 } },
  steps: [{ merge: { b: { h: 5 } } }, { set: ['on', 1] }],
});
print('questions/list-replaced/handler', {
  schema: object({
    s: number,
    l: list(object({ q: { type: 'number', default: 7 } })),
  }),
  inject: { '#/properties/s': [{ when: 1, write: { '/l': { give: [{}] } } }] },
  initial: { l: [{ q: 3 }] },
  steps: [{ set: ['s', 1] }],
});
print('questions/list-replaced/caller', {
  schema: object({
    s: number,
    l: list(object({ q: { type: 'number', default: 7 } })),
  }),
  initial: { l: [{ q: 3 }] },
  steps: [{ set: ['l', [{}]] }],
});
print('questions/list-replaced-longer/handler', {
  schema: object({
    s: number,
    l: list(object({ q: { type: 'number', default: 7 } })),
  }),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/l': { give: [{}, {}] } } }],
  },
  initial: { l: [{ q: 3 }] },
  steps: [{ set: ['s', 1] }],
});
print('questions/list-kept-hidden/handler', {
  schema: object({
    s: number,
    l: list(
      object({
        q: number,
        c: { type: 'number', default: 7, ...active('../q === 1') },
      }),
    ),
  }),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/l': { give: [{ q: 0 }] } } }],
  },
  initial: { l: [{ q: 1, c: 4 }] },
  steps: [{ set: ['s', 1] }, { set: [['l', 0, 'q'], 1] }],
});
print('questions/list-kept-hidden/caller', {
  schema: object({
    s: number,
    l: list(
      object({
        q: number,
        c: { type: 'number', default: 7, ...active('../q === 1') },
      }),
    ),
  }),
  initial: { l: [{ q: 1, c: 4 }] },
  steps: [{ set: ['l', [{ q: 0 }]] }, { set: [['l', 0, 'q'], 1] }],
});
print('questions/fragment-with-its-key/own-active', {
  schema: object({
    s: number,
    b: object({ p: number, u: when('../p === 2') }),
  }),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/b': { give: { p: 2, u: 5 } } } }],
  },
  initial: {},
  steps: [{ set: ['s', 1] }],
});
print('questions/fragment-with-its-key/own-active-over-an-object', {
  schema: object({
    s: number,
    b: object({ p: number, u: when('../p === 2') }),
  }),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/b': { give: { p: 2, u: 5 } } } }],
  },
  initial: { b: { p: 0 } },
  steps: [{ set: ['s', 1] }],
});
print('questions/fragment-with-its-key/handler-of-the-key', {
  schema: object({
    s: number,
    b: object({ p: number }, { allOf: [piece('./p === 2', { u: number })] }),
  }),
  inject: {
    '#/properties/s': [{ when: 1, write: { '/b/p': 2 } }],
    '#/properties/b/properties/p': [{ when: 2, write: { '../u': 5 } }],
  },
  initial: {},
  steps: [{ set: ['s', 1] }],
});
