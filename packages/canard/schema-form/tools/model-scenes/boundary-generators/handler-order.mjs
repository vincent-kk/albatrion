/**
 * Print the forms of the origin `handler-order`, without the answers of the model: handlers of fields that come from the target
 * of a `$ref` and from its place. Run with node tools/model-scenes/boundary-generators/handler-order.mjs.
 * Every pair of handlers writes to addresses of its own, so the reading after one input shows the order of all writes and
 * not only the last one. As a scalar the later writer of a pair shows. As an object or a list one handler gives the whole and
 * the others write one part: the parts that remain belong to the handlers after it.
 * The table holds forms the engine opens. The model needs minutes for the largest ones.
 */
const number = { type: 'number' };
const TARGETS = [
  ['e'],
  ['e', 'f'],
  ['f', 'e'],
  ['x', 'e'],
  ['e', 'x'],
  ['e', 'g'],
];
const PLACES = [['f'], ['f', 'e'], ['x', 'f'], ['f', 'x'], ['g', 'f']];
const PIECES = { none: [], target: ['t'], place: ['p'], both: ['t', 'p'] };
const forms = [];
for (const place of PLACES)
  for (const target of TARGETS)
    for (const depth of [1, 2, 3])
      for (const pieces of Object.keys(PIECES))
        for (const host of ['object', 'rows'])
          for (const as of ['scalar', 'object', 'list']) {
            const properties = (names) =>
              Object.fromEntries(names.map((name) => [name, number]));
            const piece = (name) =>
              PIECES[pieces].includes(name) && {
                allOf: [{ properties: properties([name]) }],
              };
            const $defs = {
              D1: {
                type: 'object',
                properties: properties(target),
                ...piece('t'),
              },
            };
            if (depth > 1)
              $defs.D2 = { $ref: '#/$defs/D1', properties: properties(['m']) };
            if (depth > 2)
              $defs.D3 = { $ref: '#/$defs/D2', properties: properties(['n']) };
            const use = {
              $ref: '#/$defs/D' + depth,
              properties: properties(place),
              ...piece('p'),
            };
            const at =
              host === 'rows' ? '#/properties/o/items' : '#/properties/o';
            // The declaration whose handler wins: the place, then the definitions from the outside in.
            const declared = new Map();
            for (const name of target)
              declared.set(name, '#/$defs/D1/properties/' + name);
            if (depth > 1) declared.set('m', '#/$defs/D2/properties/m');
            if (depth > 2) declared.set('n', '#/$defs/D3/properties/n');
            for (const name of place)
              declared.set(name, at + '/properties/' + name);
            if (PIECES[pieces].includes('t'))
              declared.set('t', '#/$defs/D1/allOf/0/properties/t');
            if (PIECES[pieces].includes('p'))
              declared.set('p', at + '/allOf/0/properties/p');
            declared.delete('x');
            const names = [...declared.keys()].sort();
            const outs = {};
            const writes = Object.fromEntries(names.map((name) => [name, {}]));
            names.forEach((one, index) => {
              if (as === 'scalar')
                for (const other of names.slice(index + 1)) {
                  outs[one + '_' + other] = number;
                  for (const name of [one, other])
                    writes[name]['/' + one + '_' + other] = { add: 0 };
                }
              else if (as === 'object') {
                outs['after_' + one] = {
                  type: 'object',
                  properties: properties(names),
                };
                for (const name of names)
                  writes[name][
                    '/after_' + one + (name === one ? '' : '/' + name)
                  ] = name === one ? { give: {} } : { add: 0 };
              } else {
                outs['after_' + one] = { type: 'array', items: number };
                names.forEach(
                  (name, i) =>
                    (writes[name][
                      '/after_' + one + (name === one ? '' : '/' + i)
                    ] =
                      name === one ? { give: names.map(() => 0) } : { add: 0 }),
                );
              }
            });
            const values = (base) =>
              Object.fromEntries(names.map((name, i) => [name, base + i]));
            const data = (base) =>
              host === 'rows'
                ? [values(base), values(base + 10)]
                : values(base);
            forms.push({
              name: [
                'handler-order',
                place.join('') + '+' + target.join(''),
                'depth-' + depth,
                'piece-' + pieces,
                host,
                as,
              ].join('/'),
              schema: {
                type: 'object',
                $defs,
                properties: {
                  ...outs,
                  o: host === 'rows' ? { type: 'array', items: use } : use,
                },
              },
              initial: { o: data(10) },
              steps: [{ merge: { o: data(40) } }],
              inject: Object.fromEntries(
                names.map((name) => [
                  declared.get(name),
                  [{ write: writes[name] }],
                ]),
              ),
            });
          }

/** Join the parts of a schema of an object. */
const obj = (properties, more) => ({ type: 'object', properties, ...more });
/** Add a form with an object and with rows, and each with and without an unrelated condition, which the engine refuses so far. */
function add(
  name,
  { defs, use, data, next, handlers, steps = [] },
  hosts = ['object', 'rows'],
) {
  for (const host of hosts)
    for (const gate of ['plain', 'gated']) {
      const at = host === 'rows' ? '#/properties/o/items' : '#/properties/o';
      const names = Object.keys(handlers);
      const outs = {};
      const inject = {};
      names.forEach((one, i) =>
        names.slice(i + 1).forEach((other) => {
          outs[one + '_' + other] = number;
        }),
      );
      for (const name of names)
        inject[handlers[name].replace('@', at)] = [
          {
            write: Object.fromEntries(
              Object.keys(outs)
                .filter((k) => k.split('_').includes(name))
                .map((k) => ['/' + k, { add: 0 }]),
            ),
          },
        ];
      const raise = (value, by) =>
        typeof value === 'number'
          ? value + by
          : Object.fromEntries(
              Object.entries(value).map(([k, v]) => [k, raise(v, by)]),
            );
      const wrap = (value, by) =>
        host === 'rows'
          ? [raise(value, by), raise(value, 2 * by)]
          : raise(value, by);
      const properties = {
        g: number,
        ...outs,
        o: host === 'rows' ? { type: 'array', items: use } : use,
      };
      if (gate === 'gated')
        properties.far = { ...number, controls: { active: '/g === 1' } };
      forms.push({
        name: ['handler-order', name, host, gate].join('/'),
        schema: { type: 'object', $defs: defs, properties },
        initial: { g: 1, o: wrap(data, 100) },
        steps: [
          { merge: { o: wrap(next ?? data, 300) } },
          ...steps,
          { merge: { o: wrap(next ?? data, 500) } },
        ],
        inject,
      });
    }
}
const ref = { $ref: '#/$defs/D' };
add('nested/a+b', {
  defs: { D: obj({ a: obj({ e: number }) }) },
  use: { ...ref, properties: { b: obj({ f: number }) } },
  data: { a: { e: 1 }, b: { f: 2 } },
  handlers: {
    e: '#/$defs/D/properties/a/properties/e',
    f: '@/properties/b/properties/f',
  },
});
add('nested/same-parent', {
  defs: { D: obj({ a: obj({ e: number }) }) },
  use: { ...ref, properties: { a: obj({ f: number }) } },
  data: { a: { e: 1, f: 2 } },
  handlers: {
    e: '#/$defs/D/properties/a/properties/e',
    f: '@/properties/a/properties/f',
  },
});
add('nested/parent-and-child', {
  defs: { D: obj({ a: obj({ e: number }) }) },
  use: { ...ref, properties: { f: number } },
  data: { a: { e: 1 }, f: 2 },
  handlers: { e: '#/$defs/D/properties/a/properties/e', f: '@/properties/f' },
});
add('leaf-reference/place', {
  defs: { L: number, D: obj({ e: number }) },
  use: { ...ref, properties: { f: { $ref: '#/$defs/L' } } },
  data: { e: 1, f: 2 },
  handlers: { e: '#/$defs/D/properties/e', f: '#/$defs/L' },
});
add('leaf-reference/target', {
  defs: { L: number, D: obj({ e: { $ref: '#/$defs/L' } }) },
  use: { ...ref, properties: { f: number } },
  data: { e: 1, f: 2 },
  handlers: { e: '#/$defs/L', f: '@/properties/f' },
});
add('three/one-each', {
  defs: {
    E: obj({ e: number }),
    D: { $ref: '#/$defs/E', properties: { m: number } },
  },
  use: { ...ref, properties: { f: number } },
  data: { e: 1, m: 2, f: 3 },
  handlers: {
    e: '#/$defs/E/properties/e',
    m: '#/$defs/D/properties/m',
    f: '@/properties/f',
  },
});
add('pieces/both', {
  defs: { D: obj({ x: number }, { allOf: [{ properties: { e: number } }] }) },
  use: { ...ref, allOf: [{ properties: { f: number } }] },
  data: { e: 1, f: 2 },
  handlers: {
    e: '#/$defs/D/allOf/0/properties/e',
    f: '@/allOf/0/properties/f',
  },
});
// The first fragment of the target gives `f` an earlier place, but only while it applies.
const flips = [{ set: ['g', 0] }];
for (const [name, first] of [
  ['applied', '/g === 1'],
  ['not-applied', '/g === 0'],
])
  add('pieces/first-' + name, {
    defs: {
      D: obj(
        { x: number },
        {
          allOf: [
            { controls: { active: first }, properties: { f: number } },
            { properties: { y: number, e: number } },
          ],
        },
      ),
    },
    use: {
      ...ref,
      allOf: [
        { properties: { z: number } },
        { properties: { w: number, f: number } },
      ],
    },
    data: { e: 1, f: 2 },
    handlers: {
      e: '#/$defs/D/allOf/1/properties/e',
      f: '@/allOf/1/properties/f',
    },
    steps: flips,
  });
add('no-reference/fragments', {
  defs: {},
  use: obj(
    { x: number },
    {
      allOf: [
        { controls: { active: '/g === 1' }, properties: { f: number } },
        { properties: { e: number, f: number } },
      ],
    },
  ),
  data: { e: 1, f: 2 },
  handlers: { e: '@/allOf/1/properties/e', f: '@/allOf/1/properties/f' },
  steps: flips,
});
add('field-controls', {
  defs: {},
  use: obj(
    { a: number, b: number },
    {
      allOf: [{ controls: { active: '/g === 1' }, properties: { q: number } }],
    },
  ),
  data: { a: 1, b: 2 },
  handlers: { a: '@/properties/a', b: '@/properties/b' },
  steps: flips,
});

for (const form of forms) console.log(JSON.stringify(form));
