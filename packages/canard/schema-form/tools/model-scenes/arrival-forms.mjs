import { createDice } from './dice.mjs';

/**
 * Forms where an object arrives at a place that held none: nothing, `null`, another type, or a new row. Its fields hide
 * on conditions of their own at one or two levels, and some are declared by a fragment only. The object arrives by a
 * write of itself, of its parent, of the whole form or of one child, and by a default, together with the inputs that
 * switch the conditions or before them.
 * @param {number} seed
 */
export function createArrivalForm(seed) {
  const { chance, pick, count, many } = createDice(seed * 65537 + 59);
  const number = { type: 'number' };
  const plain = (share = 0.2) => ({ ...number, ...(chance(share) && { default: pick([7, 8]) }) });
  const gate = (own) => ({ controls: { active: pick(['/g === 1', '/g === 1', '/g !== 1', ...own]) } });
  const record = (depth) => ({
    type: pick(['object', 'object', ['object', 'null'], ['object', 'null']]),
    ...(chance(0.15) && { default: {} }),
    properties: {
      c: plain(),
      f: { ...plain(), ...gate(['../c === 1', '../c === 1']) },
      ...(depth > 0 && chance(0.6) && { s: { ...record(depth - 1), ...(chance(0.35) && gate(['../c === 1'])) } }),
      ...(depth > 0 && chance(0.25) && { l: { type: 'array', items: chance(0.4) ? plain() : record(0), ...(chance(0.3) && gate([])) } }),
    },
    ...(chance(0.3) && { allOf: [{ controls: { active: pick(['./c === 1', '/g === 1', '/g !== 1']) }, properties: { v: plain(), ...(chance(0.3) && { f: {} }) } }] }),
  });
  const holder = pick(['field', 'field', 'field', 'row', 'fragment']);
  const p = { ...record(2), ...(chance(0.2) && gate([])) };
  const schema = {
    field: { type: 'object', properties: { g: number, h: number, p } },
    row: { type: 'object', properties: { g: number, h: number, p: { type: pick(['array', ['array', 'null']]), items: p } } },
    fragment: { type: 'object', properties: { g: number, h: number }, allOf: [{ controls: { active: '/h !== 1' }, properties: { p } }, ...(chance(0.5) ? [{ controls: { active: '/h === 1' }, properties: { p: plain() } }] : [])] },
  }[holder];
  if (chance(0.25)) schema.properties.q = { ...number, controls: { active: pick(['/p === undefined', '/p !== undefined', '/p/f !== undefined', '/p/c === 1', '/p/v === 6']) } };

  const digit = () => count(0, 1);
  const other = () => pick([null, null, 5, 'a', []]);
  const value = (depth) => ({
    ...(chance(0.6) && { c: digit() }),
    ...(chance(0.75) && { f: count(3, 5) }),
    ...(chance(0.3) && { v: 6 }),
    ...(chance(0.25) && { e: 1 }),
    ...(depth > 0 && chance(0.6) && { s: chance(0.75) ? value(depth - 1) : other() }),
    ...(depth > 0 && chance(0.25) && { l: many(0, 2, () => (chance(0.7) ? value(0) : pick([1, null]))) }),
  });
  const one = (share) => (chance(share) ? value(2) : other());
  const whole = (share) => (holder === 'row' ? (chance(0.85) ? many(0, 2, () => one(share)) : null) : one(share));
  const flags = (share) => ({ ...(chance(share) && { g: digit() }), ...(chance(share) && { h: digit() }) });
  const at = holder === 'row' ? ['p', 0] : ['p'];
  const step = () =>
    pick([
      ...Array(5).fill(() => ({ set: ['g', digit()] })),
      () => ({ set: ['h', digit()] }),
      () => ({ merge: { ...flags(0.4), p: whole(0.85) } }),
      () => ({ merge: { ...flags(0.4), p: whole(0.85) } }),
      () => ({ overwrite: { ...flags(0.7), ...(chance(0.85) && { p: whole(0.85) }) } }),
      () => ({ set: ['p', whole(0.8)] }),
      () => ({ set: [at, one(0.8)] }),
      () => ({ set: [at, other()] }),
      () => ({ set: [[...at, 's'], chance(0.75) ? value(1) : other()] }),
      () => ({ set: [[...at, 'c'], digit()] }),
      () => ({ set: [[...at, 's', 'c'], digit()] }),
      () => ({ delete: [pick([at, ['p'], [...at, 's']])] }),
      ...(holder === 'row' ? [() => ({ push: ['p', one(0.85)] }), () => ({ insert: ['p', 0, one(0.85)] }), () => ({ push: ['p'] }), () => ({ remove: ['p', 0] })] : []),
    ])();
  return { schema, initial: { ...flags(0.7), ...(chance(0.6) && { p: whole(0.5) }) }, steps: many(2, 6, step) };
}
