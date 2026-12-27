import { createDice } from './dice.mjs';

/**
 * Move a row across declarations or change the declaration around it. A key can travel with a row even when no
 * field takes it. The next input exposes what survived a change of position, a hidden write or a conflict.
 * @param {number} seed - The draw number within the layouts family.
 * @returns A schema, its initial value and an ordered sequence of inputs for the model.
 */
export function createLayoutForm(seed) {
  const dice = createDice(seed * 65537 + 107);
  const { chance, pick, count } = dice;
  const kind = pick(['move', 'move', 'move', 'enter', 'enter', 'conflict', 'hidden', 'switch']);
  const { list, row, gap } = drawRows(dice, kind);
  const number = { type: 'number' };
  const text = { type: 'string' };
  const object = { type: 'object', properties: { tag: number } };
  const insert = { insert: ['place', 0, gap] };
  const remove = { remove: ['place', 0] };

  if (kind === 'move') {
    const tail = chance(0.3) ? [row()] : [];
    const startsWithGap = chance(0.5);
    const place = [...(startsWithGap ? [gap] : []), row(), ...tail];
    return {
      schema: { type: 'object', properties: { place: list } },
      initial: { place },
      steps: startsWithGap ? [remove, insert] : [insert, remove],
    };
  }

  const isDerived = kind === 'enter';
  const flag = isDerived ? 'input' : 'phase';
  const properties = isDerived
    ? { input: number, phase: { ...number, controls: { derived: '../input' } } }
    : { phase: number };
  const fragment = (active, place) => ({ controls: { active }, properties: { place } });
  const schema = (...allOf) => ({ type: 'object', properties, allOf: chance(0.5) ? allOf : allOf.reverse() });
  const set = (phase) => ({ set: [flag, phase] });
  const write = (phase, place) => ({ [pick(['merge', 'overwrite'])]: { [flag]: phase, place } });
  const rows = () => (chance(0.25) ? [gap, row()] : [row()]);

  if (kind === 'hidden') {
    const place = { ...list, controls: { active: '/phase === 1' } };
    return {
      schema: { type: 'object', properties: { ...properties, place } },
      initial: { [flag]: 1, place: rows() },
      steps: [set(0), { merge: { place: rows() } }, set(1), insert, remove],
    };
  }

  if (kind === 'enter') {
    // Overwriting also clears the calculated phase. The row may have to wait a wave for its list.
    const former = pick([{ type: 'array' }, { type: 'array' }, object, number, text]);
    return {
      schema: schema(fragment('/phase === 1', list), fragment('/phase === 2', former)),
      initial: { [flag]: 2, ...(chance(0.35) && { place: [] }) },
      steps: [write(1, rows()), ...(chance(0.35) ? [insert, remove] : []), set(2), set(1)],
    };
  }

  if (kind === 'conflict') {
    const holdsList = chance(0.5);
    const container = holdsList ? list : { type: 'object', properties: { rows: list } };
    const value = () => (holdsList ? rows() : { rows: rows() });
    return {
      schema: schema(fragment('/phase !== 3', container), fragment('/phase === 2', pick([number, text]))),
      initial: { [flag]: 1, place: value() },
      steps: [write(2, value()), set(1), ...(holdsList ? [insert, remove] : [])],
    };
  }

  // Phase zero leaves the address to the containing object while the next input writes its key.
  const isHidden = chance(0.5);
  return {
    schema: schema(
      fragment('/phase === 1', list),
      fragment('/phase === 2', object),
      fragment('/phase === 3', number),
      fragment('/phase === 4', text),
    ),
    initial: { [flag]: isHidden ? 0 : 1, place: rows() },
    steps: [
      ...(isHidden ? [] : [set(0)]),
      { merge: { place: rows() } },
      set(1),
      { merge: { place: rows() } },
      write(2, { tag: count(1, 3) }),
      write(3, count(1, 8)),
      write(4, pick(['b', 'a', '7'])),
    ],
  };
}

/**
 * Draw the row declaration and its data together so the same key can be a field at one position and an own key at
 * another. Only the outer list changes templates. Its inner list has an independent length at each position.
 * @param {ReturnType<typeof createDice>} dice - Draws shared with the input sequence.
 * @param {string} kind - The transition that will expose the row.
 * @returns The list declaration, a row factory and a value to insert before the row.
 */
function drawRows({ chance, pick, count }, kind) {
  const number = { type: 'number' };
  const isMoving = kind === 'move';
  // A key deciding its own declaration can cycle when a type conflict releases it.
  const active = pick([
    './tag !== 1', './tag === undefined', './tag === 1',
    ...(kind === 'conflict' ? ['/phase === 1', '/phase === 1'] : ['./mark === undefined']),
    ...(kind === 'enter' ? ['./tag === 1', './tag === 1'] : []),
  ]);
  const mark = active === './mark === undefined' || chance(0.25) ? number : { ...number, default: count(3, 8) };
  const properties = chance(0.8) ? { tag: number } : {};
  const plain = { type: ['object', 'null'], properties };
  const guarded = { ...plain, allOf: [{ controls: { active }, properties: { mark } }] };
  // Keep a list inside a conflicting object one level deep to stay within the model's time limit.
  const shape = isMoving ? pick(['list', 'list', 'object', 'nested'])
    : kind === 'conflict' ? 'flat' : pick(['flat', 'flat', 'flat', 'list', 'object']);
  const inside = (item) => ({ type: 'array', items: item });
  const wrap = (item) => {
    if (shape === 'flat') return item;
    const group = shape === 'object' ? item
      : shape === 'nested' ? { type: 'object', properties: { rows: inside(item) } }
      : inside(item);
    return { type: ['object', 'null'], properties: { group } };
  };
  const first = wrap(guarded);
  const other = chance(0.5) ? first : wrap(plain);
  const [prefix, rest] = chance(0.5) ? [first, other] : [other, first];
  const hasPrefix = isMoving || chance(0.35);
  const list = {
    type: 'array',
    ...(hasPrefix && { prefixItems: chance(0.3) ? [prefix, rest] : [prefix] }),
    ...(!hasPrefix ? { items: first } : chance(0.75) && { items: rest }),
  };
  const row = () => {
    const data = {
      tag: chance(0.8) ? 1 : 2,
      ...(chance(isMoving ? 0.9 : 0.5) && { mark: count(9, 19) }),
      ...(chance(0.4) && { spare: count(1, 7) }),
    };
    if (shape === 'flat') return data;
    const rows = chance(0.15) ? [null, data] : [data];
    return { group: shape === 'object' ? data : shape === 'nested' ? { rows } : rows };
  };
  const gap = pick([null, {}, {}, ...(shape === 'list' ? [{ group: [] }, { group: [null] }] : [])]);
  return { list, row, gap };
}
