/**
 * Forms in which a list has a value where a field left its original behind: the inner list was edited, so the value of a
 * place only the first rows declare became the list's own, and then the outer rows move, so the field returns and a
 * condition reads what it left. The original is a number, an object, a list, a list of lists or a list of objects, and
 * the condition reads the place itself or something inside it. It prints each form as one JSON line; run from the
 * package: `node tools/model-scenes/boundary-generators/row-originals.mjs`. `boundary-answers.jsonl` holds a part of
 * them.
 */
import { createDice } from '../dice.mjs';

const number = { type: 'number' };
const object = (properties) => ({ type: 'object', properties });
const array = (items) => ({ type: 'array', items });
const show = (active) => ({ type: 'number', default: 1, controls: { active } });

/** What stands at the place, a value of it, and what a condition reads there. */
const KINDS = {
  number: { field: number, give: (digit) => digit(), reads: [''] },
  object: {
    field: object({ x: number }),
    give: (digit) => ({ x: digit() }),
    reads: ['/x', '/x', ''],
  },
  list: {
    field: array(number),
    give: (digit) => [digit()],
    reads: ['/0', '/0', ''],
  },
  nested: {
    field: array(array(number)),
    give: (digit) => [[digit()]],
    reads: ['/0/0', '/0', ''],
  },
  rows: {
    field: array(object({ x: number })),
    give: (digit) => [{ x: digit() }],
    reads: ['/0/x', '/0', ''],
  },
};

/**
 * @param {keyof typeof KINDS} kind
 * @param {number} seed
 */
function createRowOriginal(kind, seed) {
  const { chance, pick, count } = createDice(seed * 48611 + kind.length);
  const { field, give, reads } = KINDS[kind];
  const digit = () => count(5, 7);
  const value = () => give(digit);
  const read = () =>
    `/1/l/1${pick(reads)} ${pick(['=== undefined', '=== undefined', '!== undefined', `=== ${digit()}`])}`;
  const trims = chance(0.2) && { options: { omitTrailingEmpty: true } };
  const seen = read();
  const first = object({
    f: show(seen),
    ...(chance(0.3) && { g: show(read()) }),
    l: { type: 'array', prefixItems: [field], ...trims },
  });
  const later = object({
    ...(chance(0.2) && { f: show(seen) }),
    l: {
      type: 'array',
      ...(chance(0.7) ? { items: field } : { prefixItems: [field, field] }),
      ...trims,
    },
  });
  const row = (length) => ({ l: Array.from({ length }, value) });
  const steps = [
    { insert: [[0, 'l'], 0, value()] },
    ...(chance(0.2) ? [{ insert: [[0, 'l'], 0, value()] }] : []),
    { insert: [[], 0, chance(0.75) ? null : row(count(0, 2))] },
    ...(chance(0.5)
      ? [
          pick([
            { remove: [[], 0] },
            { insert: [[], 0, null] },
            { remove: [[1, 'l'], 0] },
          ]),
        ]
      : []),
  ];
  return {
    name: `row-originals/${kind}/${seed}`,
    schema: { type: 'array', prefixItems: [first], items: later },
    initial: [row(count(1, 2)), row(count(1, 3))],
    steps,
  };
}

for (const kind of Object.keys(KINDS))
  for (let seed = 0; seed < 100; seed++)
    console.log(JSON.stringify(createRowOriginal(kind, seed)));
