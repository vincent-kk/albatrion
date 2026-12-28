/**
 * Print the forms drawn for the origin `redesign-audit`, one JSON form per line, without the model's answers:
 * `node tools/model-scenes/boundary-generators/redesign-audit.mjs`. `boundary-answers.jsonl` holds a part of them, with
 * the origin before each name. One seed is shared by the families in the order they are declared.
 */
let seed = 442270;
const rand = (n) =>
  ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 5) % n;
const pick = (...a) => a[rand(a.length)],
  chance = () => rand(2) === 1;
const n = { type: 'number' },
  obj = (properties, allOf, nullable = false) => ({
    type: nullable ? ['object', 'null'] : 'object',
    properties,
    allOf,
  }),
  list = (items, prefix) => ({
    type: ['array', 'null'],
    items,
    ...(prefix && { prefixItems: [prefix] }),
  }),
  frag = (active, properties) => ({ controls: { active }, properties }),
  calc = (derived) => ({ ...n, controls: { derived } }),
  set = (key, v) => ({ set: [key, v] }),
  on = (v) => set('on', v),
  insert = (v) => ({ insert: ['rack', 0, v] }),
  remove = { remove: ['rack', 0] },
  replace = (v) => set('rack', v);
const all = [],
  add = (name, schema, initial, steps) =>
    all.push({ name, schema, initial, steps });
const conditions = [
  './tag === 1',
  './tag === undefined',
  './spare === 3',
  '/on === 1',
  './tag !== 2',
  './mark === undefined',
];
const leaf = (test, formula, def) =>
  obj(
    { tag: n, ...(formula && { sum: calc(formula) }) },
    [frag(test, { mark: def ? { ...n, default: 9 } : n })],
    true,
  );
const val = (tag, mark) => ({ tag, mark, spare: 3 });
for (let i = 0; i < 540; i++) {
  const test =
      i % 6 === 5 && Math.floor(i / 90) % 2
        ? './mark !== undefined'
        : conditions[i % 6],
    kind = Math.floor(i / 6) % 5,
    start = Math.floor(i / 30) % 3,
    form = Math.floor(i / 90);
  const part = leaf(test, [null, '../tag + 1', '/on + 1'][start], form % 2);
  const box = obj({ part }, undefined, true),
    x = val(1, 12 + i),
    y = val(2, 15);
  const a =
    kind === 0
      ? null
      : kind === 1
        ? { part: null }
        : kind === 2
          ? { part: {} }
          : kind === 3
            ? {}
            : { part: y };
  const b = { part: x },
    c = { part: y };
  if (form <= 1)
    add('direct ' + i, obj({ on: n, box }), { on: 1, box: a }, [
      { merge: { box: b } },
      on(2),
      { merge: { box: c } },
      { merge: { box: a } },
      { merge: { box: b } },
      on(1),
    ]);
  else if (form <= 3)
    add(
      'restart ' + i,
      obj({ on: n, rack: list(box) }),
      { on: 1, rack: [a, b] },
      [replace([b, c]), on(2), replace([c, a]), insert(a), remove, on(1)],
    );
  else
    add(
      'cross ' + i,
      obj({ on: n, rack: list(obj({ part, extra: n }, undefined, true), box) }),
      { on: 1, rack: [a, b] },
      [remove, insert(a), on(2), replace([b, a]), insert(c), remove],
    );
}
for (let i = 0; i < 3300; i++) {
  const family = ['pulse', 'move', 'borrow', 'sibling', 'inside', 'hidden'][
    i % 6
  ];
  const gen = () =>
    leaf(
      pick(...conditions.slice(0, 5)),
      pick(null, null, null, '../tag + 1', '/on + 1'),
      chance(),
    );
  const sample = () => val(pick(1, 2, 3), rand(5000) + 1);
  const a = sample(),
    b = sample();
  let rack = list(gen()),
    schema,
    initial = { on: 1, rack: [pick(null, a)] },
    steps;
  if (family === 'move') {
    rack = list(
      gen(),
      pick(obj({ tag: n }), obj({ mark: n }), obj({ spare: n }), gen()),
    );
    steps = [insert(b), remove, replace([null, b]), replace([a, null])];
  } else if (family === 'sibling') {
    const item = leaf(
      pick('/rack/0/tag === 1', '/rack/1/tag !== 2', '/rack/0/spare === 3'),
      pick(null, '/rack/1/tag + 1', '/rack/0/tag + 1'),
      chance(),
    );
    rack = list(item);
    steps = [insert(b), remove, replace([null, b]), replace([a, null])];
  } else if (family === 'inside') {
    rack = list(list(gen()), chance() ? list(obj({ tag: n })) : null);
    initial.rack = [pick(null, [a], [null])];
    steps = [insert([b]), remove, replace([[b]]), replace([[a]])];
  } else if (family === 'pulse') {
    schema = obj({
      on: n,
      first: calc('/on + 1'),
      rack: {
        ...rack,
        controls: { active: pick('/first === 2', '/first !== 3') },
      },
    });
    steps = [
      { merge: { on: 2, rack: [b] } },
      { merge: { rack: [a] } },
      on(1),
      on(2),
      on(1),
    ];
  } else {
    const other = pick(n, { type: 'string' }, obj({ tag: n }));
    schema = obj({ on: n }, [
      frag('/on === 1', { rack }),
      frag('/on === 2', { rack: other }),
    ]);
    initial.on = pick(0, 1, 2);
    steps =
      family === 'borrow'
        ? [{ merge: { on: 2, rack: [b] } }, on(1), replace([a]), on(2), on(1)]
        : [on(0), { merge: { rack: [b] } }, on(2), on(1), replace([a])];
  }
  add(family + ' ' + i, schema ?? obj({ on: n, rack }), initial, steps);
}
for (let i = 0; i < 32; i++) {
  const node = obj(
    {
      next: i % 2 ? list({ $ref: '#/$defs/link' }) : { $ref: '#/$defs/link' },
      tag: n,
      sum: calc(i % 4 < 2 ? '../tag + 1' : '/on + 1'),
    },
    undefined,
    true,
  );
  const item = (v) => ({ tag: v, next: i % 2 ? [] : null, loose: 8 });
  const row = { ...item(i), next: i % 2 ? [item(i + 1)] : item(i + 1) };
  add(
    'recursive ' + i,
    {
      ...obj({ on: n, rack: list({ $ref: '#/$defs/link' }) }),
      $defs: { link: node },
    },
    { on: 1, rack: [row] },
    [on(3), insert(row), remove, replace([item(2)]), on(4)],
  );
}
for (let i = 0; i < 16; i++) {
  const row = leaf('./tag === 1', '/on + 1', true);
  add(
    'rollback ' + i,
    obj({
      on: n,
      rack: list(row),
      loop: {
        ...n,
        default: 1,
        controls: { active: '/on === 2 && ../loop === undefined' },
      },
    }),
    { on: 1, rack: [null] },
    [
      { merge: { on: 2, rack: [val(1, i)] } },
      replace([val(2, i)]),
      on(3),
      insert(val(1, i + 1)),
      remove,
    ],
  );
}
for (let i = 0; i < 640; i++) {
  const name = ['delay', 'shelter', 'again', 'clash'][i % 4];
  const test = pick(
    './tag === 1',
    './spare === undefined',
    './spare === 3',
    './tag === undefined',
  );
  const mark = chance() ? { ...n, default: 4 } : n;
  const item = obj(
    { tag: { ...n, ...(chance() && { controls: { active: '/on !== 2' } }) } },
    [frag(test, { mark })],
    true,
  );
  const rack = list(item),
    a = val(pick(1, 2), rand(3000)),
    b = { tag: pick(1, 2), mark: rand(3000) };
  const other = pick(n, { type: 'string' }, obj({ tag: n }));
  if (name === 'delay') {
    const schema = obj({ on: n, first: calc('/on'), second: calc('/first') }, [
      frag('/second === 1', { rack }),
      frag('/on === 2 && /first === 1', { rack: other }),
      frag('/second === 2', { rack }),
    ]);
    add(name + ' ' + i, schema, { on: 1, rack: [pick(null, a)] }, [
      { merge: { on: 2, rack: [b] } },
      on(1),
      on(2),
    ]);
  } else if (name === 'shelter') {
    const box = {
      ...obj(
        { rack: { ...rack, controls: { active: '/on === 1' } } },
        undefined,
        true,
      ),
      controls: { active: '/on !== 0' },
    };
    add(name + ' ' + i, obj({ on: n, box }), { on: 1, box: { rack: [a] } }, [
      on(0),
      { merge: { box: { rack: [b] } } },
      on(2),
      on(1),
      { merge: { box: null } },
      { merge: { box: { rack: [a] } } },
    ]);
  } else if (name === 'again') {
    const wrapped = list(
      obj({
        part: item,
        other: { type: ['object', 'null'], properties: { a: n } },
      }),
    );
    add(
      name + ' ' + i,
      obj({ on: n, rack: wrapped }),
      { on: pick(1, 2), rack: [{ part: pick(a, null), other: null }] },
      [
        replace([{ part: b, other: { a: 7 } }]),
        on(1),
        replace(null),
        replace([{ part: a, other: null }]),
        on(2),
      ],
    );
  } else {
    const schema = obj({ on: n }, [
      frag('/on !== 0', { rack }),
      frag('/on !== 1', { rack: other }),
    ]);
    add(name + ' ' + i, schema, { on: pick(1, 2, 0), rack: [a] }, [
      on(2),
      { merge: { rack: [b] } },
      on(0),
      on(1),
      on(2),
      on(1),
    ]);
  }
}
add(
  'scale-object',
  obj({ on: n }, [
    frag('/on === 1', {
      rack: list(obj({ tag: n }, [frag('./tag === 1', { mark: n })])),
    }),
    frag('/on === 2', { rack: obj({ x: n }) }),
  ]),
  { on: 1, rack: [{ tag: 0, mark: 0 }] },
  [on(0), { merge: { rack: [{ tag: 1, mark: 0 }] } }, on(2), on(1)],
);
add(
  'scale-copy',
  obj({
    rack: list(obj({ part: leaf('./tag === 1', null, false) })),
    other: list(n),
  }),
  { rack: [{ part: null }], other: [2] },
  [replace([{ part: { tag: 1, mark: 13 } }])],
);
for (const nested of [true, false])
  for (const def of [true, false])
    for (const put of [false, true]) {
      const part = obj(
        {},
        [frag('./spare === 3', { mark: { ...n, ...(def && { default: 9 }) } })],
        true,
      );
      const init = { spare: 3, ...(put && { mark: 7 }) };
      const wrap = (x) => (nested ? { part: x } : x);
      const schema = obj({
        rack: list(nested ? obj({ part }, undefined, true) : part),
      });
      add(
        'restore ' + ((nested ? 0 : 4) + (def ? 0 : 2) + Number(put)),
        schema,
        { rack: [wrap(init)] },
        [replace([null])],
      );
    }
add(
  'abort-report',
  obj({
    on: n,
    loop: {
      ...n,
      default: 1,
      controls: { active: '/on === 2 && ../loop === undefined' },
    },
  }),
  { on: 1 },
  [on(2), on(3)],
);
for (let k = 0; k < 8; k++) {
  const item = obj({ tag: { ...n, controls: { active: '/on !== 2' } } }, [
    frag('./tag === undefined', { mark: { ...n, default: 4 } }),
  ]);
  const rack = { type: 'array', items: item };
  const schema = [
    obj({ on: n, rack }),
    obj({ on: n }, [frag('/on === 2', { rack })]),
    obj({ on: n }, [frag('/on === 1', { rack }), frag('/on === 2', { rack })]),
    obj({ on: n, first: calc('/on') }, [
      frag('/first === 1', { rack }),
      frag('/first === 2', { rack }),
    ]),
  ][k % 4];
  const data = { tag: 1, ...(k >= 4 && { mark: 7 }) };
  add('gateReset ' + k, schema, { on: 1, rack: [data] }, [on(2)]);
  add(
    'fresh ' + k,
    schema,
    { on: 2, ...(k % 4 === 3 && { first: 2 }), rack: [data] },
    [],
  );
}
for (let i = 0; i < 400; i++) {
  const hidden = pick('/on !== 2', '/on === 1', '/on !== 2', '/on === 2');
  const item = obj(
    { tag: { ...n, controls: { active: hidden } } },
    [
      frag(pick('./tag === undefined', './tag === 1', './tag !== 1'), {
        mark: { ...n, default: 4 },
      }),
    ],
    true,
  );
  const rack = list(item, chance() ? obj({ tag: n }) : null);
  const value = {
    tag: pick(1, 2),
    spare: rand(4000),
    ...(chance() && { mark: 7 }),
  };
  const rows = rack.prefixItems ? [null, value] : [value];
  const schema = obj({ on: n }, [frag('/on === 2', { rack })]);
  add('masked ' + i, schema, { on: 2, rack: rows }, [
    on(1),
    on(2),
    replace([null]),
    replace(rows),
  ]);
}
for (const present of [false, true]) {
  const item = obj({ tag: { ...n, controls: { active: '/on !== 2' } } }, [
    frag('./tag === 1', { mark: { ...n, default: 4 } }),
  ]);
  const rack = { type: 'array', items: item };
  add(
    'inverse ' + Number(present),
    obj({ on: n }, [frag('/on === 2', { rack })]),
    { on: 2, rack: [{ tag: 1, ...(present && { mark: 7 }) }] },
    [],
  );
}
add(
  'held',
  obj({ on: n }, [
    frag('/on === 1', { rack: list(obj({ tag: n })) }),
    frag('/on === 2', { rack: n }),
  ]),
  { on: 1, rack: [{ tag: 2 }] },
  [{ merge: { on: 2, rack: [{ tag: 3 }] } }, on(1)],
);
add(
  'restarted',
  obj({
    rack: list(
      obj({ part: leaf('./tag === 1', null, false) }, undefined, true),
    ),
  }),
  { rack: [null] },
  [replace([{ part: { tag: 1, mark: 7 } }])],
);
for (let i = 0; i < 32; i++) {
  const item = obj({ tag: n }, undefined, true);
  const rack = list(item, i % 2 ? obj({ tag: n, other: n }) : null);
  const read = '/rack/' + (i % 3) + '/tag';
  const prop =
    i % 4 < 2
      ? calc(read + ' + 1')
      : { ...n, controls: { active: read + ' === 1' }, default: 9 };
  add('watch ' + i, obj({ rack, out: prop }), { rack: [{ tag: i }, null] }, [
    insert({ tag: 1 }),
    remove,
    replace([null, { tag: 1 }]),
  ]);
}
for (const form of all) console.log(JSON.stringify(form));
