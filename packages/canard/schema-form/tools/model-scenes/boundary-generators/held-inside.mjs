/**
 * Print the forms of `held-inside` of the boundary table, one JSON object a line: an address of three types, one that divides
 * what it holds into fields, one that cannot read it, and one that reads it whole. While one of the last two shows, a handler
 * or the caller writes inside what the address holds; then every type shows once more. In the forms of `conflict` the second
 * type applies together with the first.
 * Run with node tools/model-scenes/boundary-generators/held-inside.mjs.
 */
const number = { type: 'number' };
const list = (items) => ({ type: 'array', items });
const record = (properties) => ({ type: 'object', properties });
const at = (type, c) => ({
  controls: { active: `/on === ${type}` },
  properties: { c },
});
const FIELDS = 0;
const LEAF = 1;
const WHOLE = 2;

/** What the address holds: its three types, the value, a field to edit and the writes inside. */
const holdings = {
  list: {
    fields: list(record({ a: number })),
    whole: { type: 'array' },
    value: [{ a: 1, k: 2 }],
    edited: [0, 'a'],
    writes: {
      field: [[0, 'a'], { give: 5 }],
      key: [[0, 'k'], { give: 5 }],
      new: [[0, 'm'], { give: 5 }],
      row: [[0], { give: { a: 5 } }],
      clear: [[0, 'a'], { clear: 1 }],
      missing: [[7, 'a'], { give: 5 }],
      whole: [[], { give: [{ a: 5 }] }],
    },
  },
  object: {
    fields: record({ a: number, l: list(number) }),
    whole: { type: 'object' },
    value: { a: 1, k: 2, l: [1, 2] },
    edited: ['a'],
    writes: {
      field: [['a'], { give: 5 }],
      key: [['k'], { give: 5 }],
      new: [['m'], { give: 5 }],
      row: [['l', 1], { give: 5 }],
      clear: [['a'], { clear: 1 }],
      missing: [['l', 7], { give: 5 }],
      whole: [[], { give: { a: 5 } }],
    },
  },
  tuple: {
    fields: {
      type: 'array',
      prefixItems: [record({ a: number })],
      items: number,
    },
    whole: { type: 'array' },
    value: [{ a: 1, k: 2 }, 3],
    edited: [0, 'a'],
    writes: {
      field: [[0, 'a'], { give: 5 }],
      row: [[1], { give: 5 }],
    },
  },
  lists: {
    fields: list(list(number)),
    whole: { type: 'array' },
    value: [[1, 2], [3]],
    edited: [0, 0],
    writes: {
      field: [[0, 1], { give: 5 }],
      missing: [[0, 7], { give: 5 }],
    },
  },
};
const leaves = {
  number,
  string: { type: 'string' },
  nullable: { type: ['number', 'null'] },
  // The other container: it shows no field of what it cannot read either.
  container: { list: record({ z: number }), object: list(number) },
};

/** Put the address into the form: at the root, or in the second of two rows. */
const places = {
  root: (pieces) => ({
    base: [],
    properties: {},
    allOf: pieces,
    hold: (c) => ({ c }),
  }),
  row: (pieces) => ({
    base: ['r', 1],
    properties: { r: list({ ...record({ b: number }), allOf: pieces }) },
    hold: (c) => ({
      r: [
        { b: 1, c },
        { b: 2, c },
      ],
    }),
  }),
};

/** Say a write as an input of the caller, which merges below the object that holds the address. */
function callerInput(base, [names, write], held) {
  // The model takes no object for a field the form does not show as one.
  if (names.length === 0)
    return Array.isArray(write.give)
      ? { set: [[...base, 'c'], write.give] }
      : undefined;
  if (typeof names[0] !== 'string' || names.length > 1 || 'clear' in write)
    return undefined;
  const portion = { c: { [names[0]]: write.give } };
  return base.length === 0 && held ? { merge: portion } : undefined;
}

const forms = [];
for (const [title, holding] of Object.entries(holdings))
  for (const [place, build] of Object.entries(places))
    for (const [leaf, declared] of Object.entries(leaves)) {
      const schema = leaf === 'container' ? declared[title] : declared;
      // The rows and the other leaves differ from the root and the number in nothing but the address and the type.
      if (!schema || (leaf !== 'number' && place === 'row')) continue;
      if (title !== 'list' && leaf !== 'number' && leaf !== 'container')
        continue;
      const pieces = [
        at(FIELDS, holding.fields),
        at(LEAF, schema),
        at(WHOLE, holding.whole),
      ];
      const { base, properties, allOf, hold } = build(pieces);
      for (const [kind, written] of Object.entries(holding.writes))
        for (const writer of ['handler', 'caller'])
          for (const shown of [LEAF, WHOLE])
            for (const [first, isEdited] of [
              [FIELDS, false],
              [FIELDS, true],
              [LEAF, false],
              [WHOLE, false],
            ]) {
              const input =
                writer === 'handler'
                  ? { set: [['s'], 1] }
                  : callerInput(base, written, true);
              if (!input || (leaf !== 'number' && shown === WHOLE)) continue;
              const steps = [];
              if (isEdited)
                steps.push({ set: [[...base, 'c', ...holding.edited], 7] });
              if (first !== shown) steps.push({ set: [['on'], shown] });
              steps.push(input);
              for (const type of [WHOLE, FIELDS, LEAF, WHOLE])
                steps.push({ set: [['on'], type] });
              const address = `/${[...base, 'c', ...written[0]].join('/')}`;
              forms.push({
                name: `held-inside/${title}/${place}/${leaf}/${kind}/${writer}/${shown === LEAF ? 'leaf' : 'whole'}/${first}${isEdited ? '-edited' : ''}`,
                schema: {
                  type: 'object',
                  properties: { on: number, s: number, ...properties },
                  ...(allOf ? { allOf } : {}),
                },
                ...(writer === 'handler'
                  ? {
                      inject: {
                        '#/properties/s': [
                          { when: 1, write: { [address]: written[1] } },
                        ],
                      },
                    }
                  : {}),
                initial: { on: first, ...hold(holding.value) },
                steps,
              });
            }
    }

/** What the address holds while two of its types apply that have none in common, and the writes inside. */
const conflicts = {
  list: [holdings.list, { field: '/c/0/a', key: '/c/0/k', row: '/c/0' }],
  object: [
    {
      ...holdings.object,
      fields: record({ a: number }),
      value: { a: 1, k: 2 },
    },
    { field: '/c/a', key: '/c/k' },
  ],
  numbers: [
    { fields: list(number), whole: { type: 'array' }, value: [1, 2] },
    { row: '/c/0' },
  ],
};
const during = (condition, c) => ({
  controls: { active: condition },
  properties: { c },
});
for (const [title, [{ fields, whole, value }, writes]] of Object.entries(
  conflicts,
))
  for (const [other, schema] of [
    ['number', number],
    ['container', title === 'object' ? list(number) : record({ z: number })],
  ])
    for (const isOtherFirst of [0, 1])
      for (const [kind, address] of Object.entries(writes))
        for (const first of [FIELDS, LEAF, WHOLE])
          for (const last of [FIELDS, WHOLE]) {
            const pieces = [
              during('/on !== 2', fields),
              during('/on === 1', schema),
            ];
            if (isOtherFirst) pieces.reverse();
            const give = title === 'list' && kind === 'row' ? { a: 5 } : 5;
            forms.push({
              name: `held-inside/conflict/${title}/${other}/${isOtherFirst}/${kind}/${first}/${last}`,
              schema: {
                type: 'object',
                properties: { on: number, s: number },
                allOf: [...pieces, during('/on === 2', whole)],
              },
              inject: {
                '#/properties/s': [{ when: 1, write: { [address]: { give } } }],
              },
              initial: { on: first, c: value },
              steps: [
                ...(first === LEAF ? [] : [{ set: [['on'], LEAF] }]),
                { set: [['s'], 1] },
                { set: [['on'], last] },
                { set: [['on'], WHOLE - last] },
              ],
            });
          }
for (const form of forms) console.log(JSON.stringify(form));
