/**
 * Print the forms for the origin `leaving`, one JSON form per line, without the model's answers:
 * `node tools/model-scenes/boundary-generators/leaving.mjs`. They are every small container read as a whole by a
 * condition that comes, goes or moves in the very input that writes the container. What the container holds passes through
 * another value first: a default for an empty place, or a formula. Nothing is drawn and `boundary-answers.jsonl` holds all
 * of them.
 */
const number = { type: 'number' };
const four = { type: 'number', default: 4 };
const list = (items) => ({ type: 'array', items });
const object = (properties) => ({ type: 'object', properties });
const when = (path, value) => ({
  controls: { active: path + ' === ' + value },
});
/** Each container: its declaration, a value that takes a default, one that does not, and a longer one. */
const containers = {
  list: [list(four), [null], [8], [null, 9]],
  tuple: [
    { type: 'array', prefixItems: [four], items: number },
    [null],
    [8],
    [null, 9],
  ],
  rows: [list(object({ v: four })), [{}], [{ v: 8 }], [{}, { v: 9 }]],
  object: [object({ v: four }), {}, { v: 8 }, { v: null }],
  nested: [
    object({ l: list(four) }),
    { l: [null] },
    { l: [8] },
    { l: [null, 9] },
  ],
  formula: [
    object({ v: { type: 'number', controls: { derived: '/k' } } }),
    { v: 1 },
    { v: 8 },
    { v: 9 },
  ],
  trimmed: [
    { ...list(four), options: { omitTrailingEmpty: true } },
    [null],
    [8],
    [8, null],
  ],
};
const readers = { gone: '/c === undefined', there: '/c !== undefined' };
const print = (name, properties, initial, steps, rest = {}) => {
  console.log(
    JSON.stringify({
      name: 'leaving/' + name,
      schema: {
        type: 'object',
        properties: { on: number, k: number, ...properties },
        ...rest,
      },
      initial: { k: 1, ...initial },
      steps,
    }),
  );
};
for (const [shape, [c, empty, full, long]] of Object.entries(containers))
  for (const [asks, condition] of Object.entries(readers)) {
    const p = { type: 'number', default: 1, controls: { active: condition } };
    const row = { q: number, p };
    const rows = list(object(row));
    const inner = { q: number, l: list(object({ p })) };
    for (const [fill, from, to] of [
      ['same', empty, empty],
      ['full', empty, full],
      ['back', full, empty],
      ['long', empty, long],
      ['short', long, empty],
    ]) {
      const name = [shape, asks, fill].join('/');
      const course = (some, none) => [
        { merge: { c: to, ...none } },
        { merge: { c: from, ...some } },
        { merge: { c: to } },
        { merge: { c: from, ...none } },
        { merge: { ...some } },
      ];
      // The reader stands in a row that ends, in a row of a row that ends, and in a field a condition hides.
      print(
        name + '/row',
        { c, r: rows },
        { c: from, r: [{ q: 1 }] },
        course({ r: [{ q: 1 }] }, { r: [] }),
      );
      print(
        name + '/last-row',
        { c, r: rows },
        { c: from, r: [{ q: 1 }, { q: 2 }] },
        course({ r: [{ q: 1 }, { q: 2 }] }, { r: [{ q: 1 }] }),
      );
      print(
        name + '/inner-row',
        { c, r: list(object(inner)) },
        { c: from, r: [{ l: [{}] }] },
        course({ r: [{ l: [{}] }] }, { r: [{ l: [] }] }),
      );
      const gated = { allOf: [{ ...when('/on', 1), properties: { p } }] };
      print(
        name + '/fragment',
        { c },
        { on: 1, c: from },
        course({ on: 1 }, { on: 0 }),
        gated,
      );
      const shown = { allOf: [{ ...when('/on', 1), properties: { r: rows } }] };
      print(
        name + '/list',
        { c },
        { on: 1, c: from, r: [{ q: 1 }] },
        course({ on: 1 }, { on: 0 }),
        shown,
      );
      // The container itself hides and shows while its reader goes.
      const both = {
        allOf: [
          { ...when('/on', 1), properties: { p } },
          { ...when('/k', 1), properties: { c } },
        ],
      };
      print(
        name + '/both',
        {},
        { on: 1, c: from },
        [
          { merge: { on: 0, k: 2, c: to } },
          { merge: { on: 1, k: 1 } },
          { merge: { on: 0, c: from } },
          { merge: { k: 2 } },
          { merge: { k: 1, on: 1, c: to } },
        ],
        both,
      );
    }
  }
