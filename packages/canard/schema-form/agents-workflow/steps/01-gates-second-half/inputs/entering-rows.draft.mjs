// Draft for step 01: random forms whose rows read a field that appears with a default in the same input. Write one form a
// line and ask the model for the answers as the other families do. SEED and COUNT come from the environment.
let state = Number(process.env.SEED ?? 1);
const number = { type: 'number' };
const random = () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = (values) => values[Math.floor(random() * values.length)];
const chance = (rate) => random() < rate;
const fragment = (active, properties) => ({ controls: { active }, properties });
const list = (items) => ({ type: 'array', items });

const outerFields = () => {
  const fields = {};
  for (const name of ['x', 'y']) {
    if (!chance(0.7)) continue;
    fields[name] = {
      ...number,
      ...(chance(0.6) && { default: pick([1, 2]) }),
      ...(chance(0.25) && { controls: { active: pick(['/on === 1', '/z !== 2']) } }),
      ...(chance(0.2) && { controls: { derived: pick(['../on + 1', '../z + 1']) } }),
    };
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
    properties.u = { ...number, controls: pick([{ active: condition() }, { derived: pick(['/x + 1', '../t + 1']) }]) };
  if (depth < 1 && chance(0.25)) properties.n = list(chance(0.5) ? number : row(depth + 1));
  const allOf = Array.from({ length: 1 + Math.floor(random() * 3) }, (_, index) => {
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
const rows = () => Array.from({ length: 1 + Math.floor(random() * 2) }, () => (chance(0.08) ? pick([null, 3]) : rowValue()));
/** Places a list takes, each with the value an input writes there. */
const PLACES = [
  (items) => [list(items), rows],
  (items) => [{ type: 'object', properties: { k: list(items) } }, () => ({ k: rows() })],
  (items) => [list(list(items)), () => [rows()]],
];
/** What the place showed before the list, each with a value it takes. */
const FORMERS = [
  [number, 3], [number, 3], [{ type: 'string' }, 's'], [{ type: 'object', properties: { k: number } }, { k: 3 }],
  [list(number), [3]], [undefined, undefined],
];

const form = (index) => {
  const [place, written] = pick(PLACES)(row());
  const [former, formerValue] = pick(FORMERS);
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
  return { name: `enteringRows ${index}`, schema, initial, steps };
};
for (let index = 0; index < Number(process.env.COUNT ?? 200); index++) console.log(JSON.stringify(form(index)));
