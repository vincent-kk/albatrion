import { type Random, createRandom } from '../../fixtures/createRandom';
import type { Form } from './playForm';

type Schema = Record<string, unknown>;

const number = { type: 'number' };
const refer = (name: string) => ({ $ref: '#/$defs/' + name });

/**
 * Draw forms without a condition around a declaration and without a recursion, in which several declarations bring one
 * definition to an address: conjunctions, alternatives, chains of references, tuples and lists in lists, with settings,
 * constraints, flags and data the types cannot read.
 * @param count - How many.
 */
export const drawPlainReferences = (count: number): Form[] =>
  Array.from({ length: count }, (_, seed) => {
    const random = createRandom(seed * 5011 + 17);
    const place = random.pick(PLACES);
    return {
      name: `plain ${seed} in ${place.name}`,
      schema: drawSchema(random, place.use),
      initial: { a: 1, ...(chance(random, 0.85) && { p: place.draw(random) }) },
      steps: draw(random, 3, 4, () => drawStep(random, place.draw)),
    } as unknown as Form;
  });

const chance = (random: Random, share: number) => random.next() < share;
const draw = <Item>(
  random: Random,
  least: number,
  most: number,
  build: () => Item,
) => Array.from({ length: least + random.int(most - least + 1) }, build);

/** Draw a number with some settings. `id` tells the declaration by its values. */
const drawLeaf = (random: Random, id: number): Schema => ({
  ...number,
  ...(chance(random, 0.4) && { default: id }),
  ...(chance(random, 0.15) && { minimum: 3 }),
  ...(chance(random, 0.12) && { visible: false }),
  ...(chance(random, 0.12) && { readOnly: true }),
  ...(chance(random, 0.1) && { options: { omitEmpty: chance(random, 0.5) } }),
  ...(chance(random, 0.2) && {
    controls: random.pick([
      { derived: '../g' },
      { watch: '../g' },
      { disabled: '../g === 1' },
      { visible: '../g !== 1' },
    ]),
  }),
});

/** Draw an object of a few fields in any order. */
function drawObject(random: Random, id: number): Schema {
  const fields: [string, Schema][] = [
    ['g', number],
    ['x', drawLeaf(random, id)],
    ['y', drawLeaf(random, id + 1)],
  ];
  if (chance(random, 0.4))
    fields.push([
      's',
      { type: 'object', properties: { u: drawLeaf(random, id + 2) } },
    ]);
  if (chance(random, 0.3))
    fields.push(['l', { type: 'array', items: refer('L') }]);
  const properties: Record<string, Schema> = {};
  while (fields.length) {
    const [[name, schema]] = fields.splice(random.int(fields.length), 1) as [
      [string, Schema],
    ];
    properties[name] = schema;
  }
  return {
    type: random.pick<unknown>(['object', 'object', ['object', 'null']]),
    properties,
    ...(chance(random, 0.3) && { required: [random.pick(['x', 'y', 'g'])] }),
    ...(chance(random, 0.12) && {
      options: { omitEmpty: chance(random, 0.5) },
    }),
    ...(chance(random, 0.15) && { default: { g: 1 } }),
    ...(chance(random, 0.15) && {
      allOf: [{ properties: { v: drawLeaf(random, id + 3) } }],
    }),
  };
}

const drawItem = (random: Random) =>
  refer(random.pick(['D', 'D', 'D', 'B', 'C', 'E', 'W']));
const drawRecord = (random: Random): object => ({
  ...(chance(random, 0.7) && { g: random.int(3) }),
  ...(chance(random, 0.5) && { y: 1 + random.int(6) }),
  ...(chance(random, 0.3) && { x: random.int(7) }),
  ...(chance(random, 0.2) && { zz: 1 }),
  ...(chance(random, 0.2) && { l: [random.pick<unknown>([1, { m: 1 }])] }),
});
const drawRecords = (random: Random) =>
  draw(random, 0, 3, () => drawRecord(random));

/** Where the definitions are used, with a value for the place. */
const PLACES: readonly {
  readonly name: string;
  readonly use: (random: Random) => Schema;
  readonly draw: (random: Random) => unknown;
}[] = [
  {
    name: 'rows',
    use: (random) => ({ type: 'array', items: drawItem(random) }),
    draw: drawRecords,
  },
  {
    name: 'a tuple',
    use: (random) => ({
      type: 'array',
      prefixItems: [drawItem(random), drawItem(random)],
      items: drawItem(random),
    }),
    draw: drawRecords,
  },
  {
    name: 'rows of rows',
    use: (random) => ({
      type: 'array',
      items: { type: 'array', items: drawItem(random) },
    }),
    draw: (random) => draw(random, 0, 2, () => drawRecords(random)),
  },
  { name: 'a field', use: drawItem, draw: drawRecord },
  { name: 'a defined list', use: () => refer('R'), draw: drawRecords },
  {
    name: 'rows of numbers',
    use: () => ({ type: 'array', items: refer('S') }),
    draw: (random) => draw(random, 0, 3, () => random.int(6)),
  },
];

/** Draw a schema that brings `p` two to four times. */
function drawSchema(random: Random, use: (random: Random) => Schema): Schema {
  const piece = () => ({ properties: { p: use(random) } });
  const bring = () =>
    chance(random, 0.2)
      ? { [random.pick(['allOf', 'oneOf'])]: [piece(), piece()] }
      : piece();
  const keywords = chance(random, 0.75)
    ? [random.pick(['oneOf', 'anyOf', 'allOf'])]
    : ['allOf', random.pick(['oneOf', 'anyOf'])];
  return {
    type: 'object',
    properties: { a: number, ...(chance(random, 0.4) && piece().properties) },
    ...Object.fromEntries(
      keywords.map((keyword) => [keyword, draw(random, 2, 3, bring)]),
    ),
    $defs: {
      D: drawObject(random, 2),
      E: drawObject(random, 20),
      L: { type: 'object', properties: { m: drawLeaf(random, 40) } },
      B: refer('D'),
      C: refer('B'),
      W: { allOf: [refer('D')] },
      S: drawLeaf(random, 60),
      R: { type: 'array', items: refer('D') },
    },
  };
}

const drawStep = (random: Random, value: (random: Random) => unknown) =>
  random.pick([
    () => ({ merge: { p: value(random) } }),
    () => ({ overwrite: { a: random.int(4), p: value(random) } }),
    () => ({ set: ['a', random.int(5)] }),
  ])();
