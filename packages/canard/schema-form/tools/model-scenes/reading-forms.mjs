import { createDice } from './dice.mjs';

/**
 * Forms whose formulas and conditions read addresses that often have no field: names no declaration offers, places a
 * condition hides, names of a fragment and places below a field of another type. Object fields also receive null and
 * numbers, which leave nothing below them.
 * @param {number} seed
 */
export function createReadingForm(seed) {
  const { chance, pick, count, many } = createDice(seed * 65537 + 31);
  const number = { type: 'number' };
  // `m` and `o/m` have no declaration, `p` can be hidden, `w` belongs to a fragment, `s` can show a number.
  const paths = ['../m', '../m', '../p', '../w', '../o/m', '../o/x', '../s/x', '/top'];
  const formula = () => pick([(path) => path + ' + 1', (path) => path + ' * 2', (path) => path])(pick(paths));
  const condition = () => pick(paths) + pick([' === 1', ' !== 1', ' === undefined', ' !== undefined', ' === 3']);
  const own = (rule) => rule.replace(/^\.\.\//, './');
  const inner = {
    type: 'object',
    properties: {
      k: number,
      p: { ...number, controls: { active: '../k === 1' } },
      o: { type: 'object', properties: { x: number }, ...(chance(0.4) && { controls: { active: '../k !== 2' } }) },
      d: { ...number, controls: { derived: formula(), ...(chance(0.25) && { active: condition() }) } },
      ...(chance(0.5) && { e: { ...number, controls: { derived: pick(['../d + 1', formula()]) } } }),
      ...(chance(0.5) && { q: { ...number, ...(chance(0.3) && { default: 7 }), controls: { active: condition() } } }),
    },
    allOf: [
      { controls: { active: './k !== 1' }, properties: { w: number } },
      ...(chance(0.4) ? [{ controls: { active: './k === 2' }, properties: { s: number } }, { controls: { active: './k !== 2' }, properties: { s: { type: 'object', properties: { x: number } } } }] : []),
      ...(chance(0.3) ? [{ controls: { active: own(condition()) }, properties: { f: { ...number, controls: { derived: formula() } } } }] : []),
    ],
  };
  const holder = pick(['root', 'root', 'object', 'row']);
  const schema = {
    root: inner,
    object: { type: 'object', properties: { b: inner } },
    row: { type: 'object', properties: { b: { type: 'array', items: inner } } },
  }[holder];
  const record = () => pick([() => ({ ...(chance(0.7) && { x: count(1, 3) }), ...(chance(0.7) && { m: count(1, 3) }) }), () => null, () => count(1, 3)]);
  const some = (chanceOf) => ({
    ...(chance(chanceOf) && { k: count(1, 3) }),
    ...(chance(chanceOf) && { m: count(1, 3) }),
    ...(chance(chanceOf * 0.6) && { p: count(1, 3) }),
    ...(chance(chanceOf * 0.6) && { w: count(1, 3) }),
    ...(chance(chanceOf * 0.7) && { o: record()() }),
    ...(chance(chanceOf * 0.5) && { s: record()() }),
    ...(chance(0.15) && { d: 9 }),
    ...(chance(0.3) && { q: 5 }),
  });
  const held = (chanceOf) =>
    ({ root: () => some(chanceOf), object: () => ({ b: some(chanceOf) }), row: () => ({ b: many(1, 2, () => some(chanceOf)) }) })[holder]();
  const whole = (chanceOf) => ({ ...(chance(0.6) && { top: count(1, 3) }), ...held(chanceOf) });
  const at = { root: [], object: ['b'], row: ['b', 0] }[holder];
  const step = () =>
    pick([
      () => ({ set: [[...at, 'k'], count(1, 3)] }),
      () => ({ set: [[...at, 'k'], count(1, 3)] }),
      () => ({ merge: whole(0.4) }),
      () => ({ merge: whole(0.4) }),
      () => ({ merge: { top: count(1, 3) } }),
      () => ({ overwrite: whole(0.8) }),
      () => ({ set: [[...at, 'o', 'x'], count(1, 3)] }),
      () => ({ delete: [[...at, pick(['o', 'p', 'k'])]] }),
      ...(holder === 'row' ? [() => ({ insert: ['b', 0, some(0.7)] }), () => ({ remove: ['b', 0] }), () => ({ push: ['b', some(0.7)] })] : []),
    ])();
  return { schema, initial: whole(0.8), steps: many(2, 5, step) };
}
