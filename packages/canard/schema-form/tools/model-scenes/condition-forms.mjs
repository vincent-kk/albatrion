import { createDice } from './dice.mjs';

/**
 * Conditions that depend on a result of a lookup, on context, or on several operands at once.
 * The model decides whether a form with an active root can enter the table.
 * @param {number} seed
 */
export function createConditionForm(seed) {
  const { pick, chance, count, many } = createDice(seed * 65537 + 89);
  const number = { type: 'number' };
  const text = { type: 'string' };
  const atom = () =>
    pick([
      '(../rows).length ' + pick(['=== ', '!== ', '> ']) + count(0, 2),
      "(../name).includes('x')",
      '(../o)[../k] ' + pick(['=== 1', '!== 2', '=== undefined']),
      '(@).on ' + pick(['=== true', '!== false']),
    ]);
  const condition = () => atom() + (chance(0.4) ? ' && ' + pick([atom(), '../k === \'a\'']) : '');
  const field = () => ({ ...number, default: count(1, 9), controls: { active: condition() } });
  const schema = {
    type: 'object',
    ...(chance(0.12) && { controls: { active: condition().replaceAll('../', './') } }),
    properties: {
      rows: { type: 'array', items: number },
      name: text,
      o: { type: 'object', properties: { a: number, b: number } },
      k: text,
      v: field(),
      ...(chance(0.5) && { w: field() }),
    },
  };
  const context = () => ({ on: chance(0.5) });
  const name = () => pick(['x', 'box', 'none', '']);
  const key = () => pick(['a', 'b', 'missing']);
  const values = () => ({
    ...(chance(0.8) && { rows: many(0, 3, () => count(1, 3)) }),
    ...(chance(0.8) && { name: name() }),
    ...(chance(0.9) && { o: { a: 1, b: 2 }, k: key() }),
  });
  const step = () =>
    pick([
      () => ({ context: context() }),
      () => ({ set: ['name', name()] }),
      () => ({ set: ['k', key()] }),
      () => ({ set: [['o', pick(['a', 'b'])], count(1, 2)] }),
      () => ({ push: ['rows', count(1, 3)] }),
      () => ({ delete: [pick(['rows', 'name', 'o'])] }),
      () => ({ [pick(['merge', 'overwrite'])]: values() }),
    ])();
  return { schema, initial: values(), context: context(), steps: many(3, 6, step) };
}
