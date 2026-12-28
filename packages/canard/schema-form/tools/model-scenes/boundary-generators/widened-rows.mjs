/**
 * Print the forms for the origin `widened-rows`, one JSON form per line, without the model's answers:
 * `node tools/model-scenes/boundary-generators/widened-rows.mjs`. A list only a condition declares is loaded while the condition
 * does not hold. One input makes it hold and gives a list inside another entry, so rows that already hold a value get more
 * of it in the step that divides them. `boundary-answers.jsonl` holds all of them.
 */
const number = { type: 'number' };
const object = (properties) => ({ type: 'object', properties });
const list = (items) => ({ type: 'array', items });
/** An object whose `l` only the condition declares. */
const conditional = (properties, l) => ({
  ...object(properties),
  allOf: [{ controls: { active: '/on === 1' }, properties: { l } }],
});
const entry = object({ a: list(number) });

/** The list under the condition, what it is loaded with and what the input gives, from two numbers. */
const SHAPES = {
  row: [list(entry), (x) => [{ a: [x] }], (x, y) => [{ a: [x, y] }]],
  'second-row': [
    list(entry),
    (x) => [{ a: [x] }],
    (x, y) => [{ a: [x] }, { a: [y] }],
  ],
  'object-in-row': [
    list(object({ b: entry })),
    (x) => [{ b: { a: [x] } }],
    (x, y) => [{ b: { a: [x, y] } }],
  ],
  'list-in-row': [
    list(list(entry)),
    (x) => [[{ a: [x] }]],
    (x, y) => [[{ a: [x, y] }]],
  ],
  'named-list-in-row': [
    list(object({ b: list(entry) })),
    (x) => [{ b: [{ a: [x] }] }],
    (x, y) => [{ b: [{ a: [x, y] }] }],
  ],
  'lists-in-object': [
    object({ a: list(list(number)) }),
    (x) => ({ a: [[x]] }),
    (x, y) => ({ a: [[x, y]] }),
  ],
};
/** Five settings: whether `on` is declared, whether it has a value, and whether the condition ends and returns. */
const SETTINGS = [
  [false, false, false],
  [true, false, false],
  [false, true, false],
  [true, true, false],
  [true, true, true],
];
const print = (name, schema, initial, steps) =>
  console.log(
    JSON.stringify({ name: 'widened-rows/' + name, schema, initial, steps }),
  );
const again = [{ set: ['on', 0] }, { set: ['on', 1] }];

for (const [index, [isDeclared, isOff, returns]] of SETTINGS.entries()) {
  const properties = isDeclared ? { on: number } : {};
  const off = isOff ? { on: 0 } : {};
  const [x, y] = [10 * index + 1, 10 * index + 2];
  const after = returns ? again : [];
  for (const [name, [l, hold, widen]] of Object.entries(SHAPES))
    print(
      name + '/' + index,
      conditional(properties, l),
      { ...off, l: hold(x) },
      [{ merge: { on: 1, l: widen(x, y) } }, ...after],
    );
  print(
    'second-row-again/' + index,
    conditional(properties, list(entry)),
    { ...off, l: [{ a: [x] }] },
    [{ merge: { on: 1, l: [{ a: [x] }, { a: [y] }] } }, ...again],
  );
  print(
    'list-under-a-condition-in-row/' + index,
    object({ on: number, rows: list(conditional({}, list(entry))) }),
    { ...off, rows: [{ ...off, l: [{ a: [x] }] }] },
    [{ merge: { on: 1, rows: [{ l: [{ a: [x, y] }] }] } }, ...after],
  );
}
