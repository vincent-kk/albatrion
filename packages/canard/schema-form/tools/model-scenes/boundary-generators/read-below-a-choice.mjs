/**
 * Print random forms of `read-below-a-choice` of the boundary table, one JSON object a line, without the answers of the model:
 * `node read-below-a-choice.mjs <first seed> <count>`. The field `k` has rows and names without a type, so its value chooses which of them
 * shows, and the condition of `z` reads below it while an input turns that choice.
 *
 * declarations  names, and rows or a fixed place, in either order, numbers or strings, flat or an object deep; without a condition, on the
 *               piece around the field or on the field itself, and sometimes a type that decides while `/t === 1`
 * place         `k` at the root or in a row
 * condition     whether something shows below `k`, and whether it is 7 or '7', beside `/g === 1` or alone
 * way           the input at the field, merged or whole from above, a row that is inserted, pushed or removed, or a handler, each with or
 *               without a turned condition
 * value         a list or an object of texts that convert, the numbers themselves, null, a number, or an empty list
 *
 * `z` has a default and a handler that adds to `seen`, so a field that shows for one step only stays visible in the output. Two forms with a
 * name of their own come first: a handler writes a position into an object.
 */
import { createDice } from '../dice.mjs';

const [first, count] = process.argv.slice(2).map(Number);
const N = { type: 'number' };
const S = { type: 'string' };
const COUNT = (when, add) => [{ when, write: { '/seen': { add } } }];

const print = (form) => console.log(JSON.stringify(form));
for (const [name, pieces] of [
  ['names', [{ properties: { e: N } }]],
  ['names beside rows', [{ properties: { e: N } }, { items: N }]],
])
  print({
    name: `read-below-a-choice/a position written into an object/${name}`,
    schema: {
      type: 'object',
      properties: {
        w: N,
        seen: N,
        z: { ...N, default: 5, controls: { active: '/k/0 === 7' } },
      },
      allOf: pieces.map((k) => ({ properties: { k } })),
    },
    initial: { k: { e: 1 } },
    inject: {
      '#/properties/w': [{ when: 1, write: { '/k/0': 7 } }],
      '#/properties/z': COUNT(5, 5),
    },
    steps: [{ set: ['w', 1] }],
  });

for (let seed = first; seed < first + count; seed++) print(draw(seed));

function draw(seed) {
  const { pick, chance } = createDice(seed);
  const isDeep = chance(0.25);
  const wrap = (leaf) =>
    isDeep ? { type: 'object', properties: { m: leaf } } : leaf;
  const hold = (value) => (isDeep ? { m: value } : value);
  const name = pick([N, N, N, S]);
  const row = wrap(pick([N, N, N, S]));
  const inRow = chance(0.35);
  const on = inRow ? pick(['./on === 1', '/on === 1']) : '/on === 1';
  const declare = (layout, place) =>
    place === 'piece'
      ? { controls: { active: on }, properties: { k: layout } }
      : {
          properties: {
            k:
              place === 'field'
                ? { ...layout, controls: { active: on } }
                : layout,
          },
        };
  const PLACES = ['none', 'none', 'piece', 'field'];
  const hasDefault = chance(0.15);
  const e = hasDefault ? { ...name, default: name === N ? 7 : '7' } : name;
  const pieces = [
    declare({ properties: { e: wrap(e) } }, pick(PLACES)),
    declare(
      pick([{ items: row }, { items: row }, { prefixItems: [row] }]),
      pick(PLACES),
    ),
  ];
  if (chance(0.5)) pieces.reverse();
  if (chance(0.15))
    pieces.push({
      controls: { active: '/t === 1' },
      properties: { k: { type: pick(['array', 'object']) } },
    });

  const base = inRow ? pick(['.', '/rows/0', '/rows/1']) : '';
  const path = `${base}/k/${pick(['0', '0', 'e', 'e', '1'])}${isDeep ? '/m' : ''}`;
  const literal = () => pick(['7', '7', "'7'", '8']);
  const condition = () =>
    (chance(0.6) ? '/g === 1 && ' : '') +
    pick([
      `${path} !== undefined && ${path} !== ${literal()}`,
      `${path} === ${literal()}`,
      `${path} !== ${literal()}`,
      `${path} === undefined`,
      `${path} !== undefined`,
    ]);
  const readers = {
    z: { ...N, default: 5, controls: { active: condition() } },
  };
  if (chance(0.4))
    readers.y = { ...N, default: 6, controls: { active: condition() } };
  const isLocal = base === '.';
  const holder = {
    type: 'object',
    properties: { ...(inRow && { on: N }), ...(isLocal && readers) },
    allOf: pieces,
  };
  const properties = {
    g: N,
    on: N,
    t: N,
    w: N,
    seen: N,
    ...(!isLocal && readers),
  };
  const schema = inRow
    ? {
        type: 'object',
        properties: { ...properties, rows: { type: 'array', items: holder } },
      }
    : { type: 'object', properties, allOf: pieces };

  const value = () =>
    structuredClone(
      pick([
        [hold('7')],
        [hold('7')],
        [hold(7)],
        [hold('8'), hold('7')],
        { e: hold('7') },
        { e: hold('7') },
        { e: hold(7) },
        { f: 3 },
        null,
        5,
        [],
      ]),
    );
  const bit = () => pick([0, 1]);
  const make = () => ({
    ...(inRow && { on: pick([1, 1, 0]) }),
    ...(chance(0.7) && { k: value() }),
  });
  const rows = inRow ? Array.from({ length: pick([1, 2]) }, make) : [];
  const initial = {
    g: pick([0, 0, 0, 1]),
    on: pick([1, 1, 0]),
    t: pick([0, 0, 1]),
    w: 0,
    ...(inRow ? { rows } : make()),
  };

  const at = inRow ? '/rows/0/k' : '/k';
  const given = [1, 2].map((when) => ({
    when,
    write: {
      ...(chance(0.6) && { '/g': when % 2 }),
      ...(chance(0.3) && { '/on': bit() }),
      ...(chance(0.8)
        ? { [at]: { give: value() } }
        : { [`${at}/e`]: pick(['7', 7]) }),
    },
  }));
  let length = rows.length;
  let written = 0;
  const turned = () => ({
    ...(chance(0.6) && { g: bit() }),
    ...(chance(0.4) && { on: bit() }),
  });
  const STEPS = {
    field: () => ({ set: [inRow ? ['rows', 0, 'k'] : 'k', value()] }),
    merge: () => ({
      merge: inRow
        ? { ...turned(), rows: Array.from({ length: length || 1 }, make) }
        : { ...turned(), k: value() },
    }),
    whole: () => {
      length = inRow ? 1 : length;
      return {
        overwrite: {
          g: bit(),
          on: bit(),
          t: 0,
          w: written,
          ...(inRow ? { rows: [make()] } : { k: value() }),
        },
      };
    },
    handler: () =>
      written < 2 ? { set: ['w', ++written] } : { set: ['g', bit()] },
    turn: () => ({ set: [pick(['g', 'on', 't']), bit()] }),
    insert: () => (length++, { insert: ['rows', 0, make()] }),
    push: () => (length++, { push: ['rows', make()] }),
    remove: () =>
      length > 1 ? (length--, { remove: ['rows', 0] }) : { set: ['g', bit()] },
  };
  const ways = [
    'field',
    'merge',
    'whole',
    'handler',
    'handler',
    'turn',
    ...(inRow ? ['insert', 'insert', 'push', 'remove'] : []),
  ];
  // The model takes no object for a single field.
  const step = () => {
    const next = STEPS[pick(ways)]();
    const [target, given] = next.set ?? [];
    return target && typeof given === 'object' && given && !Array.isArray(given)
      ? { merge: inRow ? { rows: [{ on: 1, k: given }] } : { k: given } }
      : next;
  };
  const steps = Array.from({ length: pick([2, 3, 4]) }, step);
  const owner = isLocal ? '#/properties/rows/items/properties' : '#/properties';
  return {
    name: `read-below-a-choice/${seed}`,
    schema,
    initial,
    inject: {
      [`${owner}/z`]: COUNT(5, 5),
      ...(readers.y && { [`${owner}/y`]: COUNT(6, 100) }),
      ...(written && { '#/properties/w': given }),
    },
    steps,
  };
}
