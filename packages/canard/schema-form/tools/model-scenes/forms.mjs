/**
 * Random forms for the Lean model. Everything here stays inside what `Answers.lean` accepts: natural numbers,
 * the expression shapes it lists, and scalar or empty container defaults.
 * Property order, conditions, writes and row edits vary; a seed always gives the same forms.
 */

/** @param {number} seed */
export function createRandom(seed) {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

const LEAF_VALUES = { number: [0, 1, 2, 5], string: ['', 'a', 'b'], boolean: [true, false] };
const LEAF_TYPES = ['number', 'number', 'string', 'string', 'boolean', ['number', 'null'], ['string', 'null'], ['number', 'string']];
/** Values a leaf converts or refuses, depending on its type. */
const STRANGE = [null, 'zz', 3, 1, true, '7', '07', 'true'];

/** @param {number} seed One form with its inputs. */
export function createForm(seed) {
  const random = createRandom(seed * 7919 + 17);
  const chance = (share) => random() < share;
  const pick = (list) => list[Math.floor(random() * list.length)];
  const count = (from, to) => from + Math.floor(random() * (to - from + 1));

  /** A condition on a field of the root, spelled from `depth` levels below it or from the root. */
  const condition = (depth) => {
    const name = pick(['on', 'on', 'mode', 's']);
    const path = chance(0.5) ? '/' + name : (depth === 0 ? './' : '../'.repeat(depth)) + name;
    const literal = name === 's' ? pick(["''", "'a'", 'undefined']) : pick(['0', '1', '1', 'undefined']);
    return path + (chance(0.85) ? ' === ' : ' !== ') + literal;
  };
  const kindsOf = ({ type }) => [type].flat().filter((kind) => kind !== 'null');
  const valueOf = (schema) =>
    chance(0.08) ? pick(STRANGE) : pick(LEAF_VALUES[pick(kindsOf(schema))]);
  const leaf = (depth, { active = 0.3, fallback = 0.35 } = {}) => {
    const schema = { type: pick(LEAF_TYPES) };
    if (chance(fallback)) schema.default = pick(LEAF_VALUES[pick(kindsOf(schema))]);
    const controls = chance(active) ? { active: condition(depth) } : undefined;
    return {
      ...schema,
      ...(controls && { controls }),
      ...(chance(0.12) && { options: { omitEmpty: chance(0.5) } }),
    };
  };
  /** Declarations a guard adds to an object: some repeat a property, some exist only here. */
  const fragment = (properties, depth, guard) => {
    const names = [...Object.keys(properties), 'extra'].filter(() => chance(0.4));
    const own = Object.fromEntries(
      names.map((name) => {
        const base = properties[name];
        return [
          name,
          {
            ...(base ? {} : { type: pick(['number', 'string']) }),
            ...(chance(0.4) && { default: pick(base ? LEAF_VALUES[pick(kindsOf(base))] ?? [5] : [5]) }),
            ...(chance(0.25) && { controls: { active: condition(depth + 1) } }),
          },
        ];
      }),
    );
    return { ...(guard && { controls: { active: guard } }), properties: own };
  };

  const properties = { on: { type: 'number' }, mode: { type: 'number' }, s: { type: 'string' }, x: { type: 'number' } };
  if (chance(0.15)) properties.on.default = 1;
  if (chance(0.2)) properties.on.controls = { derived: '../x' };
  properties.p = leaf(1);
  if (chance(0.7)) properties.q = leaf(1);
  if (chance(0.35))
    properties.d = {
      type: 'number',
      ...(chance(0.3) && { default: 7 }),
      controls: {
        derived: pick(['../x', '../x + 1', '/x * 2', '../on', '../mode + 3']),
        ...(chance(0.3) && { active: condition(1) }),
      },
    };
  if (chance(0.6)) {
    const inner = { a: leaf(2), b: leaf(2, { active: 0.15 }) };
    if (chance(0.35)) inner.deep = { type: 'object', properties: { c: leaf(3) } };
    properties.o = { type: 'object', properties: inner };
    if (chance(0.2)) properties.o.controls = { active: condition(1) };
    if (chance(0.25)) properties.o.allOf = [fragment({ a: inner.a, b: inner.b }, 1, condition(0).replace(/^\.\//, '../'))];
    if (chance(0.1)) properties.o.options = { omitEmpty: chance(0.5) };
  }
  const rowKind = pick(['none', 'leaf', 'object', 'object', 'object', 'tuple', 'list']);
  if (rowKind !== 'none') {
    const cells = { name: { type: 'string', ...(chance(0.3) && { default: 'n' }) }, age: { type: 'number', ...(chance(0.3) && { default: 7 }) } };
    if (chance(0.4)) cells.age.controls = { active: pick(["../name === 'a'", '../name === undefined', '/on === 1']) };
    else if (chance(0.3)) cells.sum = { type: 'number', controls: { derived: '../age + 1' } };
    const record = { type: chance(0.15) ? ['object', 'null'] : 'object', properties: cells };
    if (chance(0.45)) record.allOf = [fragment(cells, 0, pick(["./name === 'a'", './name === undefined', './age === undefined', '/on === 1']))];
    // Rows of rows: the inner guard reads the inner row, and only the fragment declares `v`.
    if (chance(0.35)) {
      const entry = { type: 'object', properties: { k: { type: 'number', ...(chance(0.2) && { default: 1 }) } } };
      if (chance(0.8)) entry.allOf = [{ controls: { active: pick(['./k === 1', './k === 1', './k === undefined', '/on === 1']) }, properties: { v: { type: 'number', ...(chance(0.2) && { default: 5 }) } } }];
      cells.list = { type: 'array', items: entry };
    }
    const item = rowKind === 'leaf' ? leaf(2, { active: 0.1 }) : rowKind === 'list' ? { type: 'array', items: { type: 'string' } } : record;
    if (chance(0.12)) item.options = { omitEmpty: chance(0.7) };
    properties.rows = { type: 'array', items: item };
    if (rowKind === 'tuple')
      properties.rows = { type: 'array', prefixItems: [leaf(2, { active: 0 }), record], ...(chance(0.6) && { items: leaf(2, { active: 0 }) }) };
    if (chance(0.2)) properties.rows.controls = { active: condition(1) };
    if (chance(0.2)) properties.rows.options = { omitTrailingEmpty: true };
  }
  const schema = { type: 'object', properties };
  if (chance(0.3)) schema.allOf = Array.from({ length: count(1, 2) }, () => fragment({ p: properties.p }, 0, chance(0.75) && condition(0)));
  if (chance(0.12) && properties.q) {
    schema.$defs = { shared: properties.q };
    properties.q = { $ref: '#/$defs/shared', ...(chance(0.4) && { default: pick(LEAF_VALUES[pick(kindsOf(schema.$defs.shared))]) }) };
  }

  const form = { schema };
  const { items, prefixItems } = properties.rows ?? {};
  const isNested = (prefixItems?.[1] ?? items)?.properties?.list !== undefined;
  if (chance(0.3)) {
    const targets = ['/p', '/on', '/mode', ...(properties.q ? ['../q'] : []), ...(properties.o ? ['/o/a', '../o/b'] : [])];
    const write = () =>
      Object.fromEntries(
        Array.from({ length: count(1, 2) }, () => [pick(targets), pick([1, 4, 'a', { add: 1 }, { clear: 1 }])]),
      );
    const rows = [{ when: pick([1, 1, 2]), write: write() }];
    if (chance(0.3)) rows.push({ write: write() });
    form.inject = { ['#/properties/' + pick(['x', 'mode'])]: rows };
  }

  const entryOf = () => (chance(0.05) ? pick([null, 3]) : { ...(chance(0.7) && { k: pick([0, 1, 1]) }), ...(chance(0.7) && { v: pick([3, 4]) }) });
  const cellsOf = () => ({
    ...(chance(0.6) && { name: pick(['', 'a', 'b']) }),
    ...(chance(0.6) && { age: pick([0, 3]) }),
    ...(chance(0.3) && { extra: pick([1, 'a']) }),
    ...(chance(0.1) && { note: 1 }),
    ...(isNested && chance(0.7) && { list: Array.from({ length: count(0, 2) }, entryOf) }),
  });
  const rowValue = (index = 0) => {
    if (chance(0.08)) return pick([null, 'zz', 3]);
    if (rowKind === 'tuple') return index === 1 ? cellsOf() : valueOf(prefixItems[0]);
    return rowKind === 'leaf' ? valueOf(items) : rowKind === 'list' ? pick([[], [''], ['a']]) : cellsOf();
  };
  const objectValue = () => ({
    ...(chance(0.5) && { a: pick([1, 'a', '']) }),
    ...(chance(0.5) && { b: pick([2, 'b']) }),
    ...(properties.o.properties.deep && chance(0.3) && { deep: chance(0.3) ? {} : { c: pick([1, 'a']) } }),
    ...(chance(0.15) && { extra: pick([1, 'a']) }),
  });
  const rootValue = (share) => {
    const value = {};
    for (const name of ['on', 'mode', 'x']) if (chance(share)) value[name] = pick([0, 1, 1, 2]);
    if (chance(share)) value.s = pick(['', 'a']);
    for (const name of ['p', 'q']) if (chance(share * 0.7)) value[name] = pick([1, 'a', '', 4]);
    if (properties.o && chance(share)) value.o = objectValue();
    if (chance(0.08)) value[pick(['extra', 'other'])] = pick([1, 'a']);
    return value;
  };
  const rowValues = () => Array.from({ length: count(0, 3) }, (_, index) => rowValue(index));
  form.initial = rootValue(0.55);
  if (properties.rows && chance(0.85)) form.initial.rows = rowValues();

  const step = () => {
    const roll = random();
    if (roll < 0.35) {
      const name = pick(['on', 'on', 'mode', 'x', 's']);
      return { set: [name, name === 's' ? pick(['', 'a']) : pick([0, 1, 1, 2])] };
    }
    if (roll < 0.45) return { [pick(['merge', 'merge', 'overwrite'])]: { ...rootValue(0.4), ...(properties.rows && chance(0.4) && { rows: rowValues() }) } };
    if (roll < 0.55) return pick([{ delete: [pick(['p', 'q', 'x', 's'])] }, { set: ['p', pick([1, 'a', '', 4])] }]);
    if (properties.o && roll < 0.7) return pick([{ delete: ['o'] }, { delete: [['o', pick(['a', 'b'])]] }, { set: [['o', 'a'], pick([1, 'a', ''])] }, { merge: { o: objectValue() } }]);
    if (!properties.rows) return { set: ['on', pick([0, 1])] };
    const index = pick([0, 0, 1, 2]);
    if (isNested && chance(0.35)) {
      const list = ['rows', index, 'list'];
      return pick([
        { push: [list, entryOf()] },
        { insert: [list, 0, entryOf()] },
        { remove: [list, 0] },
        { set: [list, Array.from({ length: count(0, 2) }, entryOf)] },
        { set: [[...list, 0, 'k'], pick([0, 1])] },
      ]);
    }
    return pick([
      { push: ['rows'] },
      { push: ['rows', rowValue()] },
      { insert: ['rows', index] },
      { insert: ['rows', index, rowValue(index)] },
      { remove: ['rows', index] },
      { pop: ['rows'] },
      { set: ['rows', rowValues()] },
      { set: [['rows', index], pick([null, 7])] },
      { delete: [['rows', index]] },
      { delete: [['rows', index, pick(['name', 'age'])]] },
      { set: [['rows', index, 'name'], pick(['', 'a', 'b'])] },
      { set: [['rows', index, 'age'], pick([0, 3])] },
    ]);
  };
  form.steps = Array.from({ length: count(3, 7) }, step);
  return form;
}
