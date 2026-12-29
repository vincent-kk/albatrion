/**
 * Print the forms drawn for the origin `own-conditions`, one JSON form per line, without the model's answers:
 * `node tools/model-scenes/boundary-generators/own-conditions.mjs`. A property that refers to itself states conditions of its
 * own, and one of them comes to it both alone and below another one. `F` opens by `b`, `E` and `G` by `c`. The table holds 70
 * of the 80; the model does not settle some input of the others.
 */
const number = { type: 'number' };
const level = (properties, active, more = {}) => ({
  type: ['object', 'null'],
  properties,
  controls: { active },
  ...more,
});
const refer = (name, ...inside) => ({
  $ref: '#/$defs/' + name,
  ...(inside.length && { allOf: inside }),
});
const definitions = {
  E: level({ y: { ...number, default: 5 } }, '../c === 1'),
  F: level(
    {
      b: number,
      c: number,
      x: { ...number, default: 3 },
      next: refer('P'),
    },
    '../b === 2',
    {
      allOf: [
        {
          controls: { active: './b === 0' },
          properties: { w: { ...number, default: 6 } },
        },
      ],
    },
  ),
  G: level({ z: { ...number, default: 4 } }, '../c !== 2'),
};
/** The ways to `F`, by the definitions they pass. */
const ways = {
  F: () => refer('F'),
  'E-F': () => refer('E', refer('F')),
  'G-F': () => refer('G', refer('F')),
  'E-G-F': () => refer('E', refer('G', refer('F'))),
  'F-E': () => refer('F', refer('E')),
};
/** How the ways stand in the property: as pieces of it, or as pieces beside a first way that is the property itself. */
const places = {
  pieces: (uses) => ({ allOf: uses }),
  beside: ([first, ...rest]) => ({
    ...first,
    allOf: [...(first.allOf ?? []), ...rest],
  }),
};
const loads = [
  { b: 2, c: 0, top: { b: 2, c: 0, next: { b: 0 } } },
  { b: 2, c: 1, top: { b: 2, c: 1, next: { b: 2, x: 7, y: 8 } } },
];
const set = (value, ...path) => ({ set: [path, value] });
const steps = [
  set(1, 'top', 'c'),
  set(0, 'top', 'c'),
  set(2, 'top', 'c'),
  set(1, 'c'),
  set(1, 'top', 'b'),
  set(2, 'top', 'b'),
  set(0, 'c'),
];

const names = Object.keys(ways);
const pairs = names.flatMap((one) =>
  names.filter((other) => other !== one).map((other) => [one, other]),
);
for (const used of pairs)
  for (const [place, stand] of Object.entries(places))
    loads.forEach((initial, load) => {
      const P = stand(used.map((name) => ways[name]()));
      const schema = {
        type: 'object',
        properties: { b: number, c: number, top: refer('P') },
        $defs: { ...definitions, P },
      };
      const name = ['own-conditions', place, used.join('+'), load].join('/');
      console.log(JSON.stringify({ name, schema, initial, steps }));
    });
