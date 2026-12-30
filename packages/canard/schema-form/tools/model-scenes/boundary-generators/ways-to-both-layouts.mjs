/**
 * Print the forms of `ways-to-both-layouts` of the boundary table, one JSON object a line, without the answers of the model:
 * `node ways-to-both-layouts.mjs [<part>] [<way>]`. The field `p` has rows and names without a type, and every way by which its value can
 * change is crossed with every place where the field can stand, so that no way is left to itself.
 *
 * way        who brings the value and where: the input at the field, above it or at a child, a handler at the same places, a row that is
 *            inserted or moves to another place, a default, or a deletion
 * place      at the root, in an object, in a row, in a fixed place of a list, or in an object in a row
 * layouts    names beside rows or fixed places, with or without a default below, in both orders
 * conditions none, on the piece around the field (`piece`) or on the field itself (`field`), for each of the two
 * held       nothing, names, a list or a number as the form opens
 * value      names, another name, a list, a longer one or null
 * turn       the input turns no condition, or shows the field, or hides it; then the condition turns twice more
 *
 * Every 71st form of the product is printed; the first argument is another step, a prime, so that no axis falls out. The model takes no
 * write to a hidden field, so the table has no answer for such forms.
 */
const N = { type: 'number' };
const NAMES = {
  x: { properties: { x: N } },
  'x d': { properties: { x: { ...N, default: 66 } } },
};
const ROWS = {
  r: { items: N },
  'r d': { items: { ...N, default: 55 } },
  t: { prefixItems: [N] },
};
const CONDITIONS = ['none', 'piece', 'field'];
const HELD = { nothing: undefined, names: { x: 7 }, list: [7, 8], number: 5 };
const VALUES = {
  names: { x: 9 },
  'other name': { y: 9 },
  list: [9],
  'long list': [1, 2, 3],
  null: null,
};

/** Where the field stands: the wrapper of its schema, of its value, its path, and how a condition beside it reads `/on` there. */
const PLACES = {
  root: { wrap: (s) => s, put: (o) => o, path: [] },
  object: {
    wrap: (s) => ({ type: 'object', properties: { o: s } }),
    put: (o) => ({ o }),
    path: ['o'],
  },
  row: {
    wrap: (s) => ({
      type: 'object',
      properties: { rows: { type: 'array', items: s } },
    }),
    put: (o) => ({ rows: [o] }),
    path: ['rows', 0],
  },
  'fixed place': {
    wrap: (s) => ({
      type: 'object',
      properties: { rows: { type: 'array', prefixItems: [s] } },
    }),
    put: (o) => ({ rows: [o] }),
    path: ['rows', 0],
  },
  'object in a row': {
    wrap: (s) => ({
      type: 'object',
      properties: {
        rows: {
          type: 'array',
          items: { type: 'object', properties: { o: s } },
        },
      },
    }),
    put: (o) => ({ rows: [{ o }] }),
    path: ['rows', 0, 'o'],
  },
};

/** How the scene tool of the model spells a value that a handler gives. */
const spell = (value) => (typeof value === 'object' ? { give: value } : value);
const at = (path) => '/' + path.join('/');

const isObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
/** A row that holds the field with a value. */
const toRow = (path, value) =>
  path.length > 2 ? { o: { b: 1, p: value } } : { b: 1, p: value };

/** The model takes null or an empty container as the default of a container. */
const DEFAULTS = new Map([
  [VALUES.names, {}],
  [VALUES.list, []],
  [null, null],
]);
const toDefault = (value) =>
  DEFAULTS.has(value) ? { default: DEFAULTS.get(value) } : undefined;

/** The ways: each tells the steps that bring the value, and the handler where one brings it. */
const WAYS = {
  // The model takes no whole object for a field that is not the root, so an object comes by the ways above it.
  field: ({ path, value, turn }) =>
    isObject(value)
      ? undefined
      : { steps: [...turn, { set: [[...path, 'p'], value] }] },
  'merge above': ({ put, value, on }) => ({
    steps: [{ merge: { ...put({ p: value }), ...on } }],
  }),
  'whole above': ({ put, value, all }) => ({
    steps: [{ overwrite: { ...all, ...put({ b: 1, p: value }) } }],
  }),
  'whole list above': ({ path, value, turn }) =>
    path[0] !== 'rows'
      ? undefined
      : { steps: [...turn, { set: ['rows', [toRow(path, value)]] }] },
  child: ({ path, value, turn }) =>
    value && typeof value === 'object'
      ? {
          steps: [
            ...turn,
            {
              set: [
                [
                  ...path,
                  'p',
                  Array.isArray(value) ? 0 : Object.keys(value)[0],
                ],
                21,
              ],
            },
          ],
        }
      : undefined,
  'handler, field': ({ path, value, on }) => ({
    steps: [{ set: ['w', 1] }],
    write: { ...spellAll(on), [at([...path, 'p'])]: spell(value) },
  }),
  'handler, container': ({ path, value, on }) =>
    path.length === 0
      ? undefined
      : {
          steps: [{ set: ['w', 1] }],
          write: { ...spellAll(on), [at(path)]: spell({ b: 1, p: value }) },
        },
  'handler, list above': ({ path, value, on }) =>
    path[0] !== 'rows'
      ? undefined
      : {
          steps: [{ set: ['w', 1] }],
          write: {
            ...spellAll(on),
            '/rows': spell([toRow(path, value)]),
          },
        },
  'handler, child': ({ path, value, on }) =>
    isObject(value)
      ? {
          steps: [{ set: ['w', 1] }],
          write: {
            ...spellAll(on),
            [at([...path, 'p', Object.keys(value)[0]])]: 21,
          },
        }
      : undefined,
  'row inserted': ({ path, value, turn }) =>
    path[0] !== 'rows'
      ? undefined
      : {
          steps: [
            ...turn,
            {
              insert: ['rows', 0, toRow(path, value)],
            },
            { remove: ['rows', 1] },
          ],
        },
  'row moved': ({ path, put, value, turn }) =>
    path[0] !== 'rows'
      ? undefined
      : {
          steps: [
            { merge: put({ p: value }) },
            { insert: ['rows', 0, {}] },
            ...turn,
            { remove: ['rows', 0] },
          ],
        },
  // The value is the default of one of the two declarations.
  'default, first': ({ value, turn }) =>
    toDefault(value) && { steps: turn, defaultOf: 0 },
  'default, second': ({ value, turn }) =>
    toDefault(value) && { steps: turn, defaultOf: 1 },
  'default after a deletion': ({ path, value, turn }) =>
    toDefault(value) && {
      steps: [{ delete: [[...path, 'p']] }, ...turn],
      defaultOf: 1,
    },
  deletion: ({ put, value, path, turn }) => ({
    steps: [
      { merge: put({ p: value }) },
      { delete: [[...path, 'p']] },
      ...turn,
    ],
  }),
};
const spellAll = (record) =>
  Object.fromEntries(
    Object.entries(record).map(([key, value]) => ['/' + key, value]),
  );

const TURNS = {
  'no turn': [1, {}, []],
  shows: [0, { on: 1 }, [{ set: ['on', 1] }]],
  hides: [1, { on: 0 }, [{ set: ['on', 0] }]],
};

const declare = (layout, condition) => {
  const active = '/on === 1';
  if (condition === 'none') return { properties: { p: layout } };
  return condition === 'field'
    ? { properties: { p: { ...layout, controls: { active } } } }
    : { controls: { active }, properties: { p: layout } };
};

const PART = Number(process.argv[2] ?? 71);
const only = process.argv[3];
let count = 0;
for (const [way, build] of Object.entries(WAYS).filter(
  ([name]) => !only || name.includes(only),
))
  for (const [place, { wrap, put, path }] of Object.entries(PLACES))
    for (const [n, names] of Object.entries(NAMES))
      for (const [r, rows] of Object.entries(ROWS))
        for (const order of ['names first', 'rows first'])
          for (const one of CONDITIONS)
            for (const two of CONDITIONS)
              for (const [h, held] of Object.entries(HELD))
                for (const [v, value] of Object.entries(VALUES))
                  for (const [t, [from, on, turn]] of Object.entries(TURNS)) {
                    if (one === 'none' && two === 'none' && t !== 'no turn')
                      continue;
                    const all = { on: on.on ?? from, w: 0 };
                    const built = build({ path, put, value, on, turn, all });
                    if (!built || count++ % PART !== 0) continue;
                    const layouts = [names, rows].map((layout, index) =>
                      built.defaultOf === index
                        ? { ...layout, ...toDefault(value) }
                        : layout,
                    );
                    const pieces = [
                      declare(layouts[0], one),
                      declare(layouts[1], two),
                    ];
                    const inner = {
                      type: 'object',
                      properties: { b: N },
                      allOf:
                        order === 'names first' ? pieces : pieces.reverse(),
                    };
                    const schema = wrap(inner);
                    console.log(
                      JSON.stringify({
                        name: `ways-to-both-layouts/${way}/${place}/${n}|${r}/${order}/${one}|${two}/${h}/${v}/${t}`,
                        schema: {
                          ...schema,
                          properties: { on: N, w: N, ...schema.properties },
                        },
                        initial: {
                          on: from,
                          w: 0,
                          ...put({
                            b: 1,
                            ...(held !== undefined && { p: held }),
                          }),
                        },
                        steps: [
                          ...built.steps,
                          { set: ['on', 0] },
                          { set: ['on', 1] },
                        ],
                        ...(built.write && {
                          inject: {
                            '#/properties/w': [{ when: 1, write: built.write }],
                          },
                        }),
                      }),
                    );
                  }
