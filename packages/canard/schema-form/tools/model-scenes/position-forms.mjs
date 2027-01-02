import { createDice } from './dice.mjs';

/**
 * A row reads a position of its own list directly or through a field that decides which row fields are present.
 * Other readers cross a gated list, read the whole row or ask for a key without a declaration, or read a list whose
 * declarations overlap, leave or are switched by a formula (`createLeavingForm`).
 * @param {number} seed
 */
export function createPositionForm(seed) {
  const { pick, chance, count, many } = createDice(seed * 65537 + 97);
  const number = { type: 'number' };
  const position = '/rows/' + count(0, 1);
  const test = pick([' === 1', ' !== 2', ' === undefined']);
  const kind = pick(['inside', 'inside', 'feedback', 'feedback', 'container', 'gated', 'row', 'leaving', 'leaving', 'leaving']);
  if (kind === 'leaving') return createLeavingForm({ pick, chance, count, many });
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
/**
 * Fields outside a list read its positions while the list, the declaration of its rows or its type comes and goes. A
 * field that only a condition declares keeps a value only if it was declared from the first wave on, and a default stays
 * once given, so a reading that is wrong for one wave shows in the result.
 * @param {ReturnType<typeof createDice>} dice
 */
function createLeavingForm({ pick, chance, count, many }) {
  const number = { type: 'number' };
  const holdsNumbers = chance(0.45);
  const item = holdsNumbers ? number : { type: 'object', properties: { v: number, ...(chance(0.3) && { l: { type: 'array', items: number } }) } };
  const gate = (test) => ({ controls: { active: '/on' + test } });
  const list = (own) => ({ type: 'array', ...own, ...(chance(0.35) && { options: { omitTrailingEmpty: true } }) });
  const rows = pick([() => list({}), () => list({ prefixItems: [item] }), () => list({ items: item })])();
  const isWhole = chance(0.5);
  const isSummed = chance(0.3);
  const other = pick([{ type: 'array', items: item }, { type: 'array', items: item }, { type: 'array', prefixItems: [item] }, isSummed ? number : { type: 'array', items: { type: 'string' } }, number]);
  const position = '/rows/' + count(0, 1);
  const address = () => position + (holdsNumbers ? '' : pick(['', '/v', '/v', '/u', '/u/z']));
  const reads = () => {
    const at = address();
    return at + (at === position && !holdsNumbers ? pick([' === undefined', ' !== undefined']) : pick([' === 1', ' === 2', ' !== 1', ' === undefined']));
  };
  const schema = {
    type: 'object',
    properties: {
      ...(chance(0.35) ? { m: number, on: { ...number, controls: { derived: '../m + 1' } } } : { on: number }),
      ...(isWhole && { rows: chance(0.4) ? { ...rows, ...gate(' === 1') } : rows }),
      first: { ...number, default: 8, controls: { active: reads() } },
      ...(chance(0.5) && { second: { ...number, default: 9, controls: { active: reads() } } }),
      ...(isSummed && { sum: { ...number, controls: { derived: position + (holdsNumbers ? '' : '/v') + ' + 1' } } }),
    },
    allOf: [
      { ...gate(pick([' === 1', ' === 2'])), properties: { rows: isWhole ? other : rows } },
      { controls: { active: reads() }, properties: { mark: number } },
      ...(chance(0.3) ? [{ ...gate(' === 2'), properties: { rows: { type: 'array', items: { type: 'object', properties: { u: number } } } } }] : []),
    ],
  };
  const flag = 'm' in schema.properties ? 'm' : 'on';
  const turn = () => count(0, 2);
  // The model's calculations observe numbers only, so no row a formula reads is null or text.
  const row = () => (holdsNumbers ? pick([1, 1, 2, isSummed ? 2 : null]) : pick([() => ({ v: count(1, 2) }), () => ({ v: count(1, 2), u: count(1, 2) }), () => ({ u: { z: count(1, 2) } }), () => ({})])());
  const data = () => ({ ...(chance(0.6) && { [flag]: turn() }), rows: many(0, 3, row), ...(chance(0.6) && { mark: count(3, 7) }) });
  const step = () =>
    pick([
      () => ({ set: [flag, turn()] }),
      () => ({ set: [flag, turn()] }),
      () => ({ merge: data() }),
      () => ({ overwrite: { [flag]: turn(), ...data() } }),
      () => ({ push: ['rows', row()] }),
      () => ({ remove: ['rows', 0] }),
      () => ({ insert: ['rows', 0, row()] }),
    ])();
  return { schema, initial: { [flag]: turn(), ...data() }, steps: many(3, 6, step) };
}
