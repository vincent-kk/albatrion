/**
 * Print the forms drawn for the origin `lifetime`, one JSON form per line, without the model's answers:
 * `node tools/model-scenes/boundary-generators/lifetime.mjs`. A list keeps rows for a step longer than its value, or a
 * condition shows and hides it while its rows change. `boundary-answers.jsonl` holds a part of them. `smoke` as an argument
 * draws one of each kind.
 */
const number = { type: 'number' };
const object = (properties, rest = {}) => ({
  type: 'object',
  properties,
  ...rest,
});
const list = (items, options = {}) => ({ type: 'array', items, options });
const derived = (source, extra = {}) => ({
  ...number,
  controls: { derived: source },
  ...extra,
});
const on = { set: ['on', 1] };
const seen = new Set();
function emit(name, schema, initial, steps, extra = {}) {
  const form = { schema, initial, steps, ...extra };
  const line = JSON.stringify(form);
  if (seen.has(line)) throw Error(name);
  seen.add(line);
  console.log(JSON.stringify({ name: 'lifetime/' + name, ...form }));
}
for (let index = 0; index < (process.argv[2] === 'smoke' ? 1 : 80); index++) {
  const count = (index % 3) + 1;
  const position = Math.floor(index / 3) % 2;
  const options = {
    omitEmpty: !!(index & 4),
    omitTrailingEmpty: !!(index & 8),
  };
  const initial = { k: 2 + (index % 5), on: 0 };
  const value = Array.from({ length: count }, (_, row) => ({
    p: row + index + 1,
  }));
  const formula = derived(
    ['/k + 1', '/k * 2', '../p + 1', '/rows/0/p + 1'][index % 4],
    index & 16 ? { default: 7 } : {},
  );
  const row = object({ p: number, f: formula });
  const branch = (rows) => ({
    allOf: [{ controls: { active: '/on === 1' }, properties: { rows } }],
  });
  const read = derived('/rows/' + position + '/p + 2');
  const structure = { k: number, on: number };
  const change = { set: ['k', index + 7] };
  const push = { push: ['rows', { p: 20 + index }] };
  emit(
    'position/' + index,
    object({ ...structure, read }, branch(list(row, options))),
    { ...initial, rows: value },
    [on, { merge: { rows: [{ p: 20 + index }] } }, change],
  );
  const inner = list(
    object({
      p: number,
      f: derived(
        index % 3 === 0 ? '/rows/0/0/p + 1' : '/k + 1',
        index & 2 ? { default: 9 } : {},
      ),
    }),
    options,
  );
  const nested = list(inner, { omitEmpty: !!(index & 2) });
  emit(
    'nested/' + index,
    object(
      { ...structure, read: derived('/rows/0/' + position + '/p') },
      branch(nested),
    ),
    { ...initial, rows: index & 1 ? [value, []] : [value] },
    [on, { merge: { rows: [[{ p: 2 + index }]] } }],
  );
  const trimmed = {
    type: 'array',
    prefixItems: [
      object({
        f: derived(
          index & 1 ? '/k + 1' : '/k * 2',
          index & 2 ? { default: 3 } : {},
        ),
        p: number,
      }),
    ],
    items: { type: 'string' },
    options: { omitTrailingEmpty: true, omitEmpty: !!(index & 4) },
  };
  emit(
    'trim/' + index,
    object(
      {
        ...structure,
        read: derived('/rows/0/p + 2'),
        tail: {
          ...number,
          default: 6,
          controls: { active: '/rows/1 === undefined' },
        },
      },
      branch(trimmed),
    ),
    { ...initial, rows: [{ p: index + 1 }, ''] },
    [
      on,
      { merge: { rows: [{ p: index + 2 }, ''] } },
      change,
      { push: ['rows', 'v'] },
    ],
  );
  const rule = index % 2 ? 'f' : 'p';
  const write = { '/log': index + 11 };
  if (index % 3 === 1) write['../s'] = index + 9;
  if (index % 3 === 2) write['/more'] = index + 9;
  const withHandler = object({ p: number, f: derived('/k + 1'), s: number });
  const moved = {
    ...list(object({ l: list(withHandler, options) })),
    prefixItems: [object({})],
  };
  emit(
    'handler/' + index,
    object({ k: number, log: number, more: number, a: moved }),
    { k: initial.k, a: [{ l: value }] },
    [{ insert: ['a', 0, {}] }, change],
    {
      inject: {
        ['#/properties/a/items/properties/l/items/properties/' + rule]: [
          { when: '', write },
        ],
      },
    },
  );
  emit(
    'handler-live/' + index,
    object({
      k: number,
      log: number,
      more: number,
      rows: list(withHandler, options),
    }),
    { k: initial.k, rows: value },
    [change, push, { remove: ['rows', 0] }],
    {
      inject: {
        ['#/properties/rows/items/properties/' + rule]: [
          { write: { '/log': { add: 2 }, '../s': { add: 1 } } },
        ],
      },
    },
  );
  if (index < 8)
    emit(
      'discard/' + index,
      object(
        {
          ...structure,
          read,
          bad: number,
          x: {
            ...number,
            default: 1,
            controls: { active: '/bad === 1 && /x === undefined' },
          },
        },
        branch(list(row, options)),
      ),
      { ...initial, rows: value },
      [
        { merge: { on: 1, bad: 1 } },
        change,
        on,
        { merge: { rows: [{ p: 20 + index }] } },
      ],
    );
}
