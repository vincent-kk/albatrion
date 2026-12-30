/**
 * Print the forms of the origin `container-handlers`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/container-handlers.mjs`. Nothing is drawn. A handler and a formula read the whole
 * value of a field, so a change below an object or a list wakes them, and a text, null and a truth value are values like a number.
 *
 * The first group has a handler on a container: `<host>/<place>/<state>/<handler>/<change>`.
 *
 * host     object, deep (an object in it), numbers, texts, rows (objects), lists (lists in the list), tuple
 * place    root (a property of the form), nested (in an object), row (in the rows of a list)
 * state    plain; child (a part of the container waits for `/on`); hidden (the container waits for it); trimmed (an output
 *          option leaves a part out of the value)
 * handler  marks (writes 1 to `/out` and the value it sees to `/copy`), typed (`/copy` is declared like the host), beside (a
 *          field below has a handler for the same target), inside (writes to a field below its own)
 * change   what the inputs do. Each sets `/out` to 5 before it changes the container, so a handler that runs again shows.
 *
 * A fourth state, `nullable`, has one handler that tells null apart, and inputs that take the container to null and back.
 *
 * The others: `owner/…` the form, a row and a list of a row have the handler; `when/…` a handler tells a text, null and a truth
 * value apart; `chain/…` a handler copies a container to a field with a handler; `formula/…` a formula copies, adds to or
 * multiplies such a value; `position/…` a formula and a condition read a position of a list by any row of digits.
 */
const NUMBER = { type: 'number' };
const TEXT = { type: 'string' };
const object = (properties) => ({ type: 'object', properties });
const list = (items) => ({ type: 'array', items });
const nullable = ({ type, ...rest }) => ({ type: [type, 'null'], ...rest });
const WAITS = { controls: { active: '/on === 1' } };

/**
 * Each host: its schema, the same with a part that waits and with a trimming option, its value, a number below it (`inner`),
 * one that never waits (`beside`), and the inputs that change it.
 */
const HOSTS = {
  object: {
    schema: object({ a: NUMBER, b: NUMBER }),
    child: object({ a: NUMBER, b: { ...NUMBER, ...WAITS } }),
    trimmed: object({
      a: NUMBER,
      b: { type: ['number', 'null'], options: { omitEmpty: true } },
      t: { ...TEXT, options: { omitEmpty: true } },
    }),
    value: { a: 1, b: 2 },
    inner: ['a'],
    changes: {
      below: [['set', ['a'], 3]],
      same: [['set', ['a'], 1]],
      deleted: [['delete', ['b']]],
      'to nothing': [
        ['delete', ['a']],
        ['delete', ['b']],
      ],
    },
    trims: {
      'null below': [['set', ['b'], null]],
      'empty below': [['set', ['t'], '']],
      'shown below': [['set', ['t'], 'x']],
    },
  },
  deep: {
    schema: object({
      c: object({ a: NUMBER, d: object({ e: NUMBER }) }),
      b: NUMBER,
    }),
    child: object({
      c: object({ a: NUMBER, d: { ...object({ e: NUMBER }), ...WAITS } }),
      b: NUMBER,
    }),
    trimmed: object({
      c: object({
        a: NUMBER,
        d: { ...object({ e: NUMBER }), options: { omitEmpty: true } },
      }),
      b: NUMBER,
    }),
    value: { c: { a: 1, d: { e: 2 } }, b: 4 },
    inner: ['c', 'a'],
    changes: {
      below: [['set', ['c', 'd', 'e'], 3]],
      beside: [['set', ['b'], 3]],
      deleted: [['delete', ['c', 'd', 'e']]],
    },
    trims: { 'empty below': [['delete', ['c', 'd', 'e']]] },
  },
  numbers: {
    schema: list(NUMBER),
    child: {
      type: 'array',
      prefixItems: [NUMBER, { ...NUMBER, ...WAITS }],
      items: NUMBER,
    },
    trimmed: {
      ...list(nullable(NUMBER)),
      options: { omitTrailingEmpty: true },
    },
    value: [1, 2],
    inner: [0],
    changes: {
      below: [['set', [0], 3]],
      pushed: [['push', [], 3]],
      inserted: [['insert', [], 0, 3]],
      removed: [['remove', [], 0]],
      popped: [['pop', []]],
      cleared: [['clear', []]],
      replaced: [['set', [], [1, 2, 3]]],
      'same length': [['set', [], [2, 1]]],
      'a gap': [['push', []]],
    },
    trims: {
      'null at the end': [['push', [], null]],
      'null inside': [['insert', [], 0, null]],
      'last to null': [['set', [1], null]],
    },
  },
  texts: {
    schema: list(TEXT),
    trimmed: { ...list(TEXT), options: { omitTrailingEmpty: true } },
    value: ['x', 'y'],
    inner: [0],
    changes: {
      below: [['set', [1], 'z']],
      swapped: [
        ['remove', [], 0],
        ['push', [], 'x'],
      ],
    },
    trims: { 'empty at the end': [['push', [], '']] },
  },
  rows: {
    schema: list(object({ a: NUMBER })),
    child: list(object({ a: NUMBER, b: { ...NUMBER, ...WAITS, default: 7 } })),
    trimmed: list(
      object({ a: NUMBER, t: { ...TEXT, options: { omitEmpty: true } } }),
    ),
    value: [{ a: 1 }, { a: 2 }],
    inner: [0, 'a'],
    changes: {
      below: [['set', [1, 'a'], 3]],
      pushed: [['push', [], { a: 3 }]],
      inserted: [['insert', [], 0, { a: 3 }]],
      removed: [['remove', [], 0]],
      moved: [
        ['remove', [], 0],
        ['push', [], { a: 1 }],
      ],
      'an empty row': [['push', []]],
    },
    trims: {
      'empty below': [['set', [0, 't'], '']],
      'shown below': [['set', [0, 't'], 'x']],
    },
  },
  lists: {
    schema: list(list(NUMBER)),
    child: list({
      type: 'array',
      prefixItems: [NUMBER, { ...NUMBER, ...WAITS }],
      items: NUMBER,
    }),
    trimmed: list({
      ...list(nullable(NUMBER)),
      options: { omitTrailingEmpty: true },
    }),
    value: [[1], [2, 3]],
    inner: [1, 0],
    changes: {
      below: [['set', [1, 0], 5]],
      pushed: [['push', [0], 3]],
      removed: [['remove', [1], 0]],
      'whole row': [['remove', [], 0]],
    },
    trims: { 'null at the end': [['push', [1], null]] },
  },
  tuple: {
    schema: { type: 'array', prefixItems: [NUMBER, object({ a: NUMBER })] },
    child: {
      type: 'array',
      prefixItems: [NUMBER, { ...object({ a: NUMBER }), ...WAITS }],
    },
    trimmed: {
      type: 'array',
      prefixItems: [NUMBER, nullable(object({ a: NUMBER }))],
      options: { omitTrailingEmpty: true },
    },
    value: [1, { a: 2 }],
    inner: [1, 'a'],
    beside: [0],
    changes: {
      below: [['set', [1, 'a'], 3]],
      first: [['set', [0], 3]],
      beyond: [['push', [], 9]],
      popped: [['pop', []]],
    },
    trims: { 'null at the end': [['set', [1], null]] },
  },
};

/** Where the container stands: the properties of the form, its value there, its address and the pointer to its schema. */
const PLACES = {
  root: (schema, value) => ({
    properties: { p: schema },
    value: { p: value },
    at: ['p'],
    pointer: '#/properties/p',
  }),
  nested: (schema, value) => ({
    properties: { o: object({ p: schema }) },
    value: { o: { p: value } },
    at: ['o', 'p'],
    pointer: '#/properties/o/properties/p',
  }),
  row: (schema, value) => ({
    properties: { l: list(object({ p: schema })) },
    value: { l: [{ p: value }, { p: value }] },
    at: ['l', 1, 'p'],
    pointer: '#/properties/l/items/properties/p',
  }),
};

const FIRE = { set: ['out', 5] };
const show = (on) => ({ set: ['on', on] });
const RETURN = [show(0), FIRE, show(1), FIRE, show(0)];
const print = (name, form) =>
  console.log(JSON.stringify({ name: `container-handlers/${name}`, ...form }));

/** Write the inputs of one change, each after `/out` has been set to 5. */
const inputs = (at, change) =>
  change.flatMap(([mode, path, ...args]) => [
    FIRE,
    { [mode]: [[...at, ...path], ...args] },
  ]);

/** The pointer to the declaration of a field below a host. */
const pointTo = (schema, path) => {
  let field = schema;
  let pointer = '';
  for (const name of path) {
    const way =
      typeof name === 'string'
        ? ['properties', name]
        : field.prefixItems?.[name]
          ? ['prefixItems', name]
          : ['items'];
    for (const part of way) field = field[part];
    pointer += '/' + way.join('/');
  }
  return pointer;
};

for (const [
  host,
  { schema, child, trimmed, value, inner, beside = inner, changes, trims },
] of Object.entries(HOSTS))
  for (const [place, settle] of Object.entries(PLACES)) {
    const { at } = settle(schema, value);
    const states = {
      plain: [schema, changes],
      child: child && [
        child,
        {
          'leaves and returns': RETURN,
          'changes beside': [
            show(0),
            FIRE,
            { set: [[...at, ...beside], 8] },
            FIRE,
            show(1),
          ],
          ...changes,
        },
      ],
      hidden: [
        { ...schema, ...WAITS },
        {
          'leaves and returns': RETURN,
          'returns and changes': [
            show(0),
            show(1),
            ...inputs(at, changes.below),
          ],
        },
      ],
      trimmed: [trimmed, { below: changes.below, ...trims }],
    };
    for (const [state, entry] of Object.entries(states)) {
      if (!entry) continue;
      const [field, stateChanges] = entry;
      const { properties, value: data, pointer } = settle(field, value);
      const marks = { write: { '/out': 1, '/copy': { seen: 1 } } };
      const handlers = {
        marks: [{}, { [pointer]: [marks] }],
        typed: [{ copy: schema }, { [pointer]: [marks] }],
        beside: [
          {},
          {
            [pointer]: [marks],
            [pointer + pointTo(field, inner)]: [
              { write: { '/out': { add: 10 } } },
            ],
          },
        ],
        inside: [
          {},
          {
            [pointer]: [{ write: { '/out': 1, ['./' + inner.join('/')]: 8 } }],
          },
        ],
      };
      for (const [handler, [more, inject]] of Object.entries(handlers))
        for (const [name, change] of Object.entries(stateChanges))
          print(`${host}/${place}/${state}/${handler}/${name}`, {
            schema: object({ on: NUMBER, ...properties, out: NUMBER, ...more }),
            inject,
            initial: { on: 1, ...data },
            steps: Array.isArray(change[0])
              ? inputs(at, change)
              : [FIRE, ...change],
          });
    }
    if (place === 'row') continue;
    const wrap = (own) => (place === 'root' ? { p: own } : { o: { p: own } });
    const { properties, pointer } = settle(nullable(schema), value);
    const form = {
      schema: object({ ...properties, out: NUMBER }),
      inject: {
        [pointer]: [
          { when: null, write: { '/out': 2, '/copy': { seen: 1 } } },
          { write: { '/out': 1, '/copy': { seen: 1 } } },
        ],
      },
    };
    const back = [
      FIRE,
      { merge: wrap(null) },
      FIRE,
      { merge: wrap(null) },
      FIRE,
      { merge: wrap(value) },
      FIRE,
      { merge: wrap(value) },
    ];
    print(`${host}/${place}/nullable/null and back`, {
      ...form,
      initial: wrap(value),
      steps: back,
    });
    print(`${host}/${place}/nullable/from null`, {
      ...form,
      initial: wrap(null),
      steps: back.slice(4),
    });
    print(`${host}/${place}/nullable/from nothing`, {
      ...form,
      initial: {},
      steps: back.slice(4),
    });
    print(`${host}/${place}/nullable/overwritten`, {
      ...form,
      initial: wrap(value),
      steps: [
        FIRE,
        { overwrite: { ...wrap(value), out: 6 } },
        { overwrite: {} },
      ],
    });
  }

// The form itself, a row and a row's list as the host: their handlers see what the rows below them hold.
const ROWS = { l: list(object({ a: NUMBER, r: list(NUMBER) })) };
const ROW_VALUE = {
  l: [
    { a: 1, r: [1] },
    { a: 2, r: [2] },
  ],
};
const ROW_CHANGES = {
  below: [{ set: [['l', 0, 'a'], 3] }],
  'below twice': [
    { set: [['l', 0, 'r', 0], 3] },
    FIRE,
    { set: [['l', 1, 'r', 0], 3] },
  ],
  inserted: [{ insert: [['l'], 0, { a: 3, r: [3] }] }],
  removed: [{ remove: [['l'], 0] }],
  'the same row again': [
    { remove: [['l'], 1] },
    FIRE,
    { push: [['l'], { a: 2, r: [2] }] },
  ],
  replaced: [
    {
      set: [
        ['l'],
        [
          { a: 2, r: [2] },
          { a: 1, r: [1] },
        ],
      ],
    },
  ],
};
for (const [name, pointer] of Object.entries({
  form: '#',
  row: '#/properties/l/items',
  'list of a row': '#/properties/l/items/properties/r',
}))
  for (const [change, steps] of Object.entries(ROW_CHANGES))
    print(`owner/${name}/${change}`, {
      schema: object({
        ...ROWS,
        out: NUMBER,
        last: name === 'list of a row' ? list(NUMBER) : object({}),
      }),
      inject: {
        [pointer]: [
          {
            write:
              name === 'form'
                ? { '/out': 1 }
                : { '/out': 1, '/last': { seen: 1 } },
          },
        ],
      },
      initial: ROW_VALUE,
      steps: [FIRE, ...steps],
    });

// A handler that tells the kinds of a value apart, and a chain through a copied container.
const KINDS = {
  text: [TEXT, 'x', ['y', '', 'x']],
  'text or null': [nullable(TEXT), null, ['x', null, '', null]],
  truth: [{ type: 'boolean' }, true, [false, true]],
  'number or null': [nullable(NUMBER), 0, [null, 0, 1, null]],
  'any scalar': [
    { type: ['number', 'string', 'boolean', 'null'] },
    1,
    ['1', true, null, 1, false, ''],
  ],
};
for (const [kind, [field, first, values]] of Object.entries(KINDS)) {
  const form = {
    schema: object({ s: field, out: NUMBER }),
    steps: values.flatMap((value) => [
      FIRE,
      { set: ['s', value] },
      FIRE,
      { set: ['s', value] },
    ]),
  };
  const rows = [
    { when: null, write: { '/out': 1 } },
    { when: 'x', write: { '/out': 2 } },
    { when: true, write: { '/out': 3 } },
    { when: 1, write: { '/out': 4 } },
    { write: { '/out': 9, '/copy': { seen: 1 } } },
  ];
  for (const [start, initial] of Object.entries({
    given: { s: first },
    nothing: {},
  }))
    print(`when/${kind}/${start}`, {
      ...form,
      inject: { '#/properties/s': rows },
      initial,
      steps: [...form.steps, FIRE, { delete: ['s'] }],
    });
}
for (const [name, field, value, change] of [
  ['object', object({ a: NUMBER }), { a: 1 }, { set: [['p', 'a'], 2] }],
  ['list', list(NUMBER), [1], { push: [['p'], 2] }],
])
  print(`chain/${name}`, {
    schema: object({ p: field, q: field, out: NUMBER }),
    inject: {
      '#/properties/p': [{ write: { '/q': { seen: 1 } } }],
      '#/properties/q': [{ write: { '/out': 1 } }],
    },
    initial: { p: value },
    steps: [
      FIRE,
      change,
      FIRE,
      { merge: { q: value } },
      FIRE,
      { merge: { p: value } },
    ],
  });

// Formulas: what is read, what is done with it and the field that takes the result.
const READ = {
  text: [TEXT, 'a', ['b', '', '7']],
  'text or null': [nullable(TEXT), null, ['a', null]],
  'number or null': [nullable(NUMBER), 2, [null, 3]],
  truth: [{ type: 'boolean' }, true, [false]],
  null: [{ type: 'null' }, null, []],
  object: [object({ a: NUMBER }), { a: 1 }, []],
  list: [list(NUMBER), [1, 2], [[3], []]],
};
const TARGETS = {
  number: NUMBER,
  text: TEXT,
  truth: { type: 'boolean' },
  'text or null': nullable(TEXT),
  'any scalar': { type: ['number', 'string', 'boolean', 'null'] },
  // The engine still refuses a formula on a container by name; it judges these as soon as it serves them.
  object: object({ a: NUMBER }),
  list: list(NUMBER),
};
for (const [read, [field, first, values]] of Object.entries(READ))
  for (const [operation, formula] of Object.entries({
    copy: '../s',
    'plus one': '../s + 1',
    'times two': '../s * 2',
  }))
    for (const [target, declared] of Object.entries(TARGETS)) {
      const below =
        read === 'object'
          ? [{ set: [['s', 'a'], 2] }]
          : read === 'list'
            ? [{ push: [['s'], 4] }]
            : [];
      const steps = [
        ...below,
        ...values.map((value) => ({ set: ['s', value] })),
        { delete: ['s'] },
        { merge: { s: first } },
      ];
      print(`formula/${read}/${operation}/${target}`, {
        schema: object({
          s: field,
          d: { ...declared, controls: { derived: formula } },
        }),
        initial: { s: first },
        steps,
      });
    }

// A position is a canonical row of digits. Any other row of digits is a name, which a list does not have.
for (const digits of [
  '0',
  '1',
  '01',
  '00',
  '001',
  '2',
  '9',
  '10',
  '99999999999999999999',
])
  for (const [way, path] of Object.entries({
    absolute: `/a/${digits}`,
    relative: `../a/${digits}`,
    below: `/r/${digits}/v`,
  })) {
    const properties = { a: list(NUMBER), r: list(object({ v: NUMBER })) };
    const initial = { a: [4, 5], r: [{ v: 4 }, { v: 5 }] };
    const steps = [
      { set: [['a', 1], 6] },
      { set: [['r', 1, 'v'], 6] },
      { push: [['a'], 7] },
      { remove: [['a'], 0] },
    ];
    print(`position/formula/${way}/${digits}`, {
      schema: object({
        ...properties,
        d: { ...NUMBER, controls: { derived: path } },
      }),
      initial,
      steps,
    });
    print(`position/condition/${way}/${digits}`, {
      schema: object({
        ...properties,
        d: { ...NUMBER, default: 1, controls: { active: `${path} === 6` } },
      }),
      initial,
      steps,
    });
  }
