/**
 * Print the forms of `left-as-it-fills` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/left-as-it-fills.mjs`. Nothing is drawn.
 *
 * One input gives an object to the field `f` and turns the condition of the piece that declares its names. The piece applied when the
 * input arrived, so its fields received their values and have them again when it returns. The names list where the field stands, what
 * shows in place of the object meanwhile, the given value, what the field held before, and the input.
 */
const NUMBER = { type: 'number' };
const LIST = { type: 'array', items: NUMBER };
const FLAT = { type: 'object', properties: { x: NUMBER } };
const DEEP = {
  type: 'object',
  properties: { x: { type: 'object', properties: { u: NUMBER } }, l: LIST },
};
const when = (active, f) => ({ controls: { active }, properties: { f } });

const MEANWHILE = {
  number: NUMBER,
  null: { type: 'null' },
  text: { type: 'string' },
  list: LIST,
  'names only': { properties: { y: NUMBER } },
  'another object': { type: 'object', properties: { y: NUMBER } },
  nothing: undefined,
};
const VALUES = { 'every name': { x: 4, z: 1, y: 2 }, 'another name': { y: 2 } };
const HELD = {
  nothing: {},
  'an object': { f: { x: 1, y: 1 } },
  'a list': { f: [5] },
};
const INPUTS = {
  merge: (f) => [{ merge: { f, m: 1 } }],
  overwrite: (f) => [{ overwrite: { f, m: 1 } }],
  'merge, merge': (f) => [{ merge: { f, m: 1 } }, { merge: { f: { x: 8 } } }],
};
const TURNS = [{ set: ['m', 3] }, { set: ['m', 1] }, { set: ['m', 3] }];

const declare = (names, meanwhile) => [
  when('/m === 3', names),
  ...(meanwhile ? [when('/m === 1', meanwhile)] : []),
];
const print = (name, fields, initial, steps) =>
  console.log(
    JSON.stringify({
      name: `left-as-it-fills/${name}`,
      schema: { type: 'object', ...fields },
      initial,
      steps,
    }),
  );

for (const [title, meanwhile] of Object.entries(MEANWHILE)) {
  const fields = { properties: { m: NUMBER }, allOf: declare(FLAT, meanwhile) };
  for (const [given, value] of Object.entries(VALUES))
    for (const [before, held] of Object.entries(HELD))
      for (const [input, write] of Object.entries(INPUTS))
        print(
          `a field/${title}/${given}/${before}/${input}`,
          fields,
          { m: 3, ...held },
          [...write(value), ...TURNS],
        );
}

const VALUE = { x: { u: 4, q: 5 }, l: [7, 8] };
for (const title of ['number', 'null', 'list', 'nothing']) {
  const allOf = declare(DEEP, MEANWHILE[title]);
  for (const [before, held] of Object.entries({
    nothing: {},
    'an object': { f: { x: { u: 1 }, l: [1, 2] } },
  })) {
    print(
      `deeper/${title}/${before}`,
      { properties: { m: NUMBER }, allOf },
      { m: 3, ...held },
      [{ merge: { f: VALUE, m: 1 } }, { set: ['m', 3] }],
    );
    print(
      `in a row/${title}/${before}`,
      {
        properties: {
          m: NUMBER,
          rows: {
            type: 'array',
            items: { type: 'object', properties: {}, allOf },
          },
        },
      },
      { m: 3, rows: [held] },
      [{ merge: { rows: [{ f: VALUE }], m: 1 } }, { set: ['m', 3] }],
    );
  }
}
