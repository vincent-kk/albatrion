/**
 * Print the forms of the origin `handler-conditions`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/handler-conditions.mjs`. They are the shapes in which a handler's write
 * meets a condition: every combination of the axes below.
 *
 * target    declared  the field `h` of the host
 *           undeclared the key `x` of the host, which no declaration that always applies gives
 *           row       the first row of the host's list `r`, given whole
 *           whole     the host's object `c`, given whole
 *           hidden    the field `h` in the host's object `c`, which waits for `/show` during the whole write
 * condition target    the target itself appears with `/on`
 *           parent    the container around the target appears with it
 *           sibling   a fragment beside it appears with it and declares `u`, default 8, which the write gives as well
 * turn      same      the handler that writes the target also writes `/on`
 *           next      it writes `/k`, whose handler writes `/on` one wave later
 * direction opening or closing
 * stood     nothing, own (a value of the load), null, other (an earlier handler of the same wave wrote there)
 * nesting   flat `/b`, nested `/o/b`, row `/l/0`, recursive `/tree/next/0`, or inner: that row, whose own field has the handler
 *
 * A second group varies who has the handler, `owner/…`, because the first one only has handlers on fields that always
 * show: the place of the declaration, `/on` at the load, and whether the field has its value or takes it as a default.
 * The handler gives `/a` a number when it sees 3; the steps clear `/a`, so a second run shows.
 * A third group, `repair/…`, is written by hand: what a wave does to the connection between a container and the values
 * its hidden fields keep, and to a name whose fragment ends.
 */
const TARGETS = ['declared', 'undeclared', 'row', 'whole', 'hidden'];
const CONDITIONS = ['target', 'parent', 'sibling'];
const TURNS = ['same', 'next'];
const DIRECTIONS = ['opening', 'closing'];
const STOOD = ['nothing', 'own', 'null', 'other'];
const NESTINGS = ['flat', 'nested', 'row', 'recursive', 'inner'];

const N = { type: 'number' };
const ACTIVE = { controls: { active: '/on === 1' } };
const SHOWN = { controls: { active: '/show === 1' } };
const SIBLING = { ...ACTIVE, properties: { u: { ...N, default: 8 } } };

/** The declarations of the host around the target, its value at the load, and the writes of the two handlers. */
function createHost(target, condition, stood) {
  const isNull = stood === 'null';
  const number = isNull ? { type: ['number', 'null'] } : N;
  const object = isNull ? { type: ['object', 'null'] } : { type: 'object' };
  const at = (place) => (condition === place ? ACTIVE : {});
  const fragment = condition === 'sibling' ? { allOf: [SIBLING] } : {};
  const extra = condition === 'sibling';
  const has = (own) => (stood === 'own' ? own : isNull ? null : undefined);
  const put = (key, value) => (value === undefined ? {} : { [key]: value });
  switch (target) {
    case 'declared':
      return {
        properties: { h: { ...number, ...at('target') } },
        ...fragment,
        value: put('h', has(3)),
        write: { h: 5, ...(extra ? { u: 6 } : {}) },
        other: { h: 4 },
      };
    case 'undeclared':
      return {
        properties: {},
        ...(condition === 'target'
          ? { allOf: [{ ...ACTIVE, properties: { x: number } }] }
          : fragment),
        value: put('x', has(3)),
        write: { x: 5, ...(extra ? { u: 6 } : {}) },
        other: { x: 4 },
      };
    case 'row': {
      const items = { ...object, properties: { q: N }, ...fragment };
      const list = { type: 'array' };
      return {
        properties: {
          r:
            condition === 'target'
              ? { ...list, allOf: [{ ...ACTIVE, items }] }
              : { ...list, items, ...at('parent') },
        },
        value:
          stood === 'nothing' || stood === 'other'
            ? { r: [] }
            : { r: [has({ q: 3, w: 1 })] },
        write: { 'r/0': { give: { q: 5, z: 6, ...(extra ? { u: 7 } : {}) } } },
        other: { r: { give: [{ q: 4, w: 2 }] } },
        isParentOwn: true,
      };
    }
    case 'whole':
      return {
        properties: {
          c: { ...object, properties: { q: N }, ...fragment, ...at('target') },
        },
        value: put('c', has({ q: 3, w: 1 })),
        write: { c: { give: { q: 5, z: 6, ...(extra ? { u: 7 } : {}) } } },
        other: { c: { give: { q: 4, w: 2, ...(extra ? { u: 9 } : {}) } } },
      };
    case 'hidden': {
      const h = { ...number, ...SHOWN };
      const c =
        condition === 'target'
          ? {
              type: 'object',
              properties: { q: N },
              allOf: [{ ...ACTIVE, properties: { h } }],
            }
          : {
              type: 'object',
              properties: { q: N, h },
              ...fragment,
              ...at('parent'),
            };
      return {
        properties: { c },
        value: { c: put('h', has(3)) },
        write: { 'c/h': 5, ...(extra ? { 'c/u': 6 } : {}) },
        other: { c: { give: { h: 4 } } },
        isParentOwn: true,
      };
    }
  }
}

function createShape(target, condition, turn, direction, stood, nesting) {
  const host = createHost(target, condition, stood);
  const { value, write, other, isParentOwn, ...declarations } = host;
  // The row and the hidden field have their container inside the host; for the others the host is the parent.
  const around = condition === 'parent' && !isParentOwn ? ACTIVE : {};
  const node = { type: 'object', ...declarations };
  const isInner = nesting === 'inner';
  const base = { on: direction === 'opening' ? 0 : 1 };
  const settings = {
    t: N,
    s: N,
    k: N,
    on: N,
    ...(target === 'hidden' ? { show: N } : {}),
  };
  let place;
  let defs;
  let at;
  let initial;
  if (nesting === 'flat')
    [place, at, initial] = [{ b: { ...node, ...around } }, '/b', { b: value }];
  else if (nesting === 'nested')
    [place, at, initial] = [
      { o: { type: 'object', properties: { b: { ...node, ...around } } } },
      '/o/b',
      { o: { b: value } },
    ];
  else if (nesting === 'row')
    [place, at, initial] = [
      { l: { type: 'array', items: node, ...around } },
      '/l/0',
      { l: [value] },
    ];
  else {
    const properties = { ...(isInner ? { s: N } : {}), ...node.properties };
    const next = { type: 'array', items: { $ref: '#/$defs/n' }, ...around };
    defs = { n: { ...node, properties: { ...properties, next } } };
    [place, at, initial] = [
      { tree: { $ref: '#/$defs/n' } },
      '/tree/next/0',
      { tree: { next: [value] } },
    ];
  }
  const last = direction === 'opening' ? 1 : 0;
  const prefix = isInner ? '..' : at;
  const spell = (writes) =>
    Object.fromEntries(
      Object.entries(writes).map(([name, each]) => [`${prefix}/${name}`, each]),
    );
  const inject = {};
  if (stood === 'other')
    inject['#/properties/t'] = [{ when: 1, write: spell(other) }];
  inject[isInner ? '#/$defs/n/properties/s' : '#/properties/s'] = [
    {
      when: 1,
      write: {
        ...spell(write),
        ...(turn === 'same' ? { '/on': last } : { '/k': 1 }),
      },
    },
  ];
  if (turn === 'next')
    inject['#/properties/k'] = [{ when: 1, write: { '/on': last } }];
  const start = isInner
    ? { set: [['tree', 'next', 0, 's'], 1] }
    : { merge: stood === 'other' ? { t: 1, s: 1 } : { s: 1 } };
  return {
    name: [
      'handler-conditions',
      target,
      condition,
      turn,
      direction,
      stood,
      nesting,
    ].join('/'),
    schema: {
      type: 'object',
      properties: { ...settings, ...place },
      ...(defs ? { $defs: defs } : {}),
    },
    inject,
    initial: {
      ...base,
      ...(target === 'hidden' ? { show: 0 } : {}),
      ...initial,
    },
    steps: [
      start,
      ...(target === 'hidden' ? [{ set: ['show', 1] }] : []),
      { set: ['on', base.on] },
      { set: ['on', last] },
    ],
  };
}

const forms = [];
for (const nesting of NESTINGS)
  for (const target of TARGETS)
    for (const condition of CONDITIONS)
      for (const turn of TURNS)
        for (const direction of DIRECTIONS)
          for (const stood of STOOD) {
            // The handler of a row is reached by an edit of that row alone, so no second one runs with it.
            if (nesting === 'inner' && stood === 'other') continue;
            // Below a list that waits for the condition the handler is hidden as well, so no input reaches it.
            const isListHidden =
              condition === 'parent' &&
              direction === 'opening' &&
              !['row', 'hidden'].includes(target);
            if (nesting === 'inner' && isListHidden) continue;
            forms.push(
              createShape(target, condition, turn, direction, stood, nesting),
            );
          }

const OFF = { controls: { active: '/on !== 1' } };
/** Each place: the declarations, the authored addresses of its handlers with what each writes to `/a`, and the field. */
const OWNERS = {
  fragment: (x) => [
    {},
    [{ ...ACTIVE, properties: { x } }],
    { '#/allOf/0/properties/x': 5 },
  ],
  beside: (x) => [
    { x },
    [{ ...ACTIVE, properties: { x: N } }],
    { '#/allOf/0/properties/x': 5 },
  ],
  over: (x) => [
    { x },
    [{ ...ACTIVE, properties: { x: N } }],
    { '#/properties/x': 5, '#/allOf/0/properties/x': 6 },
  ],
  swap: (x) => [
    {},
    [ACTIVE, OFF].map((gate) => ({ ...gate, properties: { x } })),
    { '#/allOf/0/properties/x': 5, '#/allOf/1/properties/x': 6 },
  ],
  field: (x) => [
    { x: { ...x, ...ACTIVE } },
    undefined,
    { '#/properties/x': 5 },
  ],
  // The other type comes first, so the field with the handler is not the first one of its address.
  type: (x) => [
    {},
    [
      [OFF, { type: 'string' }],
      [ACTIVE, x],
    ].map(([gate, each]) => ({ ...gate, properties: { x: each } })),
    { '#/allOf/1/properties/x': 5 },
  ],
  row: (x) => [
    { l: { type: 'array' } },
    [
      [OFF, { type: 'string' }],
      [ACTIVE, x],
    ].map(([gate, items]) => ({
      ...gate,
      properties: { l: { type: 'array', items } },
    })),
    { '#/allOf/1/properties/l/items': 5 },
  ],
  // Two fragments give the row, and only the second one has the handler.
  sharedRow: (x) => [
    { l: { type: 'array' } },
    [OFF, ACTIVE].map((gate) => ({
      ...gate,
      properties: { l: { type: 'array', items: x } },
    })),
    { '#/allOf/1/properties/l/items': 5 },
  ],
  inRow: (x) => [
    {
      l: {
        type: 'array',
        items: {
          type: 'object',
          properties: { x },
          allOf: [{ ...ACTIVE, properties: { x: N } }],
        },
      },
    },
    undefined,
    { '#/properties/l/items/allOf/0/properties/x': 5 },
  ],
};
for (const [place, declare] of Object.entries(OWNERS))
  for (const on of [0, 1])
    for (const source of ['own', 'default']) {
      const [properties, allOf, handlers] = declare(
        source === 'own' ? N : { ...N, default: 3 },
      );
      const isItem = place === 'row' || place === 'sharedRow';
      const isRow = isItem || place === 'inRow';
      const value = source === 'own' ? 3 : undefined;
      const at = isItem ? ['l', 1] : place === 'inRow' ? ['l', 1, 'x'] : 'x';
      const row = (each) =>
        isItem ? each : each === undefined ? {} : { x: each };
      // A row is no field of its own with a default when the list is given without a value for it.
      if (isItem && source === 'default') continue;
      const initial = isRow
        ? { l: [row(1), row(value)] }
        : value === undefined
          ? {}
          : { x: value };
      const clear = { set: ['a', 0] };
      // The steps end with `/on` turned, which hides the field of these two if it showed at the load.
      const isShown = on === 0 || (place !== 'fragment' && place !== 'field');
      forms.push({
        name: [
          'handler-conditions/owner',
          place,
          on ? 'on' : 'off',
          source,
        ].join('/'),
        schema: {
          type: 'object',
          properties: { on: N, a: N, ...properties },
          ...(allOf ? { allOf } : {}),
        },
        inject: Object.fromEntries(
          Object.entries(handlers).map(([key, a]) => [
            key,
            [{ when: 3, write: { '/a': a } }],
          ]),
        ),
        initial: { on, a: 0, ...initial },
        steps: [
          clear,
          { set: ['on', 1 - on] },
          clear,
          { set: ['on', on] },
          clear,
          { set: ['on', 1 - on] },
          clear,
          ...(isShown ? [{ set: [at, 4] }, { set: [at, 3] }] : []),
        ],
      });
    }

const ON = { controls: { active: '/on === 1' } };
const SHOW = { controls: { active: '/show === 1' } };
const M = { controls: { active: '/m === 1' } };
const object = (properties, more) => ({ type: 'object', properties, ...more });
const host = object({ h: { ...N, ...ON }, a: N });
const list = (items) => ({ type: 'array', items });
const show = { set: ['on', 1] };
const run = { set: ['s', 1] };

/** `first` is what the handler of `t` writes, before the one of `s` in the same wave. */
function repair(
  name,
  properties,
  write,
  initial,
  steps = [run, show],
  { first, allOf } = {},
) {
  const when = (each) => [{ when: 1, write: each }];
  return {
    name: `handler-conditions/repair/${name}`,
    schema: object(
      { ...(first ? { t: N } : {}), s: N, on: N, ...properties },
      allOf ? { allOf } : {},
    ),
    inject: {
      ...(first ? { '#/properties/t': when(first) } : {}),
      '#/properties/s': when(write),
    },
    initial,
    steps: first ? [{ merge: { t: 1, s: 1 } }, ...steps.slice(1)] : steps,
  };
}

const give = (value) => ({ give: value });
const kept = { on: 0, b: { h: 3, a: 1 } };
const keptWithin = { on: 0, o: { b: { h: 3, a: 1 } } };
const within = { o: object({ b: host }) };
const waiting = { b: object({ c: object({ q: N }, ON) }) };
const ending = { show: N, b: object({ a: N }, SHOW) };
const endsWithOn = {
  allOf: [{ ...ON, properties: { b: { properties: { f: N } } } }],
};
const endingWrite = { '/b': give({ f: 4, z: 5 }), '/on': 0, '/show': 1 };

const REPAIRS = [
  repair('made below a hidden object', waiting, { '/b/c/q': 5 }, { on: 0 }),
  repair(
    'made below a hidden object that stands',
    waiting,
    { '/b/c/q': 5 },
    { on: 0, b: {} },
  ),
  repair(
    'made twice below a hidden object',
    { b: object({ c: object({ d: object({ q: N }), r: N }, ON) }) },
    { '/b/c/d/q': 5, '/b/c/r': 6 },
    { on: 0 },
  ),
  repair(
    'joined name of a fragment that ends',
    ending,
    endingWrite,
    { on: 1, show: 0, b: { a: 1 } },
    [run],
    endsWithOn,
  ),
  repair(
    'granted name of a fragment that ends',
    ending,
    endingWrite,
    { on: 1, show: 0 },
    [run],
    endsWithOn,
  ),
  repair('object over an object', { b: host }, { '/b': give({ a: 2 }) }, kept),
  repair(
    'cleared and written below',
    { b: host },
    { '/b/a': 2 },
    kept,
    undefined,
    { first: { '/b': { clear: 1 } } },
  ),
  repair(
    'cleared and given whole',
    { b: host },
    { '/b': give({ a: 2 }) },
    kept,
    undefined,
    { first: { '/b': { clear: 1 } } },
  ),
  repair(
    'inner cleared and given with the outer',
    within,
    { '/o': give({ b: { a: 2 } }) },
    keptWithin,
    undefined,
    { first: { '/o/b': { clear: 1 } } },
  ),
  repair(
    'inner left out and given again',
    within,
    { '/o/b': give({ a: 2 }) },
    keptWithin,
    undefined,
    { first: { '/o': give({}) } },
  ),
  repair(
    'inner left out and written below',
    within,
    { '/o/b/a': 2 },
    keptWithin,
    undefined,
    { first: { '/o': give({}) } },
  ),
  repair(
    'outer given twice, the inner missing between',
    within,
    { '/o': give({ b: { a: 2 } }) },
    keptWithin,
    undefined,
    { first: { '/o': give({ z: 1 }) } },
  ),
  repair(
    'inner given over by path after the outer',
    within,
    { '/o/b': give({ a: 2 }) },
    keptWithin,
    undefined,
    { first: { '/o': give({ b: { a: 4 } }) } },
  ),
  repair(
    'list of the same length',
    { l: list(host) },
    { '/l': give([{ a: 1 }]) },
    { on: 0, l: [{ h: 3, a: 1 }] },
  ),
  repair(
    'list with an equal value',
    { l: list(object({ h: { ...N, ...ON } })) },
    { '/l': give([{}]) },
    { on: 0, l: [{ h: 3 }] },
  ),
  repair(
    'row by its path',
    { l: list(host) },
    { '/l/0': give({ a: 2 }) },
    { on: 0, l: [{ h: 3, a: 1 }] },
  ),
  repair(
    'cleared around a protected object',
    { m: N, b: object({ c: { ...host, ...M }, e: N }) },
    { '/b': { clear: 1 } },
    { on: 0, b: { c: { h: 3, a: 1 }, e: 1 } },
    [{ merge: { m: 1, s: 1 } }, show],
  ),
  repair(
    'cleared around a protected key',
    { m: N, b: object({ c: { ...N, ...M }, h: { ...N, ...ON } }) },
    { '/b': { clear: 1 } },
    { on: 0, b: { c: 4, h: 3 } },
    [{ merge: { m: 1, s: 1 } }, show],
  ),
  // A handler adds a key to the row of a protected list that has a hidden default, and the row returns while the default is off.
  {
    name: 'handler-conditions/repair/row that returns with a hidden default',
    schema: object({
      on: N,
      k: N,
      b: object(
        { l: { ...list(object({ p: N })), ...ON } },
        {
          allOf: [
            {
              controls: { active: '/k === 1' },
              properties: {
                l: { items: { properties: { s: { ...N, default: 7 } } } },
              },
            },
          ],
        },
      ),
    }),
    inject: {
      '#/properties/on': [
        { when: 1, write: { '/b': give({ l: [{ z: 1 }] }) } },
      ],
    },
    initial: { on: 1, k: 1, b: { l: [{ p: 1, r: 0 }] } },
    steps: [{ set: ['on', 2] }, { merge: { on: 1, k: 0 } }],
  },
  // A number holds a list, and a handler writes into it while the list with its own rows is hidden.
  {
    name: 'handler-conditions/repair/list a number holds',
    schema: object(
      { s: N, on: N },
      {
        allOf: [
          ['/on !== 1', N],
          ['/on === 1', list(N)],
        ].map(([active, items]) => ({
          controls: { active },
          properties: { c: list(items) },
        })),
      },
    ),
    inject: { '#/properties/s': [{ when: 1, write: { '/c/0/0': 8 } }] },
    initial: { on: 1, c: [[3]] },
    steps: [{ set: ['on', 0] }, run, show],
  },
];

for (const form of [...forms, ...REPAIRS]) console.log(JSON.stringify(form));
