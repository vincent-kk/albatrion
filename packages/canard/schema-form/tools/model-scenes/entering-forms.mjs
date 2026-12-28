import { isArray } from '@winglet/common-utils/filter';

import { createDice } from './dice.mjs';

const number = { type: 'number' };

/**
 * A fragment offers a list and fields with defaults in one input. Row conditions read those fields as the rows enter.
 * @param {number} seed
 */
export function createEnteringForm(seed) {
  const { chance, pick, many } = createDice(seed * 65537 + 101);
  const fragment = (active, properties) => ({ controls: { active }, properties });
  const list = (items) => ({ type: 'array', items });

  const outerFields = () => {
    const fields = {};
    for (const name of ['x', 'y']) {
      if (!chance(0.7)) continue;
      const fallback = chance(0.6) && { default: pick([1, 2]) };
      const controls = {
        ...(chance(0.25) && { active: pick(['/on === 1', '/z !== 2']) }),
        ...(chance(0.2) && { derived: pick(['../on + 1', '../z + 1']) }),
      };
      fields[name] = { ...number, ...fallback, ...(Object.keys(controls).length && { controls }) };
    }
    return fields;
  };
  const condition = () =>
    pick([
      '/x === undefined', '/x !== undefined', '/y === 1', '/y !== 1', './t === undefined',
      './t !== undefined', './t === 1', '/on === 1', '/z === 1', './g === undefined',
    ]);
  const row = (depth = 0) => {
    const properties = {};
    if (chance(0.7)) properties.t = chance(0.3) ? { ...number, default: 1 } : number;
    if (chance(0.4))
      properties.u = { ...number, controls: pick([{ active: condition().replace(/^\.\//, '../') }, { derived: pick(['/x + 1', '../t + 1']) }]) };
    if (depth < 1 && chance(0.25)) properties.n = list(chance(0.5) ? number : row(depth + 1));
    const allOf = many(1, 3, (_, index) => {
      const fields = {};
      if (chance(0.6)) fields.g = { type: 'string', default: `g${index}` };
      if (chance(0.6)) fields.v = chance(0.3) ? { ...number, default: 5 } : number;
      return fragment(condition(), Object.keys(fields).length > 0 ? fields : { w: number });
    });
    return { type: 'object', properties, allOf };
  };
  const rowValue = () => {
    const value = {};
    for (const name of ['t', 'v', 'g', 'w', 'u']) if (chance(0.45)) value[name] = name === 'g' ? 'q' : pick([1, 2, 4]);
    if (chance(0.2)) value.n = [pick([1, { t: 1 }])];
    return value;
  };
  const rows = () => many(1, 2, () => (chance(0.08) ? pick([null, 3]) : rowValue()));
  /** Places a list takes, each with the value an input writes there. */
  const places = [
    (items) => [list(items), rows],
    (items) => [{ type: 'object', properties: { k: list(items) } }, () => ({ k: rows() })],
    (items) => [list(list(items)), () => [rows()]],
  ];
  /** What the place showed before the list, each with a value it takes. */
  const formers = [
    [number, 3], [number, 3], [{ type: 'string' }, 's'], [{ type: 'object', properties: { k: number } }, { k: 3 }],
    [list(number), [3]], [undefined, undefined],
  ];

  const wrap = pick(places);
  const items = row();
  const [place, written] = wrap(items);
  const [former, formerValue] = pick(formers);
  const hidden = chance(0.6) && {
    M: {
      ...list({ type: 'object', properties: { p: number } }),
      ...(chance(0.4) && { controls: { active: pick(['/x !== undefined', '/on === 1', '/z !== 1']) } }),
    },
  };
  const schema = {
    type: 'object',
    properties: { on: number, z: number },
    allOf: [
      fragment('/on === 1', { d: place, ...outerFields(), ...hidden }),
      ...(former ? [fragment('/on === 2', { d: former })] : []),
    ],
  };
  const held = formerValue === undefined ? {} : { d: formerValue };
  const initial = pick([{}, { on: 2 }, { on: 2, ...held }, { on: 2, ...held }, { on: 1, d: written() }, { on: 2, d: written() }]);
  if (chance(0.3)) initial.z = pick([1, 2]);
  const merge = () => {
    const value = {};
    if (chance(0.85)) value.on = pick([1, 1, 1, 2]);
    if (chance(0.8)) value.d = written();
    if (hidden && chance(0.6)) value.M = [{ p: 1 }];
    if (chance(0.2)) value.x = pick([1, 2]);
    if (chance(0.2)) value.z = pick([1, 2]);
    return { merge: Object.keys(value).length > 0 ? value : { on: 1 } };
  };
  const steps = [merge()];
  if (chance(0.6)) steps.push(merge());
  if (chance(0.3)) steps.push({ set: ['on', pick([1, 2])] });
  // Keep transitions that expose a list supplied while the other type held it.
  if (initial.on !== 1 && !isArray(initial.d) && chance(0.95)) {
    const outer = pick(['x', 'y']);
    const properties = schema.allOf[0].properties;
    properties[outer] = { ...number, ...properties[outer], default: pick([1, 2]) };
    items.allOf.push(fragment('/' + outer + ' === 1', { seen: { ...number, default: 1 } }));
    steps.unshift({ merge: { on: 1, d: written() } });
  }
  return { schema, initial, steps };
}
