import { createDice } from './dice.mjs';

/**
 * Forms of a declaration that contains itself, through a field that takes null or through a list, without a condition.
 * Its rows or objects are pushed, removed, replaced and emptied, with formulas that read above, beside and outside them.
 * @param {number} seed
 */
export function createRecursiveForm(seed) {
  const { chance, pick, count, many } = createDice(seed * 65537 + 131);
  const number = { type: 'number' };
  const viaList = chance(0.4);
  const next = viaList
    ? { type: 'array', items: { $ref: '#/$defs/node' } }
    : { $ref: '#/$defs/node' };
  const node = {
    type: viaList ? 'object' : ['object', 'null'],
    properties: {
      v: { ...number, ...(chance(0.2) && { default: 4 }) },
      ...(chance(0.8) && {
        d: {
          ...number,
          controls: { derived: pick(['/memo + 1', '../v + 1', '/memo * 2']) },
        },
      }),
      next,
    },
  };
  const rowed = chance(0.75);
  const schema = {
    type: 'object',
    properties: {
      memo: number,
      rows: rowed
        ? { type: 'array', items: { $ref: '#/$defs/node' } }
        : { $ref: '#/$defs/node' },
      ...(chance(0.4) && {
        e: { ...number, controls: { derived: '../memo + 1' } },
      }),
    },
    $defs: { node },
  };

  const below = (depth) => {
    if (viaList)
      return depth > 0 ? { next: many(0, 2, () => make(depth - 1)) } : {};
    return { next: depth > 0 && chance(0.85) ? make(depth - 1) : null };
  };
  const make = (depth) => ({
    ...(chance(0.8) && { v: count(1, 5) }),
    ...(chance(0.15) && { x: count(1, 5) }),
    ...below(depth),
  });
  const deep = () => make(count(0, 3));
  const whole = () => {
    if (rowed) return many(0, 3, deep);
    return chance(0.8) || viaList ? deep() : null;
  };
  const steps = [
    () => ({ set: ['memo', count(1, 9)] }),
    () => ({ set: ['memo', count(1, 9)] }),
    () => ({ set: ['rows', whole()] }),
    () => ({ merge: { memo: count(1, 9), rows: whole() } }),
    () => ({
      overwrite: {
        memo: count(1, 9),
        // An object that takes null and is left out does not settle in the model.
        ...((!(rowed || viaList) || chance(0.6)) && { rows: whole() }),
      },
    }),
    ...(rowed
      ? [
          () => ({ push: ['rows', deep()] }),
          () => ({ push: ['rows', deep()] }),
          () => ({ pop: ['rows'] }),
          () => ({ remove: ['rows', count(0, 1)] }),
          () => ({ insert: ['rows', count(0, 1), deep()] }),
        ]
      : []),
  ];
  return {
    schema,
    initial: { ...(chance(0.8) && { memo: count(1, 5) }), rows: whole() },
    steps: many(3, 8, () => pick(steps)()),
  };
}
