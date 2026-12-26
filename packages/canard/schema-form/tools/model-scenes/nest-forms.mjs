import { createDice } from './dice.mjs';

/**
 * Forms whose rows hold objects and lists, two or three levels deep, each declared by `properties`, hidden by its own
 * condition, or declared only by a fragment, with fragments of its own inside. The inputs bring whole rows, so every
 * level appears at once and its conditions read what the same input wrote.
 * @param {number} seed
 */
export function createNestForm(seed) {
  const { chance, pick, count, many } = createDice(seed * 60317 + 53);
  const number = { type: 'number' };
  const outer = ['/on === 1', '/on !== 1'];
  const plain = () => ({ ...number, ...(chance(0.2) && { default: pick([3, 7]) }) });
  const when = (share) => pick(chance(share) ? ['./k === 1', './k === 1', './k === 2', './k === undefined'] : outer);

  /** An object with a key its conditions read, a value a fragment declares and perhaps a container. */
  const record = (depth) => {
    const properties = { k: chance(0.15) ? { ...number, default: 1 } : number };
    const allOf = [];
    if (chance(0.85)) allOf.push({ controls: { active: when(0.75) }, properties: { v: plain() } });
    if (depth > 0 && chance(depth === 2 ? 1 : 0.6)) {
      const name = pick(['l', 'l', 'o']);
      const inner = name === 'l' ? { type: 'array', items: record(depth - 1) } : record(depth - 1);
      const roll = count(0, 9);
      if (roll < 2) properties[name] = inner;
      else if (roll < 4) properties[name] = { ...inner, controls: { active: when(0.75).replace(/^\.\//, '../') } };
      else if (roll < 8) allOf.push({ controls: { active: when(0.75) }, properties: { [name]: inner } });
      else {
        // Two fragments share the container: each declares it with fragments of its own.
        allOf.push({ controls: { active: when(0.75) }, properties: { [name]: inner } });
        allOf.push({ controls: { active: when(0.4) }, properties: { [name]: name === 'l' ? { type: 'array', items: record(0) } : record(0) } });
      }
    }
    return { type: 'object', properties, ...(allOf.length > 0 && { allOf }) };
  };
  const item = record(2);
  const schema = { type: 'object', properties: { on: number, r: { type: 'array', items: item } } };

  const digit = () => count(0, 2);
  /** A value that fits every branch and holds keys the branches in effect may not declare. */
  const value = (depth) => ({
    ...(chance(0.85) && { k: pick([1, 1, 1, 0, 2]) }),
    ...(chance(0.75) && { v: pick([5, 6]) }),
    ...(depth > 0 && chance(0.85) && { l: many(0, 2, () => value(depth - 1)) }),
    ...(depth > 0 && chance(0.6) && { o: value(depth - 1) }),
    ...(chance(0.1) && { x: 9 }),
  });
  const row = () => value(2);
  const step = () =>
    pick([
      { push: ['r', row()] },
      { push: ['r', row()] },
      { insert: ['r', 0, row()] },
      { set: ['r', many(1, 2, row)] },
      { merge: { r: [row()] } },
      { overwrite: { on: digit(), r: many(0, 2, row) } },
      { set: ['on', digit()] },
      { set: ['on', digit()] },
      { set: [['r', 0, 'k'], digit()] },
      { set: [['r', 0, 'k'], digit()] },
      { set: [['r', 0, 'l', 0, 'k'], digit()] },
      { set: [['r', 0, 'l', 0, 'k'], digit()] },
      { set: [['r', 0, 'o', 'k'], digit()] },
      { push: [['r', 0, 'l'], value(1)] },
      { remove: ['r', 0] },
      { delete: [['r', 0, pick(['l', 'o', 'k'])]] },
    ]);
  return { schema, initial: { ...(chance(0.8) && { on: digit() }), r: many(0, 2, row) }, steps: many(1, 5, step) };
}
