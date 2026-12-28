/**
 * Print the forms drawn for the origin `first-layout-audit`, one JSON form per line, without the model's answers:
 * `node tools/model-scenes/boundary-generators/first-layout-audit.mjs`. `boundary-answers.jsonl` holds a part of them, with
 * the origin before each name; its forms under `first-layout-audit/restart/` are written by hand. The first input of a
 * form is the audited one.
 */
const number = { type: 'number' },
  string = { type: 'string' };
const record = (properties, ...allOf) => ({
  type: 'object',
  properties,
  ...(allOf.length && { allOf }),
});
const nullable = (schema) => ({ ...schema, type: ['object', 'null'] });
const list = (items, prefix) => ({
  type: 'array',
  ...(items && { items }),
  ...(prefix && { prefixItems: [prefix] }),
});
const part = (active, properties) => ({ controls: { active }, properties });
const receipt = { ...number, default: 7 };
const root = (rows, ...extra) => record({ mode: number, rows }, ...extra);
const deep = (index, flip = false) => {
  const parent = nullable(
    record(
      { pin: number },
      part(index % 2 ? './off === undefined' : '/mode === 1', {
        key: flip ? string : number,
      }),
    ),
  );
  const condition = [
    "./b/key === '6'",
    './b/key === 6',
    './b/key === undefined',
    './b/key === null',
    './b/pin === 2',
    './loose === 1',
  ][index % 6];
  return nullable(record({ b: parent }, part(condition, { r: receipt })));
};
let seed = 17124;
const pick = (items) => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return items[(seed >>> 8) % items.length];
};
const write = (name, schema, initial, command, more = []) =>
  console.log(
    JSON.stringify({
      name: 'q/' + name,
      schema,
      initial,
      steps: [command, ...more],
    }),
  );
const toggle = [{ set: ['mode', 0] }, { set: ['mode', 1] }];
for (let index = 0; index < 84; index++) {
  const id = 1000 + index;
  const value = (key = '6') => ({
    b: { pin: pick([1, 2]), key, ...(index % 3 === 1 ? {} : { off: 1 }) },
    loose: index % 2,
    r: id,
  });
  const dest = [null, { b: null }, { b: { pin: 2, key: '6', off: 1 } }, {}][
    index % 4
  ];
  const src = value(pick(['6', '6', null, 6]));
  const type = deep(index);
  const schema = root(list(type));
  const init = { mode: 1, rows: [dest] };
  const supplied = [src, ...(index % 3 === 0 ? [null] : [])];
  write(
    'remove/' + index,
    schema,
    { mode: 1, rows: [dest, src] },
    { remove: ['rows', 0] },
    toggle,
  );
  write('set/' + index, schema, init, { set: ['rows', supplied] }, toggle);
  for (const mode of ['merge', 'overwrite']) {
    write(
      mode + '/' + index,
      schema,
      init,
      {
        [mode]: {
          mode: index % 2,
          rows: supplied,
          ...(index % 4 ? {} : { loose: 1 }),
        },
      },
      toggle,
    );
  }
  const row = nullable(
    record({ nest: list(type) }, part('./unused === 1', { note: receipt })),
  );
  const nested = { nest: [src], unused: 1, note: id };
  write(
    'move-nested/' + index,
    root(list(row)),
    { mode: 1, rows: [index % 3 ? { nest: [dest] } : null, nested] },
    { remove: ['rows', 0] },
    toggle,
  );
  write(
    'restart-nested/' + index,
    root(list(row)),
    { mode: 1, rows: [{ nest: [dest] }] },
    { set: [['rows', 0, 'nest'], supplied] },
    toggle,
  );
  const cross = root(list(deep(index, true), type));
  write(
    'tuple/' + index,
    cross,
    { mode: 1, rows: [dest, src] },
    { remove: ['rows', 0] },
    toggle,
  );
  const terminal = { ...deep(index, true), options: { terminal: true } };
  const target = index % 2 === 0 ? list(terminal, type) : list(type, terminal);
  write(
    'terminal/' + index,
    root(target),
    { mode: 1, rows: [dest, src] },
    { remove: ['rows', 0] },
    toggle,
  );
  const bare = record(
    { b: nullable(record({ pin: number })) },
    part("./b/key === '6'", { r: receipt }),
  );
  write(
    'opaque/' + index,
    root(list(undefined, bare)),
    { mode: 1, rows: [index % 2 ? { b: null } : {}, src, { hidden: id }] },
    { remove: ['rows', 0] },
    toggle,
  );
  const inner = nullable(
    record({ n: number }, part('./n === 1', { p: number })),
  );
  const many = nullable(
    record(
      { items: list(inner, deep(index)) },
      part('./extra === 1', { r: receipt }),
    ),
  );
  write(
    'double/' + index,
    root(list(many)),
    {
      mode: 1,
      rows: [
        { items: [dest] },
        { items: [src, { n: 1, p: id }], extra: 1, r: id },
      ],
    },
    { remove: ['rows', 0] },
    toggle,
  );
}

const reduced = (type, cmp, def = 7) =>
  record(
    { b: nullable(record({ p: type })) },
    part('./b/p === ' + cmp, { r: { ...number, default: def } }),
  );
for (const [variant, arg, cmp] of [
  ['number', '6', '6'],
  ['null', null, 'null'],
  ['string', '6', "'6'"],
]) {
  const row = reduced(number, cmp);
  const value = { b: { p: arg }, r: 9 };
  write('small/' + variant, list(row), [{ b: null }], { set: [[], [value]] });
  write(
    'small/nested-' + variant,
    list(record({ s: list(row) })),
    [{ s: [{ b: null }] }],
    { set: [[0, 's'], [value]] },
  );
  for (const kind of ['merge', 'overwrite']) {
    write(
      'small/list-' + kind + '-' + variant,
      record({ s: list(row) }),
      { s: [{ b: null }] },
      { [kind]: { s: [value] } },
    );
    write(
      'small/object-' + kind + '-' + variant,
      row,
      { b: null },
      { [kind]: value },
    );
  }
}
for (let i = 0; i < 224; i++) {
  const index = pick([0, 1, 2, 3]),
    cmp = pick(['6', 'null', "'6'", 'undefined']);
  const p = pick(['6', '6', null, '', '17']);
  const value = { b: { p }, r: i + 2000 };
  const schema = nullable(reduced(number, cmp));
  const initial = pick([
    null,
    { b: null },
    { b: null },
    { b: null },
    { b: { p: 5 } },
  ]);
  const cmd = ['set', 'merge', 'overwrite', 'nested'][index];
  if (cmd === 'nested')
    write('renew/' + i, list(record({ s: list(schema) })), [{ s: [initial] }], {
      set: [[0, 's'], [value]],
    });
  else
    write(
      'renew/' + i,
      record({ s: list(schema) }),
      { s: [initial] },
      cmd === 'set' ? { set: ['s', [value]] } : { [cmd]: { s: [value] } },
    );
}
for (let i = 0; i < 52; i++) {
  const row = reduced(number, pick(['6', 'null', "'6'", 'undefined']));
  const value = { b: { p: pick(['6', null, 6]) }, r: 3000 + i };
  const mode = i % 2 === 0 ? 'merge' : 'overwrite';
  write('plain/' + i, row, { b: null }, { [mode]: value });
  const leaf = i % 2 ? number : string;
  write(
    'scalar/' + i,
    root(list(leaf, deep(i))),
    { mode: 1, rows: [null, i % 2 ? i + 12 : String(i + 12)] },
    { remove: ['rows', 0] },
    toggle,
  );
  const nested = nullable(
    record({
      items: list(nullable(record({ p: number, missing: number }))),
      empty: string,
    }),
  );
  write(
    'carried/' + i,
    root(list(nested)),
    { mode: 1, rows: [null, { items: [{ p: i }], hidden: i + 11 }] },
    { remove: ['rows', 0] },
    toggle,
  );
}

for (const [name, value, cmp] of [
  ['raw', '6', "'6'"],
  ['num', '6', '6'],
  ['nil', null, 'null'],
  ['none', null, 'undefined'],
]) {
  const row = nullable(
    record({ p: number }, part('./p === ' + cmp, { r: receipt })),
  );
  const given = { p: value, r: 9 };
  write('tiny/' + name, list(row), [null], { set: [[], [given]] });
  write(
    'tiny/merge-' + name,
    record({ s: list(row) }),
    { s: [null] },
    { merge: { s: [given] } },
  );
  write(
    'tiny/overwrite-' + name,
    record({ s: list(row) }),
    { s: [null] },
    { overwrite: { s: [given] } },
  );
}
write('tiny/empty-carried', list(nullable(record({ p: number }))), [null, {}], {
  remove: [[], 0],
});

const lateBox = nullable(
  record({}, part('./off === undefined', { p: number })),
);
const lateRow = record({ b: lateBox }, part('./b/p === null', { r: receipt }));
write('tiny/late', list(lateRow), [{ b: null }], {
  set: [[], [{ b: { p: null, off: 1 }, r: 9 }]],
});
