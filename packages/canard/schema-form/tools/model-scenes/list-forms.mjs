import { createDice } from './dice.mjs';

/**
 * Forms whose arrays have positions no applied declaration offers: `items` that only a fragment declares, an array split
 * over fragments, `prefixItems` without `items` and arrays without either, at the root and inside rows. The inputs edit
 * such arrays while the fragments come and go.
 * @param {number} seed
 */
export function createListForm(seed) {
  const { chance, pick, count, many } = createDice(seed * 49157 + 31);
  const number = { type: 'number' };
  const outer = ['/on === 1', '/on === 2', '/on !== 1'];
  const plain = () => ({ ...number, ...(chance(0.4) && { default: pick([3, 0]) }) });
  const record = () => ({
    type: 'object',
    properties: { p: plain(), h: { ...number, ...(chance(0.5) && { controls: { active: pick(['../p === 1', '../p === undefined', ...outer]) } }) } },
    ...(chance(0.25) && { allOf: [{ controls: { active: pick(['./p === 1', ...outer]) }, properties: { v: plain() } }] }),
  });
  const shape = chance(0.6) ? plain : record;
  /** One declaration of the list: any part may be left out. */
  const declare = (itemsShare, prefixShare) => ({
    type: 'array',
    ...(chance(prefixShare) && { prefixItems: many(1, 2, shape) }),
    ...(chance(itemsShare) && { items: shape() }),
    ...(chance(0.15) && { options: { omitTrailingEmpty: true } }),
  });
  /** A list some of whose positions may be offered by no declaration, with the host its fragments sit in. */
  const split = (conditions) => {
    const isBase = chance(0.6);
    return {
      properties: isBase ? { l: declare(0.2, 0.4) } : {},
      fragments: many(isBase ? 0 : 1, 2, () => ({ controls: { active: pick(conditions) }, properties: { l: declare(0.7, 0.3) } })),
    };
  };
  const root = split(outer);
  const inner = split(['./k === 1', './k === 2', ...outer]);
  const readers = Object.fromEntries(
    ['y', 'z'].filter(() => chance(0.4)).map((name) => [name, { ...plain(), controls: { active: chance(0.12) ? pick(['/l/0 === 1', '/l/1 === 1', '/l/1 === undefined']) : pick(['/l !== undefined', '/l === undefined']) } }]),
  );
  const isNested = chance(0.45);
  const schema = {
    type: 'object',
    properties: {
      on: number,
      ...readers,
      ...root.properties,
      ...(isNested && {
        r: { type: 'array', items: { type: 'object', properties: { k: number, ...inner.properties }, ...(inner.fragments.length > 0 && { allOf: inner.fragments }) } },
      }),
    },
    ...(root.fragments.length > 0 && { allOf: root.fragments }),
  };

  const word = shape === plain ? () => pick([1, 2, 7, null, '1', 'a']) : () => pick([() => ({}), () => ({ p: count(0, 1), h: 4 }), () => ({ h: 5, x: 1 }), () => ({ p: 1, v: 6 }), () => 2, () => null])();
  const list = () => many(0, 4, word);
  const row = () => ({ ...(chance(0.8) && { k: count(0, 2) }), ...(chance(0.8) && { l: list() }) });
  const held = () => ({ ...(chance(0.85) && { l: list() }), ...(isNested && chance(0.85) && { r: many(0, 2, row) }) });
  const step = () => {
    const at = isNested && chance(0.45) ? ['r', 0, 'l'] : ['l'];
    return pick([
      ...Array(5).fill({ set: ['on', count(0, 2)] }),
      ...(isNested ? [...Array(3).fill({ set: [['r', 0, 'k'], count(0, 2)] }), { insert: ['r', 0, row()] }, { remove: ['r', 0] }, { push: ['r', row()] }] : []),
      { push: [at, word()] },
      { push: [at] },
      { insert: [at, count(0, 1), word()] },
      { remove: [at, count(0, 1)] },
      { pop: [at] },
      { set: [at, list()] },
      { delete: [at] },
      { merge: { l: list() } },
      { overwrite: { on: count(0, 2), ...held() } },
      ...(shape === record ? [{ set: [[...at, 0, 'p'], count(0, 2)] }] : [{ set: [[...at, 0], 1] }]),
    ]);
  };
  return { schema, initial: { ...(chance(0.8) && { on: count(0, 2) }), ...held() }, steps: many(1, 6, step) };
}
