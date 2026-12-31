/**
 * Print the forms of `containers-by-type` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/containers-by-type.mjs`. Nothing is drawn. A type of the field `k` takes the object and the
 * list both while other declarations write its rows and names, or a string stands under one condition and names under another.
 */
const number = { type: 'number' };
const rows = { items: number };
const names = { properties: { e: number } };
const both = ['array', 'object'];
const when = (active, piece) => ({ ...piece, controls: { active } });
const print = (name, form, initial, steps) =>
  console.log(
    JSON.stringify({ name: `containers-by-type/${name}`, schema: { type: 'object', ...form }, initial, steps }),
  );

for (const [held, k] of [['a list', [7, 8]], ['an object', { e: 3 }]])
  for (const [taken, type] of [['both', both], ['both or null', [...both, 'null']]])
    for (const [place, pieces] of [
      ['at the rows, names beside', [{ ...rows, type }, names]],
      ['apart, rows and names', [{ type }, rows, names]],
      ['between rows and names', [rows, { type }, names]],
      ['apart, rows', [{ type }, rows]],
      ['apart, names', [{ type }, names]],
      ['at the rows and at the names', [{ ...rows, type }, { ...names, type }]],
    ])
      print(
        `${taken}/${place}/${held}`,
        { properties: { on: number }, allOf: pieces.map((piece) => ({ properties: { k: piece } })) },
        { on: 1, k },
        [{ overwrite: { on: 1, k: { e: 4 } } }, { overwrite: { on: 1, k: [9] } }, { set: ['on', 0] }],
      );

const apart = [when('/on === 1', names), when('/on === 0', { type: 'string' })];
for (const [held, k] of [['an object', { e: 3 }], ['a text', 't']])
  for (const [place, form] of [
    ['pieces of the field', { properties: { on: number, k: { allOf: apart } } }],
    ['pieces beside an enum', { properties: { on: number, k: { enum: ['t', 'u'], allOf: apart } } }],
    [
      'pieces of the form',
      { properties: { on: number }, allOf: apart.map(({ controls, ...k }) => ({ controls, properties: { k } })) },
    ],
    [
      'pieces of the form beside the field',
      {
        properties: { on: number, k: { title: 'k' } },
        allOf: apart.map(({ controls, ...k }) => ({ controls, properties: { k } })),
      },
    ],
  ])
    print(`a string apart/${place}/${held}`, form, { on: 1, k }, [
      { set: ['on', 0] },
      { overwrite: { on: 0, k: 't' } },
      { set: ['on', 1] },
    ]);
