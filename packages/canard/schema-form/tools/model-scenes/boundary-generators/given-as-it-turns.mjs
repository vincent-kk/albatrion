/**
 * Print random forms of `given-as-it-turns` of the boundary table, one JSON object a line, without the answers of the model:
 * `node given-as-it-turns.mjs <first seed> <count>`. A handler gives a value to the field `p` while the conditions of its declarations
 * turn, in the same wave or in the next one.
 *
 * declarations  one under `/g === 1`, one under `/g === 0` and sometimes one without a condition; rows, places or names, with or without
 *               a default or a type, a name that is an object itself, a number, null, or only a title
 * held          what the field holds as the form opens, also values that its children cannot read
 * given         a list, an object or a single value, in either order with the turn, from one handler or from two
 *
 * What a handler gives is divided by the declarations in effect as the wave started. A child that appears takes the original it kept
 * before what was proposed, and a default only where the proposal leaves it a place.
 */
import { createDice } from '../dice.mjs';

const [first, count] = process.argv.slice(2).map(Number);
const N = { type: 'number' };
const NAMES = { x: N };
const DEFAULT_NAMES = { x: { ...N, default: 66 } };
const DEEP_NAMES = {
  x: { type: 'object', properties: { u: { ...N, default: 1 } } },
};
const DECLARATIONS = {
  names: { properties: NAMES },
  'names, default': { properties: DEFAULT_NAMES },
  'names below': { properties: DEEP_NAMES },
  object: { type: 'object', properties: NAMES },
  'object, default': { type: 'object', properties: DEFAULT_NAMES },
  'nullable object': {
    type: ['object', 'null'],
    properties: { x: { type: ['number', 'null'], default: 66 } },
  },
  rows: { items: N },
  'rows, default': { items: { ...N, default: 55 } },
  'places, default': { prefixItems: [{ ...N, default: 55 }, N] },
  list: { type: 'array', items: N },
  number: N,
  null: { type: 'null' },
  title: { title: 'k' },
  nothing: undefined,
};
const HELD = {
  nothing: {},
  names: { p: { x: 7 } },
  'more names': { p: { x: 7, y: 8 } },
  'null in x': { p: { x: null, y: 8 } },
  'text in x': { p: { x: 's' } },
  list: { p: [7, 8] },
  'list of others': { p: ['s', null] },
  number: { p: 5 },
  null: { p: null },
};
const GIVEN = {
  list: [9],
  'list with null': [null, 9],
  names: { x: 9 },
  'null in x': { x: null },
  'other name': { y: 9 },
  number: 9,
  null: null,
};
const WAYS = [
  'value, turn',
  'turn, value',
  'child, turn',
  'value',
  'two handlers',
  'turn, then value',
];

/** How the scene tool of the model spells a value that a handler gives. */
const spell = (value) => (typeof value === 'object' ? { give: value } : value);

const draw = (seed) => {
  const { pick, chance } = createDice(seed);
  const [one, two, always] = [
    pick(Object.keys(DECLARATIONS)),
    pick(Object.keys(DECLARATIONS)),
    chance(0.5) ? pick(Object.keys(DECLARATIONS)) : 'nothing',
  ];
  const held = pick(Object.keys(HELD));
  const [given, later] = [pick(Object.keys(GIVEN)), pick(Object.keys(GIVEN))];
  const way = pick(WAYS);
  const g = chance(0.5) ? 1 : 0;
  const isApart = way === 'two handlers';
  const write = (value, to) =>
    ({
      'value, turn': { '/p': spell(value), '/g': to },
      'turn, value': { '/g': to, '/p': spell(value) },
      'child, turn': { '/p/x': 31, '/g': to },
      value: { '/p': spell(value) },
      'two handlers': { '/p': spell(value) },
      'turn, then value': { '/g': to },
    })[way];
  const declare = (name, active) =>
    DECLARATIONS[name]
      ? [
          {
            ...(active && { controls: { active } }),
            properties: { p: DECLARATIONS[name] },
          },
        ]
      : [];
  const run = (turn) =>
    isApart ? { merge: { w: turn, v: turn } } : { set: ['w', turn] };
  return {
    name: `given-as-it-turns/${one}|${two}|${always}/${held}/${g}/${way}/${given}/${later}/${seed}`,
    schema: {
      type: 'object',
      properties: { g: N, w: N, ...(isApart && { v: N }) },
      allOf: [
        ...declare(one, '/g === 1'),
        ...declare(two, '/g === 0'),
        ...declare(always),
      ],
    },
    initial: { g, w: 0, ...(isApart && { v: 0 }), ...HELD[held] },
    steps: [run(1), { set: ['g', g] }, { set: ['g', 1 - g] }, run(2)],
    inject: {
      '#/properties/w': [
        { when: 1, write: write(GIVEN[given], 1 - g) },
        { when: 2, write: write(GIVEN[later], g) },
      ],
      ...(isApart && {
        '#/properties/v': [
          { when: 1, write: { '/g': 1 - g } },
          { when: 2, write: { '/g': g } },
        ],
      }),
      ...(way === 'turn, then value' && {
        '#/properties/g': [
          { when: 1 - g, write: { '/p': spell(GIVEN[given]) } },
        ],
      }),
    },
  };
};

/** Tell whether some declaration says what `p` is; the engine opens no form without one. */
const hasKind = ({ schema }) =>
  schema.allOf.some(({ properties: { p } }) => !('title' in p));

for (let seed = first; seed < first + count; seed++) {
  const form = draw(seed);
  if (hasKind(form)) console.log(JSON.stringify(form));
}
