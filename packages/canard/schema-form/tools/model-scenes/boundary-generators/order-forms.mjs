/**
 * Print the forms of `order-forms` of the boundary table, one JSON object a line, without the answers of the model. Two
 * definitions D and E give the same names, and pieces bring them in an order that depends on which conditions hold, so
 * only the order of the declarations that apply decides a setting. Every form stands twice: with a recursion, and
 * (`…/finite`) with its levels written out, and both have to show the same. The table holds one pair for every setting
 * and every order of the pieces; with the argument `all` every shape, place and spelling is printed.
 */
const N = { type: 'number' };
const when = (active, schema) =>
  active ? { ...schema, controls: { ...schema.controls, active } } : schema;
/** What D (0) and E (1) say about their fields, and the order in which they name them. */
const SETTINGS = {
  handler: () => ({ x: N }),
  default: (i) => ({ x: { ...N, default: i + 1 } }),
  derived: (i) => ({ x: { ...N, controls: { derived: '../g * ' + (i + 2) } } }),
  'derived-one': (i) => ({
    x: i ? N : { ...N, controls: { derived: '../g + 5' } },
  }),
  'default-one': (i) => ({ x: i ? { ...N, default: 7 } : N }),
  empty: (i) => ({
    o: {
      type: 'object',
      properties: { v: N },
      options: { omitEmpty: i === 0 },
    },
  }),
  trail: (i) => ({
    l: {
      type: 'array',
      items: { type: 'object', properties: { v: N } },
      options: { omitTrailingEmpty: i === 0 },
    },
  }),
  visible: (i) => ({
    x: { ...N, controls: { visible: i ? '../g !== 1' : '../g === 1' } },
  }),
  readOnly: (i) => ({
    x: { ...N, controls: { readOnly: i ? '../g !== 1' : '../g === 1' } },
  }),
  names: (i) => (i ? { y: N, x: N } : { x: N, y: N }),
  'names-apart': (i) => (i ? { y: N, z: N } : { x: N, z: N }),
};
const HANDLED = {
  handler: [['x', 11, 22]],
  names: [
    ['x', 11, 12],
    ['y', 21, 22],
  ],
  'names-apart': [
    ['x', 11, 0],
    ['y', 0, 22],
    ['z', 31, 32],
  ],
};
/** The pieces around the place: which definition each brings, under which condition. */
const PIECES = {
  ded: [
    [0, 'a'],
    [1, ''],
    [0, 'b'],
  ],
  ede: [
    [1, 'a'],
    [0, ''],
    [1, 'b'],
  ],
  dedc: [
    [0, 'a'],
    [1, 'c'],
    [0, 'b'],
  ],
  ed: [
    [1, 'a'],
    [0, 'b'],
  ],
  dede: [
    [0, 'a'],
    [1, 'b'],
    [0, 'c'],
    [1, 'a'],
  ],
};
const SHAPES = {
  field: (d) => d,
  row: (d) => ({ type: 'array', items: d }),
  tuple: (d) => ({ type: 'array', prefixItems: [d], items: d }),
  deep: (d) => ({ type: 'object', properties: { q: d } }),
};
const forms = [];
for (const [setting, fields] of Object.entries(SETTINGS))
  for (const [order, pieces] of Object.entries(PIECES))
    for (const [shape, wrap] of Object.entries(SHAPES))
      for (const own of [false, true])
        for (const named of [false, true])
          for (const finite of [false, true]) {
            const names = ['D', 'E'];
            const $defs = {};
            const inject = {};
            const define = (i, level) => {
              const next = finite
                ? level < 3
                  ? {
                      n: {
                        $ref: `#/$defs/${names[i]}${level + 1}`,
                        controls: { active: '../g === 1' },
                      },
                    }
                  : {}
                : {
                    n: {
                      $ref: '#/$defs/' + names[i],
                      controls: { active: '../g === 1' },
                    },
                  };
              const name = names[i] + (finite ? level || '' : '');
              $defs[name] = {
                type: 'object',
                properties: {
                  g: N,
                  ...(own
                    ? { ...fields(i), ...next }
                    : { ...next, ...fields(i) }),
                },
              };
              for (const [field, d, e] of HANDLED[setting] ?? [])
                if ([d, e][i])
                  inject[`#/$defs/${name}/properties/${field}`] = [
                    { write: { '/out': [d, e][i] + 0 } },
                  ];
            };
            for (const i of [0, 1])
              for (let level = 0; level < (finite ? 4 : 1); level++)
                define(i, level);
            const bring = (i) =>
              named
                ? { $ref: '#/$defs/' + 'AB'[i] }
                : { properties: { p: wrap({ $ref: '#/$defs/' + names[i] }) } };
            if (named)
              for (const i of [0, 1])
                $defs['AB'[i]] = {
                  type: 'object',
                  properties: { p: wrap({ $ref: '#/$defs/' + names[i] }) },
                };
            const schema = {
              type: 'object',
              properties: { a: N, b: N, c: N, out: N },
              $defs,
              allOf: pieces.map(([i, letter]) =>
                when(letter && `./${letter} === 1`, bring(i)),
              ),
            };
            const box = (d) =>
              shape === 'field'
                ? d
                : shape === 'deep'
                  ? { q: d }
                  : [d, structuredClone(d)];
            const data = (g) =>
              box({
                g: 1,
                ...(setting === 'trail' && { l: [{ v: 1 }, {}] }),
                n: { g, ...(setting === 'trail' && { l: [{}] }) },
              });
            const steps = [
              { set: ['b', 1] },
              { merge: { a: 0, c: 1 } },
              { merge: { a: 1, b: 0, c: 0, p: data(1) } },
              { set: ['c', 1] },
              { overwrite: { a: 0, b: 1, c: 1, p: data(0) } },
              { set: ['a', 1] },
              { set: ['b', 0] },
            ];
            forms.push({
              name: [
                'order-forms',
                setting,
                order,
                shape,
                own ? 'first' : 'last',
                named ? 'named' : 'plain',
                finite ? 'finite' : 'recursive',
              ].join('/'),
              schema,
              ...(Object.keys(inject).length && { inject }),
              initial: { a: 1, b: 0, c: 0, p: data(0) },
              steps,
            });
          }
/** One pair of every setting and order, the shapes in turn. */
const choose = (all) => {
  const groups = Object.groupBy(all, ({ name }) =>
    name.split('/').slice(1, 3).join(' '),
  );
  return Object.keys(groups)
    .sort()
    .flatMap((group, index) => {
      const pairs = Object.groupBy(groups[group], ({ name }) =>
        name.slice(0, name.lastIndexOf('/')),
      );
      const names = Object.keys(pairs).sort();
      return pairs[names[(index * 5) % names.length]];
    });
};
for (const form of process.argv[2] === 'all' ? forms : choose(forms))
  console.log(JSON.stringify(form));
