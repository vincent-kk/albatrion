import { createDice } from './dice.mjs';

/**
 * Forms whose fields accept several scalar types or null, at the root, in objects and in rows: objects and arrays that
 * can be null, fragments that narrow a type list or take null away, and conditions that read such fields.
 * @param {number} seed
 */
export function createTypeForm(seed) {
  const { chance, pick, count, many } = createDice(seed * 65543 + 23);
  const number = { type: 'number' };
  const LISTS = [['number', 'string'], ['string', 'number'], ['number', 'null'], ['string', 'null'], ['number', 'string', 'null'], ['boolean', 'number'], ['string', 'boolean']];
  const NARROW = { number: 1, string: 1, boolean: 1 };
  const FALLBACKS = { number: [7, 0], string: ['d', '3'], boolean: [true] };
  const scalar = () => {
    const type = pick(LISTS);
    return { type, ...(chance(0.3) && { default: pick([...type.flatMap((kind) => FALLBACKS[kind] ?? []), ...(type.includes('null') ? [null] : [])]) }) };
  };
  const nullable = (schema) => (chance(0.7) ? { ...schema, type: [schema.type, 'null'] } : schema);
  const outer = ['/on === 1', '/on === 2', '/on !== 1'];
  const record = () => ({
    type: 'object',
    properties: { a: scalar(), b: { ...number, ...(chance(0.4) && { default: 3 }), ...(chance(0.25) && { controls: { active: pick(['../a !== undefined', '../a === null', ...outer]) } }) } },
    ...(chance(0.3) && { allOf: [{ controls: { active: pick(['./b === 1', './b === undefined', ...outer]) }, properties: { v: { ...number, ...(chance(0.5) && { default: 8 }) } } }] }),
  });
  const body = {
    s: scalar(),
    o: nullable(record()),
    ...(chance(0.6) && { l: nullable({ type: 'array', items: chance(0.5) ? scalar() : { ...number, ...(chance(0.4) && { default: 2 }) } }) }),
    ...(chance(0.6) && { r: nullable({ type: 'array', items: nullable(record()) }) }),
  };
  const names = Object.keys(body);
  /** A declaration that repeats a field with fewer types. */
  const narrow = (name) => {
    const kinds = [body[name].type].flat();
    const rest = kinds.filter((kind) => kind !== 'null');
    return { type: rest.length > 1 && rest[0] in NARROW ? pick([pick(rest), rest]) : rest.length === 1 && kinds.length > 1 && chance(0.3) ? kinds : rest[0] };
  };
  const fragment = () => ({
    controls: { active: pick([...outer, '/m === 1', './m === 0']) },
    properties: Object.fromEntries(names.filter(() => chance(0.45)).map((name) => [name, narrow(name)])),
  });
  const reader = (name) => pick(['/' + name + ' === null', '/' + name + ' === undefined', '/' + name + ' !== undefined', ...(name === 's' ? ['/s === 1', "/s === '1'"] : [])]);
  const readers = Object.fromEntries(
    ['y', 'z'].filter(() => chance(0.5)).map((name) => [name, { ...number, ...(chance(0.4) && { default: 5 }), controls: { active: reader(pick(names)) } }]),
  );
  const schema = {
    type: 'object',
    properties: { on: number, m: number, ...readers, ...body, ...(chance(0.25) && { d: { type: pick(LISTS), controls: { derived: pick(['../m', '../on', '../m + 1']) } } }) },
    ...(chance(0.7) && { allOf: many(1, 2, fragment) }),
  };

  const word = () => pick([0, 1, '1', 'a', '', true, null]);
  const row = () => pick([() => null, () => ({}), () => ({ a: word() }), () => ({ a: word(), b: count(0, 1) }), () => ({ b: 1, v: 4, x: 1 })])();
  const values = { s: word, o: row, l: () => (chance(0.3) ? null : many(0, 3, word)), r: () => (chance(0.3) ? null : many(0, 3, row)) };
  const held = (share) => Object.fromEntries(names.filter(() => chance(share)).map((name) => [name, values[name]()]));
  const lists = names.filter((name) => name === 'l' || name === 'r');
  const step = () => {
    const name = pick(names);
    const list = pick(lists.length > 0 ? lists : ['o']);
    const item = list === 'l' ? word() : row();
    return pick([
      ...Array(3).fill({ set: ['on', count(0, 2)] }),
      { set: ['m', count(0, 1)] },
      { set: ['s', word()] },
      { set: [['o', pick(['a', 'b'])], pick([1, 'a', null])] },
      { merge: { [name]: values[name]() } },
      { delete: [name] },
      { set: ['o', null] },
      ...(lists.length > 0
        ? [{ push: [list, item] }, { push: [list] }, { insert: [list, 0, item] }, { remove: [list, 0] }, { set: [list, many(0, 3, list === 'l' ? word : row)] }, { set: [[list, 0], null] }]
        : []),
      { overwrite: { on: count(0, 2), ...held(0.7) } },
    ]);
  };
  return { schema, initial: { ...(chance(0.8) && { on: count(0, 2) }), ...(chance(0.5) && { m: count(0, 1) }), ...held(0.75) }, steps: many(1, 5, step) };
}
