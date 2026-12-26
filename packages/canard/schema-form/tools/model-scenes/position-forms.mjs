import { createDice } from './dice.mjs';

/**
 * A row reads a position of its own list directly or through a field that decides which row fields are present.
 * Other readers cross a gated list, read the whole row or ask for a key without a declaration.
 * @param {number} seed
 */
export function createPositionForm(seed) {
  const { pick, chance, count, many } = createDice(seed * 65537 + 97);
  const number = { type: 'number' };
  const position = '/rows/' + count(0, 1);
  const test = pick([' === 1', ' !== 2', ' === undefined']);
  const kind = pick(['inside', 'inside', 'feedback', 'feedback', 'container', 'gated', 'row']);
  const gated = kind === 'gated' || kind === 'row';
  const prefixOnly = (kind === 'gated' || kind === 'container') && chance(0.45);
  const active = kind === 'feedback' ? '/selected === 1' : position + '/v' + test;
  const extra = { ...number, default: count(1, 9), controls: { active } };
  const item = {
    type: 'object',
    ...(kind === 'row' && { controls: { active: '/on === 1' } }),
    properties: { v: number, ...((kind === 'inside' || kind === 'feedback') && { extra }) },
  };
  const rows = {
    type: 'array',
    ...(kind === 'gated' && { controls: { active: '/on === 1' } }),
    ...((prefixOnly || chance(0.3)) && { prefixItems: [item] }),
    ...(!prefixOnly && (kind !== 'container' || chance(0.7)) && { items: item }),
    options: { omitEmpty: chance(0.5), omitTrailingEmpty: chance(0.5) },
  };
  const schema = {
    type: 'object',
    properties: {
      rows,
      ...(kind === 'feedback' && { selected: { ...number, controls: { derived: position + '/v' } } }),
      ...(gated && { on: number, extra }),
      ...(kind === 'container' && {
        extra: { ...number, default: 4, controls: { active: position + pick([' === undefined', '/u' + test]) } },
      }),
    },
  };
  const row = () => ({ v: count(1, 2), ...(chance(0.6) && { u: count(1, 2) }), ...(chance(0.4) && { extra: 8 }) });
  const initial = { rows: many(0, 3, row), ...(gated && { on: 1 }) };
  const step = () =>
    pick([
      () => ({ insert: ['rows', 0, row()] }),
      () => ({ remove: ['rows', 0] }),
      () => ({ push: ['rows', row()] }),
      () => ({ set: [['rows', count(0, 1), 'v'], count(1, 2)] }),
      () => ({ merge: { rows: many(0, 3, row) } }),
      ...(gated ? [() => ({ set: ['on', count(0, 1)] })] : []),
    ])();
  const steps = many(2, 4, step);
  if (gated && chance(0.65)) steps.push({ set: ['on', 0] }, { set: ['on', 1] });
  return { schema, initial, steps };
}
