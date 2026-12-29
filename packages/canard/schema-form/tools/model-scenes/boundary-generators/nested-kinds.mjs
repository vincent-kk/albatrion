/**
 * Print the forms drawn for the origin `nested-kinds`, one JSON form per line, without the model's answers:
 * `node tools/model-scenes/boundary-generators/nested-kinds.mjs`. A field states no type of its own. Pieces inside it do,
 * each under a condition, and at times another declaration of the field gives it one more type.
 */
const number = { type: 'number' };
const string = { type: 'string' };
/** The types the pieces give, and values the field gets one after the other. */
const kinds = {
  object: { types: [{ type: 'object', properties: { m: { ...number, default: 1 } } }], values: [{}, { m: 4 }] },
  number: { types: [{ ...number, default: 7 }], values: [5, 6] },
  'number and string': { types: [number, string], values: [5, '6'] },
  'two objects': {
    types: [
      { type: 'object', properties: { m: { ...number, default: 1 } } },
      { type: 'object', properties: { n: { ...number, default: 2 } } },
    ],
    values: [{ m: 3 }, { n: 4 }],
  },
  // Refused: one address with an object and a list.
  'object and list': {
    types: [{ type: 'object', properties: { m: { ...number, default: 1 } } }, { type: 'array', items: number }],
    values: [{}, [2]],
  },
  literal: { types: [{ enum: [5, 6], default: 6 }], values: [5, 6] },
  union: { types: [{ anyOf: [number, { type: 'null' }], default: 7 }], values: [5, null] },
  properties: { types: [{ properties: { m: { ...number, default: 1 } } }], values: [{}, { m: 4 }] },
};
/** How the pieces lie inside the field; `at` spells a condition on `a`. */
const shapes = {
  piece: (types, at) => ({ allOf: types.map((type, index) => ({ ...type, controls: { active: at(index + 1) } })) }),
  deeper: (types, at) => ({
    allOf: [{ title: 'outer', allOf: types.map((type, index) => ({ ...type, controls: { active: at(index + 1) } })) }],
  }),
  'below a condition': (types, at) => ({
    allOf: types.map((type, index) => ({ controls: { active: at(index + 1) }, allOf: [{ title: 'inner' }, type] })),
  }),
  reference: (types, at, $defs) => {
    types.forEach((type, index) => ($defs['K' + index] = type));
    return { allOf: types.map((_, index) => ({ $ref: '#/$defs/K' + index, controls: { active: at(index + 1) } })) };
  },
  target: (types, at, $defs) => {
    $defs.K = { allOf: types.map((type, index) => ({ ...type, controls: { active: at(index + 1) } })) };
    return { $ref: '#/$defs/K' };
  },
  branch: (types, at) => ({ oneOf: types.map((type, index) => ({ ...type, controls: { active: at(index + 1) } })) }),
  twice: (types, at) => ({
    allOf: types.flatMap((type, index) => [
      { ...type, controls: { active: at(index + 1) } },
      { title: 'again', allOf: [{ ...type, controls: { active: at(index + 1) } }] },
    ]),
  }),
};
/** Where the field lies: what of the form gives it, its address, and how a condition on `a` reads there. */
const places = {
  field: { give: (p) => ({ properties: { p } }), at: ['p'], condition: (n) => `../a === ${n}` },
  'conditional field': {
    give: (p) => ({ allOf: [{ controls: { active: './e === 0' }, properties: { p } }] }),
    at: ['p'],
    condition: (n) => `../a === ${n}`,
  },
  'field of two declarations': {
    give: (p, other) => ({
      allOf: [
        { controls: { active: './e === 0' }, properties: { p } },
        { controls: { active: './e === 1' }, properties: { p: other } },
      ],
    }),
    at: ['p'],
    condition: (n) => `../a === ${n}`,
    others: { string, 'untyped string': { title: 'x', allOf: [{ ...string, controls: { active: '../b === 0' } }] } },
  },
  row: {
    give: (p) => ({ properties: { r: { type: 'array', items: p } } }),
    at: ['r', 0],
    condition: (n) => `/a === ${n}`,
  },
};

for (const [place, { give, at, condition, others = { none: undefined } }] of Object.entries(places))
  for (const [other, declaration] of Object.entries(others))
    for (const [shape, make] of Object.entries(shapes))
      for (const [kind, { types, values }] of Object.entries(kinds)) {
        const $defs = {};
        const given = give(make(types, condition, $defs), declaration);
        const schema = {
          type: 'object',
          properties: { a: number, b: number, e: number, ...given.properties },
          ...(given.allOf && { allOf: given.allOf }),
          $defs,
        };
        const flags = { a: 0, b: 0, e: 0 };
        const initial = at.length > 1 ? { ...flags, r: [values[0]] } : { ...flags, p: values[0] };
        const steps = [
          { set: [['a'], 1] },
          { set: [at, values[1]] },
          { set: [['a'], 2] },
          { set: [['e'], 1] },
          { set: [['a'], 1] },
          { set: [['e'], 0] },
          { set: [['a'], 0] },
        ];
        const name = ['nested-kinds', place, ...(declaration ? [other] : []), shape, kind].join('/');
        console.log(JSON.stringify({ name, schema, initial, steps }));
      }
