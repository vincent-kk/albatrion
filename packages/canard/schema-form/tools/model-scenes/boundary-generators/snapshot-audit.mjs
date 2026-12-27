/**
 * Print the forms drawn for the origin `snapshot-audit`, one JSON form per line, without the model's answers:
 * `node tools/model-scenes/boundary-generators/snapshot-audit.mjs`. `boundary-answers.jsonl` holds a part of them, with
 * the origin before each name.
 */
{
  const number = { type: 'number' },
    string = { type: 'string' };
  const object = (properties, ...fragments) => ({
    type: 'object',
    properties,
    ...(fragments.length && { allOf: fragments }),
  });
  const fragment = (active, properties) => ({
    controls: { active },
    properties,
  });
  const list = (items, prefix) => ({
    type: 'array',
    ...(items && { items }),
    ...(prefix && { prefixItems: [prefix] }),
  });
  const gate = (active, value = 3) => ({
    ...number,
    default: value,
    controls: { active },
  });
  const derive = (derived) => ({ ...number, controls: { derived } });
  const set = (key, value) => ({ set: [key, value] });
  const merge = (value) => ({ merge: value });
  const pick = (values) => values[Math.floor(random() * values.length)];
  let seed = 9312249;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const draw = () => 1 + Math.floor(random() * 7500);
  const cases = [];
  function add(name, schema, initial, ...steps) {
    cases.push({ name, schema, initial, steps });
  }
  const turn = [set('switcher', 1), set('switcher', 0)];
  const enabled = '/switcher === 1';
  add(
    'stop/declaration',
    object(
      {
        switcher: number,
        base: number,
        same: derive('../base + 1'),
        mirror: derive('../same + 1'),
      },
      fragment(enabled, { same: derive('../base + 6') }),
    ),
    { switcher: 0, base: 2 },
    ...turn,
    set('base', 5),
  );
  add(
    'stop/type',
    object(
      { switcher: number, read: gate("typeof /box === 'number'") },
      fragment(enabled, { box: number }),
      fragment('/switcher !== 1', { box: string }),
    ),
    { switcher: 0, box: '7' },
    ...turn,
  );
  add(
    'stop/output',
    object(
      { switcher: number, box: string, flag: gate("/box === ''") },
      fragment(enabled, { box: { ...string, options: { omitEmpty: false } } }),
    ),
    { switcher: 0, box: '' },
    ...turn,
  );
  add(
    'stop/record',
    object({
      box: object({ inside: number }),
      probe: gate('/box/extra === 7'),
    }),
    { box: { inside: 1, extra: 4 } },
    merge({ box: { extra: 7 } }),
    merge({ box: { extra: 4 } }),
  );
  add(
    'stop/no-field',
    object({ probe: gate('/neverDeclared === 7') }),
    { neverDeclared: 1 },
    merge({ neverDeclared: 7 }),
    { overwrite: {} },
  );
  add(
    'stop/list-template',
    object(
      { switcher: number, box: list(null) },
      fragment(enabled, { box: list(object({ num: number })) }),
      fragment('/switcher !== 1', { box: list(object({ txt: string })) }),
    ),
    { switcher: 0, box: [{ txt: 'z', num: 5 }] },
    ...turn,
  );
  add(
    'stop/tuple-template',
    object({ lanes: list(object({ num: number }), object({ txt: string })) }),
    { lanes: [{ txt: 'z', num: 5 }] },
    { insert: ['lanes', 0, { txt: 'a' }] },
    { remove: ['lanes', 0] },
  );
  add(
    'stop/conflict',
    object(
      {
        switcher: number,
        box: object({ v: number }),
        probe: gate('/box/v === 7'),
      },
      fragment(enabled, { box: number }),
    ),
    { switcher: 0, box: { v: 7 } },
    ...turn,
  );
  add(
    'stop/protection',
    object(
      { switcher: number, middle: derive('../switcher + 1') },
      fragment(enabled, {
        protected: { ...derive('../middle + 1'), default: 44 },
      }),
    ),
    { switcher: 0 },
    ...turn,
  );
  add(
    'stop/discard',
    object({
      switcher: number,
      spin: gate('/switcher === 1 && /spin === undefined', 5),
      stable: number,
    }),
    { switcher: 0, stable: 2 },
    merge({ switcher: 1, stable: 3 }),
    set('stable', 5),
  );
  for (let index = 0; index < 224; index++) {
    const nonce = draw(),
      mode = pick([0, 1]),
      bonus = pick([2, 3, 4, 5]);
    const box = object(
      {
        solid: number,
        text: { ...string, options: { omitEmpty: true } },
        shadow: gate('/switcher === 0', bonus),
      },
      fragment('/switcher === 1', {
        text: { ...string, options: { omitEmpty: false } },
        fleck: { ...number, default: bonus },
      }),
    );
    const schema = object(
      {
        switcher: number,
        box: { ...box, type: ['object', 'null'] },
        tag: gate(
          pick([
            "/box/text === ''",
            '/box/side === 1',
            '/box/fleck !== undefined',
            '/box/solid === undefined',
          ]),
        ),
        echo: derive('../switcher + 1'),
        late: gate('/echo === 2', bonus),
      },
      fragment(pick(['/switcher === 1', '/echo === 1']), {
        box: pick([
          number,
          object({ solid: string }),
          object({ fleck: number }),
          object({ side: number }),
        ]),
      }),
    );
    const value = () => ({
      solid: pick([1, null, '8']),
      text: '',
      side: pick([1, 2]),
      shadow: nonce,
      fleck: draw(),
    });
    add(
      'record/' + index,
      schema,
      { switcher: mode, box: pick([null, value()]) },
      merge({ switcher: 1 - mode, box: value() }),
      set('switcher', mode),
      merge({ box: { side: 1 } }),
      set('switcher', 1 - mode),
    );
  }
  for (let index = 0; index < 224; index++) {
    const leaf = () =>
      object(
        {
          turn: number,
          amount: { ...number, default: draw() },
          subtotal: derive('../amount + 1'),
        },
        fragment(
          pick([
            './turn === 1',
            './extra !== undefined',
            './amount === undefined',
            '/switcher === 1',
          ]),
          { mark: number },
        ),
      );
    const schema = object({
      switcher: number,
      lanes: list(list(leaf(), leaf())),
    });
    const item = () => ({
      turn: pick([0, 1]),
      amount: pick([null, draw(), '4']),
      extra: pick([null, 2]),
      mark: draw(),
    });
    const row = () => pick([[item()], [item(), item()]]);
    const before = row();
    add(
      'tuple/' + index,
      schema,
      { switcher: 0, lanes: [before] },
      { insert: [['lanes', 0], 0, item()] },
      { remove: [['lanes', 0], 1] },
      set('switcher', 1),
      set('lanes', [row()]),
    );
  }
  for (let index = 0; index < 224; index++) {
    const raw = () => ({
      pin: pick([1, 2]),
      tail: draw(),
      side: draw(),
      inside: pick([null, { n: draw() }]),
    });
    const item = {
      ...object(
        {
          pin: number,
          inside: { ...object({ n: number }), type: ['object', 'null'] },
        },
        fragment(
          pick([
            './pin === 1',
            './inside/n !== undefined',
            './side === undefined',
          ]),
          { tail: { ...number, default: draw() } },
        ),
      ),
      type: ['object', 'null'],
    };
    const schema = object(
      { lanes: list(item), switcher: number },
      fragment(enabled, {
        lanes: list(object({ pin: number, added: gate('../pin === 1') })),
      }),
    );
    const mine = raw();
    add(
      'layout/' + index,
      schema,
      {
        switcher: 0,
        lanes: pick([
          [null, mine],
          [mine, null],
          [mine, raw()],
        ]),
      },
      { insert: ['lanes', 0, raw()] },
      { remove: ['lanes', 1] },
      set('switcher', 1),
      merge({ switcher: 0, lanes: [raw(), mine] }),
    );
  }
  for (let index = 0; index < 224; index++) {
    const bonus = draw();
    const first = object(
      { source: number },
      fragment('./source === 1', { shadow: number }),
    );
    const other = pick([
      number,
      {
        ...object({ source: number, calculated: derive('../source + 3') }),
        type: ['object', 'null'],
      },
      string,
    ]);
    const record = () => ({
      source: pick([null, 1, 2]),
      shadow: draw(),
      untaken: draw(),
    });
    const schema = object(
      {
        switcher: number,
        trigger: derive('../switcher + 1'),
        delay: derive('../trigger + 1'),
        box: list(null),
        tag: gate('/delay === 3', bonus),
      },
      fragment('/switcher === 0', { box: list(first) }),
      fragment('/switcher === 1', { box: list(other) }),
    );
    add(
      'template/' + index,
      schema,
      { switcher: 0, box: [record()] },
      merge({ switcher: 1, box: [pick([null, record(), bonus])] }),
      set('switcher', 0),
      merge({ box: [record(), record()] }),
      set('switcher', 1),
    );
  }
  for (let index = 0; index < 48; index++) {
    const ref = { $ref: '#/$defs/part' };
    const part = object({
      cursor: { ...number, default: draw() },
      amount: derive('../cursor + 1'),
      trail: list(ref),
    });
    const row = () => ({
      cursor: draw(),
      trail: [{ cursor: draw(), marker: null }],
    });
    add(
      'recursive/' + index,
      { ...object({ roster: list(ref) }), $defs: { part } },
      { roster: [row()] },
      { push: [['roster', 0, 'trail'], row()] },
      set(['roster', 0, 'cursor'], draw()),
      { remove: ['roster', 0] },
    );
  }
  for (let index = 0; index < 24; index++) {
    const row = object(
      { code: number, echo: derive('../code + 1') },
      fragment('./code === 2', { extra: number }),
    );
    add(
      'failure/' + index,
      object({
        switcher: number,
        spin: gate('/switcher === 1 && /spin === undefined', draw()),
        ring: list(row),
      }),
      { switcher: 0, ring: [{ code: draw() }] },
      merge({ switcher: 1, ring: [{ code: 2, extra: draw() }] }),
      { push: ['ring', { code: draw() }] },
      set('switcher', 2),
    );
  }
  const printed = new Set();
  for (const form of cases) {
    const { name, ...rest } = form;
    const signature = JSON.stringify(rest);
    if (printed.has(signature)) throw Error(name);
    printed.add(signature);
    console.log(JSON.stringify(form));
  }
}
{
  const n = { type: 'number' },
    s = { type: 'string' };
  const obj = (properties, ...allOf) => ({
    type: 'object',
    properties,
    ...(allOf.length && { allOf }),
  });
  const frag = (active, properties) => ({ controls: { active }, properties });
  const list = (items) => ({ type: 'array', items });
  const opt = (target) => ({ ...target, type: ['object', 'null'] });
  let seed = 5739391;
  const next = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0);
  const pick = (values) =>
    values[Math.floor((next() / 4294967296) * values.length)];
  function one(index) {
    const inner = pick([
      './side === undefined',
      '/master === 1',
      './key === undefined',
    ]);
    const test = pick([
      '/master === 1',
      './box/port === undefined',
      "./box/port === '6'",
      "typeof ./box/port === 'number'",
      "./box/port === ''",
    ]);
    const value = pick(['6', '', 6, null]);
    const field = pick([n, s, { ...s, options: { omitEmpty: true } }]);
    const box = opt(obj({ key: n }, frag(inner, { port: field })));
    const row = opt(
      obj({ box }, frag(test, { receipt: { ...n, default: 7 } })),
    );
    const item = {
      box: { key: 8, side: 8, port: value },
      receipt: (next() % 5555) + 1,
    };
    const first = pick([
      null,
      null,
      { box: null },
      { box: { side: 5, key: 1 } },
    ]);
    const schema = obj({ master: n, lanes: list(row) });
    const initial = { master: 1, lanes: [first] };
    const steps = [
      { insert: ['lanes', 0, item] },
      { merge: { master: 0 } },
      { set: ['master', 1] },
    ];
    return { name: 'deep/' + index, schema, initial, steps };
  }
  for (let index = 0; index < 224; index++)
    console.log(JSON.stringify(one(index)));
  for (const [suffix, prior, inner] of [
    ['dormant', null, './side === undefined'],
    ['existing', { box: null }, './side === undefined'],
    ['fixed', null, '/master === 1'],
  ]) {
    const box = opt(obj({ key: n }, frag(inner, { port: n })));
    const row = opt(obj({ box }, frag("./box/port === '6'", { receipt: n })));
    const schema = obj({ master: n, lanes: list(row) });
    const initial = { master: 1, lanes: [prior] };
    const steps = [
      {
        insert: [
          'lanes',
          0,
          { box: { key: 1, port: '6', side: 5 }, receipt: 9 },
        ],
      },
    ];
    console.log(
      JSON.stringify({ name: 'probe/' + suffix, schema, initial, steps }),
    );
  }
}
{
  const number = { type: 'number' },
    text = { type: 'string' };
  const choice = (active, properties) => ({ controls: { active }, properties });
  function compact(
    name,
    {
      side,
      old = null,
      receipt,
      port = '6',
      test = "./b/p === '6'",
      field = number,
      nullable = false,
      root = true,
      guard = './s === undefined',
      mode = 'insert',
    } = {},
  ) {
    const b = {
      type: nullable ? ['object', 'null'] : 'object',
      properties: {},
      allOf: [choice(guard, { p: field })],
    };
    const item = {
      type: ['object', 'null'],
      properties: { b },
      allOf: [
        choice(test, {
          r: receipt === undefined ? number : { ...number, default: receipt },
        }),
      ],
    };
    const value = { b: { p: port, ...(side && { s: 1 }) }, r: 9 };
    const lines = { type: 'array', items: item };
    const schema = root
      ? lines
      : { type: 'object', properties: { rows: lines } };
    const first = mode === 'remove' ? [old, value] : [old];
    const initial = root ? first : { rows: first };
    const target = root ? [] : 'rows';
    const step =
      mode === 'remove'
        ? { remove: [target, 0] }
        : mode === 'write'
          ? { set: [target, [value]] }
          : { insert: [target, 0, value] };
    console.log(JSON.stringify({ name, schema, initial, steps: [step] }));
  }
  compact('small/persist');
  compact('small/late', { side: true });
  compact('small/default', { side: true, receipt: 7 });
  compact('small/empty', {
    side: true,
    port: '',
    field: text,
    test: "./b/p === ''",
  });
  compact('small/null', {
    side: true,
    port: null,
    test: './b/p === undefined',
  });
  compact('small/number', {
    port: '6',
    test: "typeof ./b/p === 'number'",
    receipt: 7,
  });
  compact('small/remove', { mode: 'remove', side: true });
  compact('small/restart', { mode: 'write', side: true });
  compact('small/object', { root: false, side: true });
  compact('control/existing', { old: { b: null }, nullable: true, side: true });
  compact('control/existing-object', { old: { b: { s: 1 } }, side: true });
  const n = { type: 'number' },
    o = (properties, ...allOf) => ({
      type: 'object',
      properties,
      ...(allOf.length && { allOf }),
    }),
    l = (items) => ({ type: 'array', items });
  const add = (name, schema, initial, steps) =>
    console.log(JSON.stringify({ name, schema, initial, steps }));
  add(
    'mark/own-row',
    o(
      { switcher: n, rows: l(undefined) },
      choice('/switcher === 1', { rows: l(o({ k: n })) }),
    ),
    { switcher: 0, rows: [{ k: 6 }] },
    [{ set: ['switcher', 1] }, { set: ['switcher', 0] }],
  );
  add(
    'mark/hidden',
    o({
      switcher: n,
      rows: l({ ...n, controls: { active: '/switcher === 1' } }),
    }),
    { switcher: 0, rows: [6] },
    [{ set: ['switcher', 1] }, { set: ['switcher', 0] }],
  );
  add('mark/undeclared', o({ rows: { type: 'array' } }), { rows: [6] }, [
    { push: ['rows', 3] },
  ]);
  add(
    'mark/uncover',
    o({
      rows: l(
        o(
          { mode: n },
          choice('./mode === 1', { a: n }),
          choice("./a === '7'", { flag: { ...n, default: 5 } }),
        ),
      ),
    }),
    {
      rows: [
        { mode: 1, a: '7' },
        { mode: 2, a: '7' },
      ],
    },
    [{ insert: ['rows', 0, { mode: 1, a: '7' }] }, { remove: ['rows', 0] }],
  );
  add(
    'mark/discard-reset',
    o({
      counter: n,
      lines: l(o({ pin: n })),
      spin: {
        ...n,
        default: 5,
        controls: { active: '/counter === 1 && /spin === undefined' },
      },
    }),
    { counter: 0, lines: [{ pin: 0 }] },
    [
      { merge: { counter: 1, lines: [{ pin: 1 }, { pin: 2 }] } },
      { set: ['counter', 2] },
    ],
  );
}
{
  const n = { type: 'number' };
  for (const signal of ['own', 'parent']) {
    for (const type of ['empty', 'null', 'array']) {
      for (const test of ['undefined', 'null']) {
        for (const omitEmpty of [true, false]) {
          const active = './s === undefined';
          const extra =
            type === 'null'
              ? { type: 'object' }
              : { options: { omitEmpty }, properties: { u: n } };
          const field = {
            type: type === 'null' ? ['object', 'null'] : 'object',
            properties: {},
            options: { omitEmpty: !omitEmpty },
            allOf: [{ controls: { active }, ...extra }],
          };
          const child =
            type === 'array'
              ? {
                  type: 'array',
                  items: n,
                  options: { omitEmpty: !omitEmpty },
                  allOf: [
                    {
                      controls: { active: '/flag === 1' },
                      options: { omitEmpty },
                    },
                  ],
                }
              : field;
          const row = {
            type: ['object', 'null'],
            properties: { b: child },
            allOf: [
              {
                controls: { active: './b === ' + test },
                properties: { r: { ...n, default: 7 } },
              },
            ],
          };
          const schema = {
            type: 'object',
            properties: { flag: n, rows: { type: 'array', items: row } },
          };
          const initial = {
            flag: 1,
            rows: [signal === 'own' ? null : { b: type === 'array' ? [] : {} }],
          };
          const steps = [
            {
              insert: [
                'rows',
                0,
                {
                  b: type === 'empty' ? {} : type === 'null' ? null : [],
                  r: 9,
                },
              ],
            },
          ];
          console.log(
            JSON.stringify({
              name: ['facet', signal, type, test, omitEmpty].join('/'),
              schema,
              initial,
              steps,
            }),
          );
        }
      }
    }
  }
}
{
  const n = { type: 'number' };
  for (const [kind, field, value] of [
    [
      'omit',
      {
        type: 'object',
        properties: {},
        options: { omitEmpty: false },
        allOf: [
          {
            controls: { active: './s === undefined' },
            options: { omitEmpty: true },
          },
        ],
      },
      {},
    ],
    [
      'nullable',
      {
        type: ['object', 'null'],
        properties: {},
        allOf: [{ controls: { active: './s === undefined' }, type: 'object' }],
      },
      null,
    ],
  ]) {
    const row = {
      type: ['object', 'null'],
      properties: { b: field },
      allOf: [
        {
          controls: { active: './b === undefined' },
          properties: { r: { ...n, default: 7 } },
        },
      ],
    };
    const list = { type: 'array', items: row };
    const schema = list;
    const initial = [null];
    const steps = [{ insert: [[], 0, { b: value, r: 9 }] }];
    console.log(
      JSON.stringify({ name: 'reduced/' + kind, schema, initial, steps }),
    );
  }
}
