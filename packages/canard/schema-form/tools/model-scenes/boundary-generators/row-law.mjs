/**
 * Print the forms drawn for the origin `row-law`, one JSON form per line, without the model's answers:
 * `node tools/model-scenes/boundary-generators/row-law.mjs`. `boundary-answers.jsonl` holds a part of them.
 * `smoke` as an argument draws a few of each kind.
 */
{
  const N = { type: 'number' };
  const object = (properties, more = {}) => ({
    type: 'object',
    properties,
    ...more,
  });
  const nullable = (properties, more = {}) =>
    object(properties, { type: ['object', 'null'], ...more });
  const list = (items, more = {}) => ({ type: 'array', items, ...more });
  const branch = (active, properties) => ({ controls: { active }, properties });
  const gates = {
    converted: './p === 6',
    raw: "./p === '6'",
    missing: './p === undefined',
    key: './spare === 1',
    outside: '/k === 1',
  };
  const results = [],
    seen = new Set();
  function put(name, prop, initial, steps = [], allOf = [], other = {}) {
    const schema = object(
      { on: N, k: N, ...prop },
      allOf.length ? { allOf } : {},
    );
    const form = { schema, initial: { k: 1, ...initial }, steps, ...other };
    const code = JSON.stringify(form);
    if (seen.has(code)) throw Error(name);
    seen.add(code);
    results.push({ name: 'row-law/' + name, ...form });
  }
  const set = (p, v) => ({ set: [p, v] }),
    merge = (v) => ({ merge: v }),
    overwrite = (v) => ({ overwrite: v });
  const on = set('on', 1),
    off = set('on', 0);
  const when = '/on === 1',
    unless = '/on !== 1';
  function sample(key, i) {
    const p = ['6', '6', undefined, null, '6', 6][i % 6];
    const v = {
      ...(p !== undefined && { p }),
      r: 9 + i,
      spare: 1,
      ...(i % 2 && { u: 33 + i }),
    };
    const w = { p: '4', spare: 2, r: 18, u: 3 };
    const row = nullable(
      {
        p: N,
        b: { ...N, default: 2 + i },
        u: { ...N, controls: { derived: i % 2 ? '/k + 1' : '../b + 1' } },
      },
      { allOf: [branch(gates[key], { r: { ...N, default: 7 } })] },
    );
    const tuple = list(row, {
      prefixItems: [object({ p: { type: 'string' }, u: N, r: N })],
    });
    const rows = i % 2 ? [v, w] : [v];
    const l = list(row);
    return { v, w, row, tuple, rows, l };
  }
  for (const key of Object.keys(gates))
    for (let i = 0; i < (process.argv[2] === 'smoke' ? 1 : 6); i++) {
      const { v, w, row, tuple, rows, l } = sample(key, i);
      const box = nullable({ l }),
        b = { l: rows },
        m = { b },
        prop = { l },
        val = { l: rows };
      const test = (way, ...args) => put([way, key, i].join('/'), ...args);
      const active = { controls: { active: when } },
        conditional = [branch(when, prop)];
      const fire = (target, value) => ({
        inject: {
          '#/properties/on': [
            { when: 1, write: { [target]: { give: value } } },
          ],
        },
      });
      test('load', prop, val);
      test('set-absent', prop, {}, [set('l', rows)]);
      test('set-null', { l: { ...l, type: ['array', 'null'] } }, { l: null }, [
        set('l', rows),
      ]);
      test('replace', prop, { l: [w] }, [set('l', rows)]);
      test('clear-push', prop, { l: [w] }, [
        { clear: ['l'] },
        { push: ['l', v] },
      ]);
      test('insert', prop, { l: [w] }, [{ insert: ['l', 0, v] }]);
      test('remove-prefix', { l: tuple }, { l: [w, v, w] }, [
        { remove: ['l', 0] },
      ]);
      test('insert-prefix', { l: tuple }, { l: [v] }, [
        { insert: ['l', 0, w] },
      ]);
      test(
        'no-items',
        { l: { type: 'array', prefixItems: [row] } },
        { l: [w, v] },
        [{ remove: ['l', 0] }],
      );
      test('merge', prop, {}, [merge(val)]);
      test('overwrite', prop, { l: [w] }, [overwrite({ k: 1, ...val })]);
      test('object-null', { b: box }, { b: null }, [merge(m)]);
      test('object-null-overwrite', { b: box }, { b: null }, [
        overwrite({ k: 1, ...m }),
      ]);
      test('object-absent', { b: box }, {}, [merge(m)]);
      test('object-deep', { a: nullable({ b: box }) }, { a: null }, [
        merge({ a: m }),
      ]);
      test('row-new', { a: list(box) }, { a: [] }, [{ push: ['a', b] }]);
      test('row-null', { a: list(box) }, { a: [null] }, [set('a', [b])]);
      test('row-shift', { a: list(box) }, { a: [null, b] }, [
        { remove: ['a', 0] },
      ]);
      test('row-list', { a: list(l) }, { a: [] }, [{ push: ['a', rows] }]);
      test('row-restart', { a: list(box) }, { a: [{ l: [w] }] }, [
        set(['a', 0, 'l'], rows),
      ]);
      test(
        'row-template',
        { a: list(box, { prefixItems: [object({})] }) },
        { a: [b] },
        [{ insert: ['a', 0, {}] }],
      );
      test('activate-value', { l: { ...l, ...active } }, { on: 0 }, [
        merge({ on: 1, ...val }),
      ]);
      test('activate-held', { l: { ...l, ...active } }, { on: 0, ...val }, [
        on,
      ]);
      test('reactivate', { l: { ...l, ...active } }, { on: 1, ...val }, [
        off,
        on,
      ]);
      test(
        'fragment-input',
        {},
        { on: 0 },
        [merge({ on: 1, ...val })],
        conditional,
      );
      test('fragment-extra', {}, { on: 0, ...val }, [on], conditional);
      test('fragment-load', {}, { on: 1, ...val }, [], conditional);
      test(
        'fragment-box',
        {},
        { on: 0 },
        [merge({ on: 1, ...m })],
        [branch(when, { b: box })],
      );
      test(
        'fragment-below-null',
        { b: nullable({}, { allOf: conditional }) },
        { on: 0, b: null },
        [merge({ on: 1, ...m })],
      );
      test(
        'retype',
        {},
        { on: 0, l: 2 },
        [merge({ on: 1, ...val })],
        [branch(unless, { l: N }), ...conditional],
      );
      test('default-load', { l: { ...l, default: [] } }, {}, [
        { push: ['l', v] },
      ]);
      test(
        'default-enter',
        {},
        { on: 0 },
        [on, { push: ['l', v] }],
        [branch(when, { l: { ...l, default: [] } })],
      );
      test(
        'default-box',
        {},
        { on: 0 },
        [on, merge(m)],
        [branch(when, { b: { ...box, default: {} } })],
      );
      test(
        'default-signal',
        {},
        { on: 0, ...val },
        [on],
        [
          branch(when, { flag: { ...N, default: 1 } }),
          branch('/flag === 1', prop),
        ],
      );
      test(
        'formula-signal',
        { flag: { ...N, controls: { derived: '/on + 1' } } },
        { on: 0, ...val },
        [on],
        [branch('/flag === 2', prop)],
      );
      test('handler-list', prop, { on: 0 }, [on], [], fire('/l', rows));
      test(
        'handler-box',
        { b: box },
        { on: 0, b: null },
        [on],
        [],
        fire('/b', b),
      );
      test(
        'handler-signal',
        { flag: N },
        { on: 0, ...val },
        [on],
        [branch('/flag === 1', prop)],
        fire('/flag', 1),
      );
      test('hidden-write', { l: { ...l, ...active } }, { on: 1, l: [w] }, [
        merge({ on: 0, ...val }),
        on,
      ]);
      test(
        'depart-rewrite',
        {},
        { on: 1, l: [w] },
        [merge({ on: 0, ...val }), on],
        conditional,
      );
      test('depart-unchanged', {}, { on: 1, ...val }, [off, on], conditional);
      test(
        'depart-erased',
        {},
        { on: 1, ...val },
        [overwrite({ k: 1, on: 0 }), on],
        conditional,
      );
      test(
        'trim',
        { l: { ...l, options: { omitTrailingEmpty: true } } },
        { l: [v, {}] },
        [{ pop: ['l'] }],
      );
      test(
        'context',
        {},
        { ...val },
        [{ context: { show: 1 } }],
        [branch('@.show === 1', prop)],
        { context: { show: 0 } },
      );
    }
  let seed = 3423361;
  const rand = (n) => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return Math.floor((n * seed) / 4294967296);
  };
  for (let j = 0; j < (process.argv[2] === 'smoke' ? 12 : 300); j++) {
    const key = Object.keys(gates)[rand(5)],
      i = rand(6);
    const { v, w, row, rows } = sample(key, i);
    const prefix = !!rand(2),
      mode = rand(4),
      root = rand(4);
    const l = list(row, {
      ...(prefix && { prefixItems: [object({ p: { type: 'string' }, r: N })] }),
      ...(rand(2) && { options: { omitTrailingEmpty: true } }),
    });
    const r = { ...v, tag: j + 1 },
      data = { l: prefix ? [w, r] : [r] };
    const base = { on: 0, b: rand(2) ? null : undefined },
      props = {};
    const changes = [],
      branches = [];
    let extra = {};
    const nested = !prefix && root !== 2 && mode !== 3 && rand(2);
    const payload = nested ? { a: [data] } : data;
    const box = nullable(nested ? { a: list(nullable({ l })) } : { l });
    if (root === 0) props.b = box;
    if (root === 1) branches.push(branch(when, { b: box }));
    if (root === 2) {
      props.flag = { ...N, controls: { derived: '/on + 1' } };
      branches.push(branch('/flag === 2', { b: box }));
    }
    if (root === 3) props.b = { ...box, controls: { active: when } };
    if (mode === 0) changes.push(merge({ on: 1, b: payload }));
    if (mode === 1) changes.push(overwrite({ on: 1, k: 1, b: payload }));
    if (mode === 2) {
      base.b = payload;
      changes.push(on);
    }
    if (mode === 3) {
      extra = {
        inject: {
          '#/properties/on': [{ when: 1, write: { '/b': { give: payload } } }],
        },
      };
      changes.push(on);
    }
    if (!nested && !prefix && root === 0 && mode !== 3 && rand(2))
      changes.push(set('k', 2));
    put('random/' + key + '/' + j, props, base, changes, branches, extra);
  }
  for (const result of results) console.log(JSON.stringify(result));
}
{
  const N = { type: 'number' },
    list = (items, more = {}) => ({ type: 'array', items, ...more });
  const obj = (properties, rest = {}) => ({
    type: 'object',
    properties,
    ...rest,
  });
  const cond = (active, properties) => ({ controls: { active }, properties });
  const on = { set: ['on', 1] },
    off = { set: ['on', 0] };
  const out = (name, schema, initial, steps, extra = {}) =>
    console.log(
      JSON.stringify({
        name: 'row-law/' + name,
        schema,
        initial,
        steps,
        ...extra,
      }),
    );
  const D = { ...N, controls: { derived: '/k + 1' } },
    gate = '/on === 1';
  for (const [kind, F] of Object.entries({
    call: D,
    none: N,
    empty: { ...N, controls: { derived: '/z + 1' } },
    local: { ...N, controls: { derived: '../x + 1' } },
    fallback: { ...D, default: 5 },
  })) {
    for (const n of [1, 2]) {
      const l = n === 1 ? list(obj({ u: F })) : list(list(obj({ u: F })));
      const schema = obj({ on: N, k: N }, { allOf: [cond(gate, { l })] });
      const v = n === 1 ? [{}] : [[{}]];
      out('minimal/' + kind + '/' + n, schema, { l: v, k: 1 }, [on]);
    }
  }
  for (const [i, key] of ['p', 'raw', 'missing', 'spare', 'outside'].entries())
    for (let j = 0; j < 6; j++) {
      const g = [
        './p === 6',
        "./p === '6'",
        './p === undefined',
        './spare === 1',
        '/k === 1',
      ][i];
      const v = { p: '6', r: 9 + j, spare: 1 };
      const props = { p: N, b: { ...N, default: 2 + j }, u: D },
        options = { allOf: [cond(g, { r: { ...N, default: 7 } })] };
      const row = obj(props, options),
        l = list(row),
        branch = [cond(gate, { l })];
      const data = [v],
        b = { l: data };
      const emit = (way, ...args) => out(way + '/' + key + '/' + j, ...args);
      const raw = list(obj({ ...props, r: N }));
      const replacement = (target) => ({
        inject: {
          '#/properties/on': [
            {
              when: 1,
              write: {
                [target]: { give: target === '/l' ? data : { l: data } },
              },
            },
          ],
        },
      });
      if (i === 0)
        emit(
          'plain-inject',
          obj({ on: N, k: N, l: raw }),
          { on: 0, k: 1 },
          [on],
          replacement('/l'),
        );
      if (i === 0)
        emit(
          'plain-inject-box',
          obj({
            on: N,
            k: N,
            b: { type: ['object', 'null'], properties: { l: raw } },
          }),
          { on: 0, k: 1, b: null },
          [on],
          replacement('/b'),
        );
      const schema = obj({ on: N, k: N }, { allOf: branch });
      emit('empty-before', schema, { k: 1, l: [v] }, [on, { push: ['l', v] }]);
      emit('give-again', schema, { k: 1, l: [v] }, [
        { merge: { on: 1, l: [v] } },
      ]);
      const visible = { on: 1, k: 1, l: data };
      emit(
        'switch-default',
        obj(
          { on: N, k: N },
          {
            allOf: [
              cond('/on === 1', { flag: { ...N, default: 1 } }),
              cond('/flag === 1', {
                l: { ...l, controls: { active: '/k === 1' } },
              }),
            ],
          },
        ),
        { ...visible },
        [off, on],
      );
      emit(
        'switch-formula',
        obj({
          on: N,
          k: N,
          l: { ...l, controls: { active: '/flag === 2' } },
          flag: { ...N, controls: { derived: '/on + 1' } },
        }),
        { ...visible },
        [off, on],
      );
      emit(
        'switch-context',
        obj({ k: N, l: { ...l, controls: { active: '@.show === 1' } } }),
        { k: 1, l: data },
        [{ context: { show: 0 } }, { context: { show: 1 } }],
        { context: { show: 1 } },
      );
      emit(
        'null-list-clear',
        obj({ on: N, k: N, l: { ...l, type: ['array', 'null'] } }),
        visible,
        [{ set: ['l', null] }, { set: ['l', data] }],
      );
      emit('delete-set', obj({ on: N, k: N, l }), visible, [
        { delete: ['l'] },
        { set: ['l', data] },
      ]);
      emit(
        'trim-vacant',
        obj({ on: N, k: N, l: { ...l, options: { omitTrailingEmpty: true } } }),
        { k: 1, l: [v, {}] },
        [{ delete: [['l', 1]] }],
      );
      emit(
        'toggle-type',
        obj(
          { on: N, k: N },
          { allOf: [cond('/on !== 1', { l: N }), ...branch] },
        ),
        visible,
        [off, on],
      );
      emit(
        'default-kept',
        obj({
          on: N,
          k: N,
          l: { ...l, controls: { active: gate }, default: [] },
        }),
        { on: 0, k: 1, l: data },
        [on, off, on],
      );
      emit(
        'take-key',
        obj({ on: N, k: N, l: { type: 'array' } }, { allOf: branch }),
        { on: 0, k: 1, l: data },
        [on, off, on],
      );
      emit('pop-last', obj({ on: N, k: N, l }), visible, [
        { pop: ['l'] },
        { push: ['l', v] },
      ]);
    }
  out(
    'trim-proof',
    obj({
      l: list(
        { type: 'string', options: { omitEmpty: true } },
        { options: { omitTrailingEmpty: true } },
      ),
      x: { ...N, default: 8, controls: { active: '(/l).length === 0' } },
    }),
    { l: [''] },
    [],
  );
  out(
    'parked-proof',
    obj({
      b: {
        type: ['object', 'null'],
        properties: {
          l: list(obj({ p: N }, { allOf: [cond('./p === 6', { r: N })] })),
        },
      },
    }),
    { b: null },
    [{ merge: { b: { l: [{ p: '6', r: 9 }] } } }],
  );
}
{
  const N = { type: 'number' },
    list = (items) => ({ type: 'array', items }),
    obj = (properties) => ({ type: 'object', properties });
  const branch = (active, properties) => ({ controls: { active }, properties });
  for (const type of ['string', 'object'])
    for (const f of ['none', 'formula', 'default', 'both'])
      for (const depth of [1, 2, 3]) {
        let d = obj({
            u: {
              ...N,
              ...(['both', 'formula'].includes(f) && {
                controls: { derived: '/k + 1' },
              }),
              ...(['both', 'default'].includes(f) && { default: 5 }),
            },
          }),
          v = {};
        for (let i = 0; i < depth; i++) {
          d = list(d);
          v = [v];
        }
        const schema = {
          ...obj({ on: N, k: N }),
          allOf: [
            branch('/on === 1', { d }),
            branch('/on === 2', {
              d: type === 'string' ? { type } : obj({ x: N }),
            }),
          ],
        };
        const doc = {
          name: 'row-law/old-type/' + type + '/' + f + '/' + depth,
          schema,
          initial: { on: 2, d: v, k: 1 },
          steps: [{ set: ['on', 1] }],
        };
        console.log(JSON.stringify(doc));
      }
}
