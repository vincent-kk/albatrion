import { createDice } from './dice.mjs';

/**
 * Forms whose object, list or row turns between a branch and a terminal, by the input or by a formula while the form
 * settles. Children below them hide on a condition of their own, take defaults, and carry formulas. Inputs replace the
 * containers with objects, with other types and with nothing in both states.
 * @param {number} seed
 */
export function createTerminalForm(seed) {
  const { chance, pick, count, many } = createDice(seed * 65537 + 53);
  const number = { type: 'number' };
  const plain = (share = 0.25) => ({ ...number, ...(chance(share) && { default: pick([7, 8]) }) });
  const gate = (own) => ({ controls: { active: pick(['/g === 1', '/g === 1', '/g !== 1', ...own]) } });
  const formula = () => ({ controls: { derived: pick(['/on', '/on + 1', '/x']) } });
  const inner = () => ({
    type: pick(['object', 'object', ['object', 'null']]),
    ...(chance(0.35) && { default: {} }),
    properties: { c: { ...plain(), ...(chance(0.2) && formula()) }, f: { ...plain(), ...gate(['../c === 1']) } },
    ...(chance(0.25) && { allOf: [{ controls: { active: pick(['./c === 1', '/g === 1']) }, properties: { v: plain() } }] }),
  });
  const hasList = chance(0.6);
  const hasObject = !hasList || chance(0.6);
  const properties = {
    on: number,
    m: { ...number, ...(chance(0.35) && { controls: { derived: '../on' } }) },
    g: number,
    x: { ...number, ...(chance(0.35) && { controls: { derived: '../m' } }) },
  };
  if (hasObject)
    properties.p = {
      type: pick(['object', 'object', 'object', ['object', 'null'], ['object', 'number']]),
      properties: {
        c: { ...plain(), ...(chance(0.25) && formula()) },
        f: { ...plain(), ...gate(['../c === 1']), ...(chance(0.1) && formula()) },
        ...(chance(0.55) && { s: inner() }),
      },
      ...(chance(0.15) && gate([])),
    };
  if (hasList)
    properties.r = {
      type: 'array',
      items: pick([
        () => plain(),
        () => ({ type: 'object', properties: { x: { ...plain(), ...gate(['../y === 1']) }, y: { ...plain(), ...(chance(0.2) && formula()) } } }),
        () => ({ type: 'object', properties: { x: { ...plain(), ...gate([]) }, ...(chance(0.6) && { s: inner() }) } }),
      ])(),
      ...(chance(0.15) && gate([])),
    };
  const closed = { options: { terminal: true } };
  const isWithRows = hasList && properties.r.items.type === 'object';
  const closings = [
    ...(hasObject ? [{ p: closed }, { p: closed }] : []),
    ...(properties.p?.properties.s ? [{ p: { properties: { s: closed } } }] : []),
    ...(hasList ? [{ r: closed }, { r: closed }] : []),
    ...(isWithRows ? [{ r: { items: closed } }] : []),
    ...(properties.r?.items.properties?.s ? [{ r: { items: { properties: { s: closed } } } }] : []),
    ...(hasList && hasObject ? [{ p: closed, r: closed }] : []),
  ];
  const conditions = ['/m === 1', '/m === 1', '/m !== 1', '/m === 2'];
  const fragments = many(1, 2, () => {
    const properties = pick(closings);
    // Closed only while one observation has changed and the next has not, so the container opens again before the end.
    return chance(0.3)
      ? { controls: { active: '/m === 1' }, allOf: [{ controls: { active: pick(['/x !== 1', '/g === 1']) }, properties }] }
      : { controls: { active: pick(conditions) }, properties };
  });
  if (hasObject && chance(0.1)) Object.assign(properties.p, closed);
  const schema = { type: 'object', properties, allOf: fragments };

  const digit = () => count(0, 2);
  const innerValue = () => ({ ...(chance(0.7) && { c: digit() }), ...(chance(0.7) && { f: count(3, 5) }), ...(chance(0.2) && { v: 6 }), ...(chance(0.2) && { e: 1 }) });
  const other = () => pick([5, 5, null, 'a']);
  const objectValue = () => ({
    ...(chance(0.7) && { c: digit() }),
    ...(chance(0.65) && { f: count(3, 5) }),
    ...(properties.p?.properties.s && chance(0.7) && { s: chance(0.7) ? innerValue() : other() }),
    ...(chance(0.25) && { e: 1 }),
  });
  const rowValue = () =>
    !isWithRows
      ? count(0, 3)
      : chance(0.1)
        ? other()
        : { ...(chance(0.7) && { x: count(3, 5) }), ...(chance(0.6) && { y: digit() }), ...(properties.r.items.properties.s && chance(0.7) && { s: chance(0.75) ? innerValue() : other() }), ...(chance(0.2) && { e: 1 }) };
  const place = {
    ...(hasObject && { p: () => (chance(0.85) ? objectValue() : other()) }),
    ...(hasList && { r: () => (chance(0.9) ? many(0, 2, rowValue) : other()) }),
  };
  const held = (share) => Object.fromEntries(Object.entries(place).filter(() => chance(share)).map(([name, value]) => [name, value()]));
  const flags = (share) => ({ ...(chance(share) && { on: digit() }), ...(chance(share) && { m: digit() }), ...(chance(share) && { g: digit() }), ...(chance(share / 2) && { x: digit() }) });
  const step = () =>
    pick([
      ...Array(4).fill(() => ({ set: ['m', count(0, 1)] })),
      ...Array(3).fill(() => ({ set: ['g', count(0, 1)] })),
      () => ({ set: ['on', digit()] }),
      () => ({ set: ['on', digit()] }),
      () => ({ merge: { ...flags(0.4), ...held(0.7) } }),
      () => ({ merge: held(0.8) }),
      () => ({ overwrite: { ...flags(0.7), ...held(0.8) } }),
      ...(hasObject
        ? [
            () => ({ set: ['p', place.p()] }),
            () => ({ set: [['p', pick(['c', 'f'])], count(1, 3)] }),
            () => ({ set: [['p', 's'], chance(0.7) ? innerValue() : other()] }),
            () => ({ set: [['p', 's', pick(['c', 'f'])], count(1, 3)] }),
            () => ({ merge: { p: { s: chance(0.5) ? innerValue() : other() } } }),
            () => ({ delete: [pick(['p', ['p', 's'], ['p', 'c']])] }),
          ]
        : []),
      ...(hasList
        ? [
            () => ({ set: ['r', place.r()] }),
            () => ({ set: [['r', 0], rowValue()] }),
            () => ({ push: ['r', rowValue()] }),
            () => ({ insert: ['r', 0, rowValue()] }),
            () => ({ remove: ['r', 0] }),
            () => ({ delete: [pick(['r', ['r', 0]])] }),
          ]
        : []),
    ])();
  return { schema, initial: { ...flags(0.7), ...held(0.85) }, steps: many(2, 6, step) };
}
