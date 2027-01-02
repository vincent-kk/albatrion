import { createDice } from './dice.mjs';

/**
 * Forms where fragments that never apply together declare the same list with rows of other types. The data suits any of
 * the fragments, the first or a later one, and an input often writes the list together with the number that chooses.
 * @param {number} seed
 */
export function createRowTypeForm(seed) {
  const { chance, pick, count, many } = createDice(seed * 65537 + 23);
  const number = () => ({ type: 'number', ...(chance(0.2) && { default: 9 }) });
  const record = () => ({
    type: 'object',
    properties: { p: { type: 'number' }, ...(chance(0.3) && { q: { ...number(), controls: { active: pick(['../p === 5', '../p !== 5']) } } }) },
    ...(chance(0.8) && {
      allOf: [
        {
          controls: { active: pick(['./p === 5', './p === 6', './p !== 5', './p === undefined', '/m === 1']) },
          properties: { v: { type: 'number', ...(chance(0.4) && { default: 8 }) } },
        },
      ],
    }),
  });
  const kinds = {
    number: { item: number, value: () => count(0, 4) },
    string: { item: () => ({ type: 'string' }), value: () => pick(['a', '7']) },
    boolean: { item: () => ({ type: 'boolean' }), value: () => chance(0.5) },
    list: { item: () => ({ type: 'array', items: { type: 'number' } }), value: () => many(0, 2, () => count(0, 4)) },
    record: {
      item: record,
      value: () => ({
        ...(chance(0.8) && { p: pick([5, 5, 6]) }),
        ...(chance(0.4) && { q: 3 }),
        ...(chance(0.7) && { v: 4 }),
        ...(chance(0.2) && { x: 1 }),
      }),
    },
  };
  const plain = pick(['number', 'number', 'string', 'boolean', 'list']);
  const order = pick([[plain, 'record'], ['record', plain], [plain, 'record', 'record'], ['record', 'record']]);
  const allOf = order.map((kind, index) => ({
    controls: { active: '/on === ' + (index + 1) },
    properties: { c: { type: 'array', items: kinds[kind].item() } },
  }));
  const holder = pick(['root', 'root', 'object', 'row']);
  const root = { on: { type: 'number' }, m: { type: 'number' } };
  const inner = { type: 'object', properties: {}, allOf };
  const schema = {
    root: { type: 'object', properties: root, allOf },
    object: { type: 'object', properties: { ...root, b: inner } },
    row: { type: 'object', properties: { ...root, b: { type: 'array', items: inner } } },
  }[holder];

  /** A list that suits the fragment chosen by `on`, or now and then another one. */
  const list = (on) => many(0, 3, kinds[chance(0.85) ? order[on - 1] : pick(order)].value);
  const held = (on) => {
    const own = () => ({ ...(chance(0.9) && { c: list(on) }) });
    return { root: own, object: () => ({ b: own() }), row: () => ({ b: many(1, 2, own) }) }[holder]();
  };
  const chosen = () => count(1, order.length);
  const whole = () => {
    const on = chosen();
    return { on, ...(chance(0.3) && { m: count(0, 1) }), ...held(on) };
  };
  const at = { root: ['c'], object: ['b', 'c'], row: ['b', 0, 'c'] }[holder];
  const initial = pick([whole, whole, whole, () => ({ on: 0 }), () => ({})])();
  const step = () =>
    pick([
      () => ({ set: ['on', chosen()] }),
      () => ({ set: ['on', chosen()] }),
      () => ({ merge: whole() }),
      () => ({ merge: whole() }),
      () => ({ overwrite: whole() }),
      () => ({ overwrite: whole() }),
      () => ({ merge: held(chosen()) }),
      () => ({ set: ['m', count(0, 1)] }),
      () => ({ push: [at, kinds[pick(order)].value()] }),
      () => ({ insert: [at, 0, kinds[pick(order)].value()] }),
      () => ({ remove: [at, 0] }),
      () => ({ set: [[...at, 0, 'p'], pick([5, 6])] }),
    ])();
  return { schema, initial, steps: many(1, 4, step) };
}
