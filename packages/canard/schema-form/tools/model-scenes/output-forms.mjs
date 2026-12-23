import { createDice } from './dice.mjs';

/**
 * Forms whose fields, objects and arrays are often empty and state `omitEmpty` or `omitTrailingEmpty` themselves and in
 * fragments that come and go, with conditions that read what the output shows of them, in the root and in rows. A
 * condition can depend on the option its own fragment states.
 * @param {number} seed
 */
export function createOutputForm(seed) {
  const { chance, pick, count, many } = createDice(seed * 65539 + 17);
  const number = { type: 'number' };
  const text = () => ({ type: 'string', ...(chance(0.2) && { default: pick(['', 'd']) }) });
  /** Give a declaration output options of its own. */
  const withOptions = (schema, share) => {
    const options = {
      ...(chance(share) && { omitEmpty: chance(0.5) }),
      ...(chance(schema.type === 'array' ? share : share / 6) && { omitTrailingEmpty: chance(0.7) }),
    };
    return Object.keys(options).length > 0 ? { ...schema, options } : schema;
  };
  const record = () => ({
    type: 'object',
    properties: { s: withOptions(text(), 0.3), ...(chance(0.4) && { n: number }) },
    ...(chance(0.3) && { allOf: [fragment(['s'], ['./n === 1', '/on === 1', './s !== undefined', './s === undefined'])] }),
  });
  /** Declarations that only state options of fields declared elsewhere. */
  const fragment = (names, conditions) => ({
    ...(chance(0.9) && { controls: { active: pick(conditions) } }),
    properties: Object.fromEntries(
      names.filter(() => chance(0.6)).map((name) => [
        name,
        { options: name === 'l' || name === 'r' ? { [pick(['omitEmpty', 'omitTrailingEmpty', 'omitTrailingEmpty'])]: chance(0.6) } : { omitEmpty: chance(0.4) } },
      ]),
    ),
  });
  const list = (items) => withOptions({ type: 'array', items: withOptions(items, 0.25) }, 0.3);
  const body = {
    s: withOptions(text(), 0.3),
    o: withOptions(record(), 0.3),
    l: list(text()),
    ...(chance(0.7) && { r: list(record()) }),
  };
  // A list read by position states its options itself: the engine does not serve one whose options depend on a condition.
  const isReadByPosition = chance(0.25);
  const names = Object.keys(body).filter((name) => name !== 'l' || !isReadByPosition);
  const isNested = chance(0.3);
  const up = isNested ? '../' : './';
  const at = isNested ? '/b/' : '/';
  // A condition may read the very field whose output the fragment changes.
  const ownReads = [...names, 'o/s'].map((name) => (chance(0.5) ? at : './') + name + pick([' === undefined', ' !== undefined']));
  const allOf = many(1, 3, () => fragment(names, ['/on === 1', '/on === 2', '/on !== 1', '/m === 1', up + (isNested ? 'on' : 'm') + ' === 1', ...ownReads]));
  const watched = [...names, 'o/s'].map((name) => at + name);
  const readers = Object.fromEntries(
    ['y', 'z'].filter(() => chance(0.6)).map((name) => [
      name,
      { ...number, ...(chance(0.3) && { default: 7 }), controls: { active: pick([...watched, ...(isNested ? ['/b'] : [])]) + pick([' === undefined', ' !== undefined']) } },
    ]),
  );
  if (isReadByPosition)
    readers.w = { ...number, default: 4, controls: { active: at + 'l/' + count(0, 1) + pick([" === ''", ' === undefined', ' !== undefined']) } };
  const root = { on: number, m: number, ...readers };
  const schema = isNested
    ? { type: 'object', properties: { ...root, b: { type: 'object', properties: body, allOf } } }
    : { type: 'object', properties: { ...root, ...body }, allOf };

  const word = () => pick(['', '', 'a', null]);
  const row = () => pick([() => ({}), () => ({ s: word() }), () => ({ s: word(), n: count(0, 1) }), () => null])();
  const contents = (share) => ({
    ...(chance(share) && { s: word() }),
    ...(chance(share) && { o: row() ?? {} }),
    ...(chance(share) && { l: many(0, 3, word) }),
    ...(body.r && chance(share) && { r: many(0, 3, row) }),
  });
  const held = (share) => (isNested ? { b: contents(share) } : contents(share));
  const base = isNested ? ['b'] : [];
  const lists = body.r ? ['l', 'r'] : ['l'];
  const step = () => {
    const name = pick(lists);
    const value = name === 'l' ? word() : row();
    return pick([
      ...Array(4).fill({ set: ['on', count(0, 2)] }),
      { set: ['m', count(0, 1)] },
      { set: [[...base, 's'], pick(['', 'a'])] },
      { set: [[...base, 'o', pick(['s', 's', 'n'])], pick(['', 'a', 1])] },
      { set: [[...base, name], many(0, 3, name === 'l' ? word : row)] },
      { push: [[...base, name], value] },
      { pop: [[...base, name]] },
      { remove: [[...base, name], 0] },
      { delete: [[...base, pick(Object.keys(body))]] },
      { merge: held(0.4) },
      { overwrite: { on: count(0, 2), ...held(0.7) } },
    ]);
  };
  return {
    schema,
    initial: { ...(chance(0.8) && { on: count(0, 2) }), ...(chance(0.4) && { m: count(0, 1) }), ...(chance(0.7) && { y: 1, z: 2 }), ...held(0.8) },
    steps: many(1, 5, step),
  };
}
