/**
 * Print the forms of the origin `closed-properties`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/closed-properties.mjs`. A handler writes below a recursive property whose
 * object does not show yet. Beside the forms of `closed-recursion`, the null around it is a field or a row, also a row
 * below the same property, and what the property opens with has a default, a formula or a handler of its own.
 */
const number = { type: 'number' };
const refer = (name) => ({ $ref: '#/$defs/' + name });
const nullable = (properties) => ({ type: ['object', 'null'], properties });
const definitions = (more) => ({
  node: nullable({ v: number, wrap: refer('other') }),
  other: nullable({
    k: number,
    ...more,
    kids: { type: 'array', items: refer('node') },
  }),
});

/** The place of the null, the value around it and the address of the closed property. */
const PLACES = {
  field: [{ n: refer('node') }, { n: null }, '/n/wrap'],
  row: [
    { r: { type: 'array', items: refer('node') } },
    { r: [null] },
    '/r/0/wrap',
  ],
  'row of a property': [
    { s: refer('other') },
    { s: { kids: [null] } },
    '/s/kids/0/wrap',
  ],
  'row below the property': [
    { n: refer('node') },
    { n: { wrap: { kids: [null] } } },
    '/n/wrap/kids/0/wrap',
  ],
};
const give = (value) => ({ give: value });
/** What the handler writes below the property, in order. */
const WRITES = {
  declared: [['/k', give(5)]],
  undeclared: [['/t', give(5)]],
  both: [
    ['/t', give(5)],
    ['/k', give(6)],
  ],
  clear: [['/k', { clear: 1 }]],
  'whole, then a name': [
    ['', give({ k: 5, t: 1 })],
    ['/k', give(6)],
  ],
  'a name, then whole': [
    ['/k', give(6)],
    ['', give({ t: 1 })],
  ],
  rows: [['/kids', give([{ v: 1 }, { wrap: { k: 5 } }])]],
  'no such row': [
    ['/kids/0/v', give(1)],
    ['/k', give(5)],
  ],
};
/** What `k` is declared as, and what else the property holds. */
const FIELDS = {
  plain: {},
  default: { k: { ...number, default: 9 } },
  formula: { f: { ...number, controls: { derived: '../k + 1' } } },
};
/** The inputs: into the null, and into a null that the load brings, then once more. */
const INPUTS = {
  once: [{}, [{ merge: { go: 1 } }]],
  loaded: [{ go: 1 }, [{ merge: { go: 2 } }, { merge: { go: 1 } }]],
};

const print = (name, form) =>
  console.log(JSON.stringify({ name: 'closed-properties/' + name, ...form }));

for (const [place, [properties, value, at]] of Object.entries(PLACES))
  for (const [write, entries] of Object.entries(WRITES))
    for (const [field, more] of Object.entries(FIELDS))
      for (const [input, [initial, steps]] of Object.entries(INPUTS)) {
        if (field !== 'plain' && !['declared', 'both', 'clear'].includes(write))
          continue;
        print([place, write, field, input].join('/'), {
          schema: {
            type: 'object',
            properties: { go: number, seen: number, ...properties },
            $defs: definitions(more),
          },
          initial: { ...initial, ...value },
          inject: {
            '#/properties/go': [
              {
                when: 1,
                write: Object.fromEntries(
                  entries.map(([below, entry]) => [at + below, entry]),
                ),
              },
            ],
          },
          steps,
        });
      }

for (const [place, [properties, value, at]] of Object.entries(PLACES)) {
  const [top] = Object.keys(properties);
  print([place, 'closed again'].join('/'), {
    schema: {
      type: 'object',
      properties: { go: number, seen: number, ...properties },
      $defs: definitions({}),
    },
    initial: value,
    inject: {
      '#/properties/go': [{ when: 1, write: { [at + '/k']: give(5) } }],
    },
    steps: [
      { merge: { go: 1 } },
      { merge: { go: 2, [top]: value[top] } },
      { merge: { go: 1 } },
    ],
  });
  print([place, 'read by a formula'].join('/'), {
    schema: {
      type: 'object',
      properties: {
        go: number,
        seen: { ...number, controls: { derived: at + '/k + 1' } },
        ...properties,
      },
      $defs: definitions({}),
    },
    initial: value,
    inject: {
      '#/properties/go': [{ when: 1, write: { [at + '/k']: give(5) } }],
    },
    steps: [{ merge: { go: 1 } }, { merge: { go: 2 } }],
  });
  // The first input opens the property and never settles, so it is discarded and the next one finds the property closed.
  const write = {
    [at + '/k']: give(5),
    [at + '/kids']: give([{ wrap: { k: 2 } }]),
  };
  print([place, 'stopped'].join('/'), {
    schema: {
      type: 'object',
      properties: { go: number, seen: number, ...properties },
      $defs: definitions({}),
    },
    initial: value,
    inject: {
      '#/properties/go': [
        { when: 1, write: { ...write, '/seen': give(1) } },
        { when: 2, write },
      ],
      '#/properties/seen': [{ write: { '/seen': { add: 1 } } }],
    },
    steps: [{ merge: { go: 1 } }, { merge: { go: 3 } }, { merge: { go: 2 } }],
  });
  print([place, 'a handler below'].join('/'), {
    schema: {
      type: 'object',
      properties: { go: number, seen: number, ...properties },
      $defs: definitions({}),
    },
    initial: value,
    inject: {
      '#/properties/go': [{ when: 1, write: { [at + '/k']: give(5) } }],
      '#/$defs/other/properties/k': [{ write: { '/seen': { add: 1 } } }],
    },
    steps: [{ merge: { go: 1 } }, { merge: { go: 2 } }],
  });
}
