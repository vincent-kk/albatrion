import { createDice } from './dice.mjs';

const number = { type: 'number' };
const LABELS = { string: ['a', 'b', 'c'], number: [1, 2, 3] };
/** Values of a key, right or wrong for its declared type. */
const TAGS = ['a', 'b', 'c', 'a', 'b', 1, 2, 3, 1, 2, '?', 5, true, '1', null];

/**
 * Forms whose branches are chosen by a `discriminator`: on an object of the root or of a row, hidden or not, with a key
 * the object declares too or only the branches do, and sometimes with a second choice below. Every key states its `type`:
 * the product infers one from `const` and `enum`, and the model reads only a written one.
 * @param {number} seed
 */
export function createTagForm(seed) {
  const { chance, pick, count, many } = createDice(seed * 104729 + 5);
  const choice = (type) => {
    const labels = LABELS[type];
    const last = count(0, 2);
    const branch = (_, index) => ({
      properties: {
        kind: {
          type,
          ...(chance(0.2) && index === last && index < 2 ? { enum: [labels[index], labels[2]] } : { const: labels[index] }),
          ...(chance(0.1) && { default: labels[index] }),
        },
        ...(chance(0.7) && { p: { ...number, ...(chance(0.4) && { default: index + 1 }) } }),
        ...(chance(0.5) && {
          ['b' + index]: { ...number, ...(chance(0.4) && { default: index + 5 }), ...(chance(0.2) && { controls: { active: '../m === 1' } }) },
        }),
      },
    });
    return { controls: { discriminator: 'kind' }, oneOf: Array.from({ length: last + 1 }, branch) };
  };
  const type = pick(['string', 'number']);
  const isRow = chance(0.35);
  const chosen = choice(type);
  const target = {
    type: 'object',
    properties: {
      m: number,
      ...(chance(0.3) && { kind: { type, ...(chance(0.3) && { default: LABELS[type][0] }) } }),
      ...(chance(0.2) && { p: number }),
    },
    controls: { ...chosen.controls, ...(chance(0.4) && { active: isRow ? pick(['/on === 1', '../w === 1']) : '/on === 1' }) },
    oneOf: chosen.oneOf,
    ...(chance(0.25) && {
      allOf: [
        {
          ...(chance(0.6) && { controls: { active: './m === 1' } }),
          properties: { z: { type: 'object', properties: {}, ...choice(pick(['string', 'number'])) } },
        },
      ],
    }),
  };
  const row = { type: 'object', properties: { w: number, c: target } };
  const schema = { type: 'object', properties: { on: number, ...(isRow ? { rows: { type: 'array', items: row } } : { c: target }) } };

  const targetValue = () => ({
    ...(chance(0.85) && { kind: pick(TAGS) }),
    ...Object.fromEntries(['p', 'b0', 'b1', 'b2'].filter(() => chance(0.4)).map((name) => [name, count(0, 8)])),
    ...(chance(0.4) && { m: count(0, 2) }),
    ...(chance(0.2) && { x: 1 }),
    ...(chance(0.2) && { z: { kind: pick(TAGS), p: count(0, 4) } }),
  });
  const rowValue = () => ({ ...(chance(0.6) && { w: count(0, 1) }), ...(chance(0.85) && { c: targetValue() }) });
  const contents = () => (isRow ? { rows: many(0, 2, rowValue) } : chance(0.85) ? { c: targetValue() } : {});
  const step = () => {
    const at = isRow ? ['rows', count(0, 1), 'c'] : ['c'];
    return pick([
      ...Array(5).fill(() => ({ set: [[...at, 'kind'], pick(TAGS)] })),
      () => ({ set: ['on', count(0, 1)] }),
      () => ({ set: [[...at, 'm'], count(0, 2)] }),
      () => ({ delete: [[...at, 'kind']] }),
      () => ({ [pick(['merge', 'overwrite'])]: contents() }),
      () => (isRow ? pick([{ push: ['rows', rowValue()] }, { insert: ['rows', 0, rowValue()] }]) : { set: [[...at, 'p'], count(0, 8)] }),
    ])();
  };
  return { schema, initial: { ...(chance(0.7) && { on: count(0, 1) }), ...contents() }, steps: many(1, 5, step) };
}
