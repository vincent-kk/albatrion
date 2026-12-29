/**
 * Print random forms of `several-ways` of the boundary table, one JSON object a line, without the answers of the model:
 * `node several-ways.mjs <first seed> <count>`. Several declarations bring one of two definitions to a place, each under a
 * condition of its own: pieces, both signs of one condition, branches of a tag, a field with an `active` and pieces in
 * pieces. The definitions can recur, and hold settings, flags, formulas and handlers. The inputs begin and end several
 * ways at once. The table leaves out the steps the model does not take and the forms it does not answer.
 */
import { createDice } from '../dice.mjs';

const [first, count] = process.argv.slice(2);
const N = { type: 'number' };
function create(seed) {
  const { chance, pick, count } = createDice(seed * 6151 + 71);
  const shuffle = (list) =>
    list
      .map((x) => [count(0, 1e6), x])
      .sort((l, r) => l[0] - r[0])
      .map(([, x]) => x);
  const when = (active, s) => ({ ...s, controls: { ...s.controls, active } });
  const ref = (name, more = {}) => ({ $ref: '#/$defs/' + name, ...more });
  const rooted = chance(0.4);
  const nullable = rooted || chance(0.4);
  let withDefaults = !rooted;
  const setting = (d, up = '../') => ({
    ...N,
    ...(withDefaults && chance(0.45) && { default: d }),
    ...(chance(0.25) && {
      controls: {
        [pick(['visible', 'readOnly', 'disabled'])]: pick([
          up + 'g === 1',
          '/a === 1',
          up + 'x !== 5',
        ]),
      },
    }),
  });
  const inject = {};
  const handle = (place, value) => {
    if (chance(0.45))
      inject[place] = [
        {
          ...(chance(0.2) && { when: 1 }),
          write: {
            [pick(['/out', '/out', '/out2'])]: pick([
              value,
              { add: 0 },
              { add: value },
            ]),
          },
        },
      ];
  };
  const define = (name, base) => {
    const at = '#/$defs/' + name;
    const fields = [
      ['g', N],
      ['x', setting(base)],
      ['y', setting(base + 1)],
    ];
    if (chance(0.5))
      fields.push([
        'c',
        when(
          pick(['../x === 1', '../g === 1', '../g !== 1', '/b === 1']),
          setting(base + 2),
        ),
      ]);
    if (chance(0.2))
      fields.push([
        's',
        when(pick(['../g === 1', '../x === 1']), {
          type: 'object',
          properties: {
            u: setting(base + 3, '../../'),
            t: when(
              pick(['../u === 1', '../../g === 1']),
              withDefaults ? { ...N, default: base + 4 } : N,
            ),
          },
        }),
      ]);
    if (chance(0.3))
      fields.push([
        'z',
        { ...N, controls: { derived: pick(['../x', '../g + 3', '/a + 5']) } },
      ]);
    const recursion = pick(
      rooted
        ? ['field', 'pieces', 'pieces', 'list', 'both signs', 'none']
        : ['field', 'pieces', 'list', 'none'],
    );
    const self = () =>
      ref(
        name,
        chance(0.2)
          ? { title: 'level' }
          : chance(0.12)
            ? {
                properties: {
                  y: withDefaults
                    ? { ...N, default: 40 }
                    : { ...N, controls: { visible: '../g !== 1' } },
                },
              }
            : {},
      );
    const allOf = [];
    if (recursion === 'field')
      fields.push([
        'n',
        when(
          pick(
            rooted
              ? ['../g === 1', '../x === 1', '/a === 1']
              : ['../g === 1', '../x === 1'],
          ),
          self(),
        ),
      ]);
    if (recursion === 'list')
      fields.push(['n', { type: 'array', items: self() }]);
    if (recursion === 'pieces')
      for (const active of shuffle(
        rooted
          ? ['/a === 1', '/b === 1', './g === 1', './x === 1']
          : ['./g === 1', './x === 1', './g === 1 && ./x === 1'],
      ).slice(0, count(2, 3)))
        allOf.push(
          when(active, {
            properties: {
              ...(chance(0.3) && { w: setting(base + 5) }),
              n: self(),
            },
          }),
        );
    if (recursion === 'both signs')
      allOf.push(
        when('./g === 1', { properties: { n: self() } }),
        when('./g !== 1', { properties: { n: self(), w: { ...N } } }),
      );
    if (chance(0.6))
      allOf.push(
        when(pick(['./g === 1', './g !== 1', './x === 1', '/b === 1']), {
          properties: {
            v: setting(base + 7),
            ...(chance(0.3) && { x: setting(base + 8) }),
          },
        }),
      );
    const D = {
      type: nullable ? ['object', 'null'] : 'object',
      properties: Object.fromEntries(shuffle(fields)),
      ...(allOf.length && { allOf: shuffle(allOf) }),
    };
    handle(at + '/properties/x', base + 10);
    handle(at + '/properties/y', base + 11);
    if (chance(0.5)) handle(at + '/properties/g', base + 12);
    D.allOf?.forEach((piece, i) => {
      if (piece.properties?.v)
        handle(`${at}/allOf/${i}/properties/v`, base + 13);
    });
    return [D, recursion];
  };
  const [D, rd] = define('D', 2);
  const [E, re] = define('E', 50);
  const box = pick(['object', 'object', 'object', 'list']);
  const target = (one) => {
    const name = one ?? pick(['D', 'D', 'D', 'E']);
    return pick([
      () => ref(name),
      () => ref(name),
      () => ref(name),
      () => ref(name, { title: 'one' }),
      () => ref(name, { properties: { y: { ...N, default: 30 } } }),
      () => ref('W'),
      () => ({
        type: D.type,
        allOf: shuffle([
          when('/a === 1', ref('D')),
          ref('E'),
          when('/b === 1', ref('D')),
        ]),
      }),
      () => ({
        allOf: [ref(name), { properties: { y: { ...N, default: 33 } } }],
      }),
    ])();
  };
  const use = (one) =>
    box === 'list' ? { type: 'array', items: target(one) } : target(one);
  withDefaults = true;
  const names = chance(0.25) ? ['p', 'q'] : ['p'];
  const properties = {
    a: N,
    b: N,
    ...(chance(0.5) && { e: N }),
    out: N,
    out2: N,
  };
  const allOf = [];
  const kinds = [{}, {}];
  let tagged = false;
  const used = [];
  for (const name of names) {
    const ways = shuffle([
      'a',
      'b',
      'not a',
      'signs',
      'tag',
      'tags',
      'field',
      'plain',
      'nested',
      'same',
    ]).slice(0, pick([2, 2, 3, 3, 4]));
    used.push(...ways);
    const extra = (v) =>
      chance(0.35) ? { ['x' + name + allOf.length]: { ...N, default: v } } : {};
    for (const way of ways)
      switch (way) {
        case 'a':
          allOf.push(
            when('./a === 1', {
              properties: { [name]: use('D'), ...extra(71) },
            }),
          );
          break;
        case 'b':
          allOf.push(
            when('./b === 1', { properties: { ...extra(72), [name]: use() } }),
          );
          break;
        case 'not a':
          allOf.push(when('./a !== 1', { properties: { [name]: use() } }));
          break;
        case 'signs':
          allOf.push(
            when('./b === 1', { properties: { [name]: use('D') } }),
            when('./b !== 1', { properties: { [name]: use() } }),
          );
          break;
        case 'tag':
          tagged = true;
          kinds[count(0, 1)][name] = use('D');
          break;
        case 'tags':
          tagged = true;
          kinds[0][name] = use('D');
          kinds[1][name] = use('D');
          break;
        case 'field':
          properties[name] = when(
            pick(['../a === 1', '../b === 1', '../a !== 1']),
            use('D'),
          );
          break;
        case 'plain':
          allOf.push({ properties: { [name]: use() } });
          break;
        case 'nested':
          allOf.push(
            when('./a === 1', {
              allOf: [when('./b === 1', { properties: { [name]: use('D') } })],
            }),
          );
          break;
        case 'same':
          allOf.push(
            when('./a === 1', { properties: { [name]: use('D') } }),
            when('./b === 1', { properties: { [name]: use('D') } }),
          );
          break;
      }
  }
  const pieces = shuffle(allOf);
  pieces.forEach((piece, i) => {
    for (const key of Object.keys(piece.properties ?? {}))
      if (/^x[pq]/.test(key)) handle(`#/allOf/${i}/properties/${key}`, 90 + i);
  });
  if (tagged) properties.kind = N;
  const schema = {
    type: 'object',
    properties,
    ...(pieces.length && { allOf: pieces }),
    ...(tagged && {
      controls: { discriminator: 'kind' },
      oneOf: kinds.map((list, k) => ({
        properties: { kind: { ...N, const: k }, ...list },
      })),
    }),
    $defs: { D, E, W: { type: D.type, allOf: [ref('D')] } },
  };
  const isList = rd === 'list' || re === 'list';
  const level = (d) =>
    Object.fromEntries(
      shuffle([
        ...(chance(0.9) ? [['g', count(0, 2)]] : []),
        ...(chance(0.7) ? [['x', pick([1, 5, 7])]] : []),
        ...(chance(0.3) ? [['y', 8]] : []),
        ...(chance(0.25) ? [['v', 9]] : []),
        ...(chance(0.25) ? [['zz', 1]] : []),
        ...(chance(0.2) ? [['s', { u: count(0, 2) }]] : []),
        ...(d > 0 && chance(0.75)
          ? [
              [
                'n',
                isList && rd === re
                  ? [level(d - 1), ...(chance(0.3) ? [level(0)] : [])]
                  : isList && chance(0.5)
                    ? [level(d - 1)]
                    : level(d - 1),
              ],
            ]
          : rooted || (nullable && chance(0.3))
            ? [['n', null]]
            : []),
      ]),
    );
  const value = (d = pick([1, 1, 2])) =>
    box === 'list'
      ? Array.from({ length: count(1, 2) }, () => level(d - 1))
      : level(d);
  const digits = () => ({
    a: count(0, 1),
    b: count(0, 1),
    ...(tagged && { kind: count(0, 2) }),
  });
  const now = digits();
  const initial = Object.fromEntries(
    shuffle([...Object.entries(now), ...names.map((name) => [name, value()])]),
  );
  const flip = (...keys) => {
    for (const key of keys) now[key] = 1 - now[key];
    return keys.length === 1 && chance(0.5)
      ? { set: [keys[0], now[keys[0]]] }
      : {
          merge: Object.fromEntries(
            shuffle(keys).map((key) => [key, now[key]]),
          ),
        };
  };
  const step = () =>
    pick([
      () => flip('a', 'b'),
      () => flip('a', 'b'),
      () => flip('a'),
      () => flip('b'),
      () =>
        tagged
          ? ((now.kind = (now.kind + count(1, 2)) % 3),
            {
              merge: {
                kind: now.kind,
                ...(chance(0.4) && { a: (now.a = 1 - now.a) }),
              },
            })
          : flip('a'),
      () => ({ merge: { [pick(names)]: value(1) } }),
      () => {
        Object.assign(now, digits());
        return { merge: { ...now, [pick(names)]: value(1) } };
      },
      () => {
        Object.assign(now, digits());
        return {
          overwrite: {
            ...now,
            ...Object.fromEntries(names.map((name) => [name, value()])),
          },
        };
      },
      () =>
        box === 'list'
          ? pick([
              { push: ['p', level(1)] },
              { insert: ['p', 0, level(1)] },
              { remove: ['p', 0] },
            ])
          : { set: [['p', pick(['x', 'g'])], count(0, 1)] },
      () =>
        box === 'list'
          ? { set: [['p', 0, 'x'], count(0, 1)] }
          : { set: [['p', 'g'], count(0, 1)] },
    ])();
  return {
    schema,
    ...(Object.keys(inject).length && { inject }),
    initial,
    steps: Array.from({ length: 6 }, step),
  };
}
const seen = new Set();
for (let seed = Number(first); seed < Number(first) + Number(count); seed++) {
  const form = create(seed);
  const text = JSON.stringify(form.schema);
  if (seen.has(text)) continue;
  seen.add(text);
  console.log(JSON.stringify({ name: 'several-ways/' + seed, ...form }));
}
