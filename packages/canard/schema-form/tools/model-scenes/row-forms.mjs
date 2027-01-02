import { createDice } from './dice.mjs';

const number = { type: 'number' };

/**
 * Forms of rows within rows, some at declared `prefixItems` positions, whose fields and inner arrays depend on the row,
 * and inputs that add, move, replace and remove them.
 * @param {number} seed
 */
export function createRowForm(seed) {
  const { chance, pick, count, many } = createDice(seed * 7919 + 29);
  const outer = ['../m === 1', '../m !== 1', '/on === 1', '/on !== 1', '../v === undefined'];
  const inner = ['./m === 1', './m !== 1', './v === 3', './v === undefined', '/on === 1', './m === 2'];
  const fragment = (properties) => ({ controls: { active: pick(inner) }, properties });
  const fallback = (value) => chance(0.3) && { default: value };
  const record = (depth) => {
    const properties = { m: { ...number, ...fallback(1) }, v: { ...number, ...fallback(3) } };
    if (chance(0.35)) properties.v.controls = { active: pick(['../m === 1', '../m !== 1', '/on === 1']) };
    if (chance(0.25)) properties.d = { ...number, controls: { derived: pick(['../m', '../v', '../m + 1']) } };
    if (depth < 2 && chance(0.45)) properties.sub = list(depth + 1);
    if (depth < 2 && chance(0.25)) properties.o = { ...record(2), ...(chance(0.6) && { controls: { active: pick(outer) } }) };
    const allOf = [
      ...(chance(0.6) ? [fragment({ w: { ...number, ...fallback(2) } })] : []),
      ...(chance(0.2) ? [fragment({ z: { type: 'object', properties: { y: number } } })] : []),
      ...(chance(0.2) ? [fragment({ [pick(['m', 'v'])]: { controls: { active: pick(outer) } } })] : []),
    ];
    return { type: 'object', properties, ...(allOf.length > 0 && { allOf }) };
  };
  const list = (depth) => ({
    type: 'array',
    items: record(depth),
    ...(chance(0.25) && { prefixItems: [record(2)] }),
    ...(chance(0.25) && { controls: { active: depth === 0 ? '/on === 1' : pick(outer) } }),
  });
  const rows = list(0);
  const schema = { type: 'object', properties: { on: number, rows } };

  const valueOf = (declared, share) => {
    const all = Object.assign({}, ...(declared.allOf ?? []).map(({ properties }) => properties), declared.properties);
    const entries = Object.entries(all).filter(() => chance(share));
    return {
      ...Object.fromEntries(entries.map(([name, field]) => [name, field.type === 'array' ? rowsOf(field, share) : field.type === 'object' ? valueOf(field, share) : count(0, 3)])),
      ...(chance(0.08) && { extra: count(0, 3) }),
    };
  };
  const rowsOf = ({ items, prefixItems }, share) => many(0, 3, (_, index) => valueOf((index === 0 && prefixItems?.[0]) || items, share));
  const step = () => {
    if (chance(0.2)) return { set: ['on', count(0, 2)] };
    if (chance(0.12)) return { [pick(['merge', 'overwrite'])]: { ...(chance(0.5) && { on: count(0, 2) }), rows: rowsOf(rows, 0.5) } };
    const { sub } = rows.items.properties;
    const [at, target] = sub && chance(0.35) ? [['rows', count(0, 2), 'sub'], sub] : ['rows', rows];
    const row = [...[at].flat(), count(0, 2)];
    return pick([
      () => ({ set: [[...row, pick(['m', 'v', 'w'])], count(0, 3)] }),
      () => ({ set: [[...row, pick(['m', 'v', 'w'])], count(0, 3)] }),
      () => ({ delete: [[...row, pick(['m', 'v'])]] }),
      () => ({ delete: [row] }),
      () => ({ push: [at, valueOf(target.items, 0.7)] }),
      () => ({ push: [at] }),
      () => ({ insert: [at, count(0, 2), valueOf(target.items, 0.7)] }),
      () => ({ insert: [at, count(0, 2)] }),
      () => ({ remove: [at, count(0, 2)] }),
      () => ({ pop: [at] }),
      () => ({ set: [at, rowsOf(target, 0.7)] }),
    ])();
  };
  return { schema, initial: { ...(chance(0.7) && { on: count(0, 2) }), ...(chance(0.8) && { rows: rowsOf(rows, 0.6) }) }, steps: many(1, 5, step) };
}
