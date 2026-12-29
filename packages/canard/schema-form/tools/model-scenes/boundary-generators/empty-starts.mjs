/**
 * Print the forms of the origin `empty-starts`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/empty-starts.mjs`. Nothing is drawn. A row inserted without a value starts as the
 * empty container its type allows. Nobody gave it, so a rule may replace it in the same input, while what an input or a default
 * gave stays. Names: `<place>/<item>/<rule>`.
 *
 * place  how the row comes: push, behind (pushed behind a row), insert (before a row), between, tuple and second (a place of a
 *        tuple), tail (behind the places), shift (an insert that moves a row to the next place), cleared (a push into a list that
 *        was cleared), given (a handler lengthens the list), nested (a list in an object), inner (a list in a row), reference
 *        and piece (the declaration of the row comes by a reference, or by a fragment with a condition)
 * item   the row: each kind, with null and without, with a default of its own or below it, with a formula or a condition below
 * rule   who writes what: `list`, `row` or `below` (a field in the row) has the handler, `later` has a second handler write one
 *        wave after the first; it replaces the row, gives a text, null or nothing, writes into the row, or gives or empties the
 *        list. `formula` has no handler and reads the row from outside.
 * Every handler of the list also writes what it sees to `/see`. A second push and a removal follow each start.
 */
const NUMBER = { type: 'number' };
const TEXT = { type: 'string' };
const object = (properties, more) => ({ type: 'object', properties, ...more });
const list = (items, more) => ({ type: 'array', items, ...more });

/** Each row: its declaration, a value of its kind, and a write into it. */
const ITEMS = {
  object: [object({ t: TEXT }), { t: 'v' }, ['t', 'w']],
  'object with a default below': [
    object({ t: { ...TEXT, default: 'd' }, n: NUMBER }),
    { t: 'v', n: 2 },
    ['n', 3],
  ],
  'object with a list': [
    object({ l: list(NUMBER), t: TEXT }),
    { l: [1] },
    ['l', { give: [2] }],
  ],
  'object with a condition': [
    object({
      t: TEXT,
      u: { ...NUMBER, default: 4, controls: { active: "../t === 'w'" } },
    }),
    { t: 'v', u: 6 },
    ['t', 'w'],
  ],
  'object with a formula': [
    object({ t: TEXT, x: { ...NUMBER, controls: { derived: '/k + 1' } } }),
    { t: 'v' },
    ['t', 'w'],
  ],
  'object or null': [
    { ...object({ t: TEXT }), type: ['object', 'null'] },
    { t: 'v' },
    ['t', 'w'],
  ],
  'object by default': [
    object({ t: TEXT }, { default: {} }),
    { t: 'v' },
    ['t', 'w'],
  ],
  list: [list(NUMBER), [1], ['0', 5]],
  'list of objects': [
    list(object({ t: TEXT })),
    [{ t: 'v' }],
    ['0', { give: { t: 'w' } }],
  ],
  'list or null': [{ ...list(NUMBER), type: ['array', 'null'] }, [1], ['0', 5]],
  'list by default': [list(NUMBER, { default: [] }), [1], ['0', 5]],
  'trimmed list': [
    list(
      { type: ['number', 'null'] },
      { options: { omitTrailingEmpty: true } },
    ),
    [1, null],
    ['0', 5],
  ],
  text: [TEXT, 'v'],
  'text or null': [{ type: ['string', 'null'] }, 'v'],
  number: [NUMBER, 7],
  truth: [{ type: 'boolean' }, true],
  null: [{ type: 'null' }, null],
};

/** Each place: the fields of the form around the list, the data, the address of the list, the row and the inputs that start it. */
const PLACES = {
  push: (item) => ({
    list: list(item),
    rows: [],
    row: 0,
    start: [{ push: [] }],
  }),
  behind: (item, value) => ({
    list: list(item),
    rows: [value],
    row: 1,
    start: [{ push: [] }],
  }),
  insert: (item, value) => ({
    list: list(item),
    rows: [value],
    row: 0,
    start: [{ insert: [0] }],
  }),
  between: (item, value) => ({
    list: list(item),
    rows: [value, value],
    row: 1,
    start: [{ insert: [1] }],
  }),
  tuple: (item) => ({
    list: { type: 'array', prefixItems: [item] },
    rows: [],
    row: 0,
    start: [{ push: [] }],
    declared: 'prefixItems/0',
  }),
  second: (item) => ({
    list: { type: 'array', prefixItems: [NUMBER, item] },
    rows: [1],
    row: 1,
    start: [{ push: [] }],
    declared: 'prefixItems/1',
  }),
  tail: (item) => ({
    list: { ...list(item), prefixItems: [NUMBER] },
    rows: [1],
    row: 1,
    start: [{ push: [] }],
  }),
  shift: (item, value) => ({
    list: { ...list(item), prefixItems: [item] },
    rows: [value],
    row: 0,
    start: [{ insert: [0] }],
    declared: 'prefixItems/0',
  }),
  cleared: (item, value) => ({
    list: list(item),
    rows: [value],
    row: 0,
    start: [{ clear: [] }, { push: [] }],
  }),
  given: (item, value) => ({
    list: list(item),
    rows: [value],
    row: 1,
    start: [
      {
        give: [
          value,
          Array.isArray(value)
            ? []
            : value !== null && typeof value === 'object'
              ? {}
              : null,
        ],
      },
    ],
  }),
  nested: (item) => ({
    list: list(item),
    rows: [],
    row: 0,
    start: [{ push: [] }],
    at: ['o', 'rows'],
  }),
  inner: (item) => ({
    list: list(item),
    rows: [],
    row: 0,
    start: [{ push: [] }],
    at: ['l', 0, 'rows'],
  }),
  reference: (item) => ({
    list: list({ $ref: '#/$defs/D' }),
    $defs: { D: item },
    rows: [],
    row: 0,
    start: [{ push: [] }],
  }),
  piece: (item) => ({
    list: { type: 'array' },
    piece: list(item),
    rows: [],
    row: 0,
    start: [{ push: [] }],
  }),
};
/** The places where every rule is asked; the others ask what replaces, breaks and clears the row. */
const EVERY_RULE = ['push', 'insert', 'tuple', 'inner', 'given'];
const FEW_RULES = [
  'list replaces',
  'list gives a text',
  'list clears',
  'below replaces',
  'formula',
];

for (const [place, build] of Object.entries(PLACES))
  for (const [name, [item, value, into]] of Object.entries(ITEMS)) {
    const {
      list: field,
      piece,
      $defs,
      rows,
      row,
      start,
      at = ['rows'],
      declared = 'items',
    } = build(item, value);
    const address = '/' + at.join('/');
    const target = `${address}/${row}`;
    const isIn = (first) => at[0] === first;
    const wrap = (own) =>
      isIn('o')
        ? { o: object({ rows: own }) }
        : isIn('l')
          ? { l: list(object({ rows: own })) }
          : { rows: own };
    const pointer =
      '#/properties/' +
      (isIn('o')
        ? 'o/properties/rows'
        : isIn('l')
          ? 'l/items/properties/rows'
          : 'rows');
    const rowPointer = $defs
      ? '#/$defs/D'
      : `${piece ? '#/allOf/0/properties/rows' : pointer}/${declared}`;
    const data = isIn('o')
      ? { o: { rows } }
      : isIn('l')
        ? { l: [{ rows }] }
        : { rows };
    const give = (given) =>
      given !== null && typeof given !== 'object' ? given : { give: given };

    const writes = {
      replaces: { [target]: give(value) },
      'gives a text': { [target]: 'b' },
      'gives null': { [target]: { give: null } },
      clears: { [target]: { clear: 1 } },
      ...(into && {
        'writes into the row': { [`${target}/${into[0]}`]: into[1] },
      }),
      'gives the list': { [address]: { give: [value] } },
      'empties the list': { [address]: { give: [] } },
    };
    const child = into && item.properties && Object.keys(item.properties)[0];
    const rules = { formula: {} };
    for (const [action, write] of Object.entries(writes)) {
      rules[`list ${action}`] = {
        [pointer]: [{ write: { ...write, '/see': { seen: 1 } } }],
      };
      rules[`row ${action}`] = { [rowPointer]: [{ write }] };
      if (child)
        rules[`below ${action}`] = {
          [`${rowPointer}/properties/${child}`]: [{ write }],
        };
      rules[`later ${action}`] = {
        [pointer]: [{ write: { '/turn': { add: 1 }, '/k': 2 } }],
        '#/properties/k': [{ when: 2, write }],
      };
    }
    for (const [rule, inject] of Object.entries(rules)) {
      if (!EVERY_RULE.includes(place) && !FEW_RULES.includes(rule)) continue;
      const isGiven = 'give' in start[0];
      const handlers = isGiven
        ? {
            ...inject,
            '#/properties/g': [
              { when: 1, write: { [address]: { give: start[0].give } } },
            ],
          }
        : inject;
      const command = (step) =>
        Object.fromEntries(
          Object.entries(step).map(([verb, args]) => [verb, [at, ...args]]),
        );
      const first = isGiven ? [{ set: ['g', 1] }] : start.map(command);
      console.log(
        JSON.stringify({
          name: `empty-starts/${place}/${name}/${rule}`,
          schema: {
            ...object({
              g: NUMBER,
              k: NUMBER,
              ...wrap(field),
              seen: { ...TEXT, controls: { derived: `${target} + 1` } },
              ...(child && {
                below: {
                  type: ['string', 'null'],
                  controls: { derived: `${target}/${child}` },
                },
              }),
            }),
            ...(piece && {
              allOf: [
                {
                  controls: { active: '/k !== 9' },
                  properties: { rows: piece },
                },
              ],
            }),
            ...($defs && { $defs }),
          },
          ...(Object.keys(handlers).length && { inject: handlers }),
          initial: { k: 1, ...data },
          steps: [...first, { push: [at] }, { remove: [at, 0] }],
        }),
      );
    }
  }
