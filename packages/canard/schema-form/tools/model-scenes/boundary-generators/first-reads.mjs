/**
 * Print the forms for the origin `first-reads`, one JSON form per line, without the model's answers:
 * `node tools/model-scenes/boundary-generators/first-reads.mjs`. Rows of a list that a condition shows are the first to read an
 * object, a row or a list outside, which the same input or an earlier step of it has changed. `s` keeps what it computed from
 * `p`, so a row that saw a former value for a single step tells it. `boundary-answers.jsonl` holds all of them.
 */
const number = { type: 'number' };
const object = (properties) => ({ type: 'object', properties });
const list = (items) => ({ type: 'array', items });
const formula = (derived) => ({ ...number, controls: { derived } });
/** The list whose rows read a place while `shows` holds. */
const readers = (place, shows) => ({
  ...list(
    object({
      p: {
        ...number,
        default: 1,
        controls: { active: place + ' === undefined' },
      },
      s: formula('../p + 1'),
    }),
  ),
  controls: { active: shows },
});
const print = (name, properties, initial, steps) =>
  console.log(
    JSON.stringify({
      name: 'first-reads/' + name,
      schema: object(properties),
      initial,
      steps,
    }),
  );
const merge = (value) => ({ merge: value });

/** An object that gets a value of its own once `mode` follows `on`. */
const filling = object({
  c: { ...number, default: 3, controls: { active: '/mode === 1' } },
});
const FOLLOWING = {
  object: ['/box', { box: filling }, { box: {} }],
  'object-in-row': [
    '/outer/0/box',
    { outer: list(object({ box: filling })) },
    { outer: [{ box: {} }] },
  ],
  row: ['/outer/0', { outer: list(filling) }, { outer: [{}] }],
};
const on = { on: 1, mode: 1, late: 1 };
const off = { on: 0, mode: 0, late: 0 };
for (const [kind, [place, around, empty]] of Object.entries(FOLLOWING))
  for (const source of ['late', 'mode', 'on']) {
    const properties = {
      on: number,
      mode: formula('/on'),
      late: formula('/mode'),
      ...around,
      rd: readers(place, `/${source} === 1`),
    };
    const name = `${kind}/${source}`;
    print(name + '/merge', properties, { ...off, ...empty }, [
      merge({ on: 1, rd: [{}] }),
      merge({ on: 0 }),
      merge({ on: 1 }),
    ]);
    print(name + '/hidden-write', properties, { ...off, ...empty }, [
      merge({ rd: [{}, {}] }),
      merge({ on: 1 }),
      merge({ on: 0, rd: [{}] }),
      merge({ on: 1 }),
    ]);
    print(name + '/flip', properties, { ...on, ...empty }, [
      merge({ on: 0, rd: [{}] }),
      merge({ on: 1, rd: [{}, {}] }),
      merge({ on: 0 }),
      merge({ on: 1 }),
    ]);
  }

/** What the input that shows the rows writes itself. */
const box = object({ a: number });
const WRITTEN = {
  object: ['/box', { box }, { box: {} }, { box: { a: 5 } }],
  'object-in-row': [
    '/outer/0/box',
    { outer: list(object({ box })) },
    { outer: [{ box: {} }] },
    { outer: [{ box: { a: 5 } }] },
  ],
  list: ['/l', { l: list(number) }, { l: [] }, { l: [4] }],
  'object-in-object': [
    '/box',
    { box: object({ in: box }) },
    { box: { in: {} } },
    { box: { in: { a: 5 } } },
  ],
};
for (const [kind, [place, around, empty, value]] of Object.entries(WRITTEN)) {
  const properties = {
    on: number,
    ...around,
    rd: readers(place, '/on === 1'),
  };
  const initial = { on: 0, ...empty };
  const write = merge({ on: 1, ...value, rd: [{}] });
  print('written/' + kind, properties, initial, [write]);
  print(`written/${kind}/again`, properties, initial, [
    write,
    merge({ ...initial, rd: [{}, {}] }),
    merge({ on: 1, rd: [{}] }),
  ]);
}
