/**
 * Print the forms of the origin `returning-rows`, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/returning-rows.mjs`. A row moves between the first place of a tuple and the
 * places after it, where one of them has a handler or a formula the other lacks or a condition hides the field. What the rule
 * saw last must not outlive the place that has it.
 */
const number = { type: 'number' };
const object = (properties, more) => ({ type: 'object', properties, ...more });
const derived = (formula) => ({ ...number, controls: { derived: formula } });
const active = (condition) => ({ controls: { active: condition } });
const piece = (condition, properties) => ({
  ...active(condition),
  properties,
});
/** Writes the number it sees to `/x`. */
const copy = [{ write: { '/x': { add: 0 } } }];
const print = (name, form) =>
  console.log(JSON.stringify({ name: 'returning-rows/' + name, ...form }));

for (const gate of ['none', 'field', 'beside', 'constant', 'self', 'item'])
  for (const order of ['roundtrip', 'remove', 'insert'])
    for (const method of ['scalar', 'child', 'both']) {
      const isScalar = method === 'scalar';
      const hidden = {
        ...number,
        ...active(gate === 'constant' ? true : '/l/0 !== undefined'),
      };
      const self = {
        ...number,
        ...active(isScalar ? '/l/0 !== 3' : '../h !== 3'),
      };
      const prefix = ['field', 'constant'].includes(gate)
        ? hidden
        : gate === 'self'
          ? self
          : number;
      const place = (field) => (isScalar ? field : object({ h: field }));
      const row = (value) => (isScalar ? value : { h: value });
      const at = isScalar ? '' : '/properties/h';
      const l = {
        type: 'array',
        prefixItems: [place(prefix)],
        items: place(gate === 'item' ? hidden : number),
      };
      print([gate, order, method].join('/'), {
        schema: object({ l, ...(gate === 'beside' && { t: hidden }) }),
        initial: { l: order === 'remove' ? [row(2), row(1)] : [row(1)] },
        inject: {
          ['#/properties/l/prefixItems/0' + at]: copy,
          ...(method === 'both' && {
            ['#/properties/l/items' + at]: [{ write: { '/x': 4 } }],
          }),
        },
        steps: [
          ...(order === 'remove' ? [] : [{ insert: ['l', 0, row(2)] }]),
          ...(order === 'insert' ? [] : [{ remove: ['l', 0] }]),
        ],
      });
    }

print('written/handler, there and back', {
  schema: object({
    on: number,
    x: number,
    l: { type: 'array', prefixItems: [number], items: number },
  }),
  inject: { '#/properties/l/prefixItems/0': copy },
  initial: { l: [1] },
  steps: [{ insert: ['l', 0, 2] }, { remove: ['l', 0] }],
});
print('written/handler, there and back, twice', {
  schema: object({
    on: number,
    x: number,
    l: { type: 'array', prefixItems: [number, number], items: number },
  }),
  inject: { '#/properties/l/prefixItems/0': copy },
  initial: { l: [1] },
  steps: [
    { insert: ['l', 0, 2] },
    { insert: ['l', 0, 3] },
    { remove: ['l', 0] },
    { set: ['x', 0] },
    { remove: ['l', 0] },
  ],
});
print('written/handler on the rest only', {
  schema: object({
    on: number,
    x: number,
    l: { type: 'array', prefixItems: [number], items: number },
  }),
  inject: { '#/properties/l/items': copy },
  initial: { l: [7, 1] },
  steps: [{ remove: ['l', 0] }, { set: ['x', 0] }, { insert: ['l', 0, 2] }],
});
print('written/handler of a shared definition, hidden where it goes', {
  schema: object(
    {
      on: number,
      x: number,
      l: {
        type: 'array',
        prefixItems: [{ $ref: '#/$defs/node' }],
        items: { $ref: '#/$defs/node', ...active('/on === 1') },
      },
    },
    { $defs: { node: number } },
  ),
  inject: { '#/$defs/node': copy },
  initial: { on: 0, l: [1] },
  steps: [
    { set: ['x', 0] },
    { insert: ['l', 0, 2] },
    { set: ['x', 0] },
    { set: ['on', 1] },
  ],
});
print('written/formula, read value changes while away', {
  schema: object({
    on: number,
    x: number,
    l: {
      type: 'array',
      prefixItems: [object({ v: number, d: derived('../v + 1') })],
      items: object({ v: number, d: number }),
    },
  }),
  initial: { l: [{ v: 1 }] },
  steps: [
    { set: [['l', 0, 'd'], 9] },
    { insert: ['l', 0, { v: 5 }] },
    { set: [['l', 1, 'v'], 3] },
    { remove: ['l', 0] },
  ],
});
print('written/formula, value changes while away', {
  schema: object({
    on: number,
    x: number,
    l: {
      type: 'array',
      prefixItems: [object({ v: number, d: derived('../v + 1') })],
      items: object({ v: number, d: number }),
    },
  }),
  initial: { l: [{ v: 1 }] },
  steps: [
    { insert: ['l', 0, { v: 5 }] },
    { set: [['l', 1, 'd'], 9] },
    { remove: ['l', 0] },
  ],
});
print('written/formula, there and back', {
  schema: object({
    on: number,
    x: number,
    l: {
      type: 'array',
      prefixItems: [object({ v: number, d: derived('../v + 1') })],
      items: object({ v: number, d: number }),
    },
  }),
  initial: { l: [{ v: 1 }] },
  steps: [
    { set: [['l', 0, 'd'], 9] },
    { insert: ['l', 0, { v: 5 }] },
    { remove: ['l', 0] },
  ],
});
print('written/formula on the rest only', {
  schema: object({
    on: number,
    x: number,
    l: {
      type: 'array',
      prefixItems: [object({ v: number, d: number })],
      items: object({ v: number, d: derived('../v + 1') }),
    },
  }),
  initial: { l: [{ v: 5 }, { v: 1 }] },
  steps: [
    { set: [['l', 1, 'd'], 9] },
    { remove: ['l', 0] },
    { set: [['l', 0, 'v'], 3] },
    { insert: ['l', 0, { v: 7 }] },
  ],
});
print('written/handler of a child', {
  schema: object({
    on: number,
    x: number,
    l: {
      type: 'array',
      prefixItems: [object({ h: number })],
      items: object({ h: number }),
    },
  }),
  inject: { '#/properties/l/prefixItems/0/properties/h': copy },
  initial: { l: [{ h: 1 }] },
  steps: [{ insert: ['l', 0, { h: 2 }] }, { remove: ['l', 0] }],
});
print('written/handler of a child, a condition beside', {
  schema: object(
    {
      on: number,
      x: number,
      l: {
        type: 'array',
        prefixItems: [object({ h: number })],
        items: object({ h: number }),
      },
    },
    { allOf: [piece('/on === 1', { y: number })] },
  ),
  inject: { '#/properties/l/prefixItems/0/properties/h': copy },
  initial: { on: 0, l: [{ h: 1 }] },
  steps: [{ insert: ['l', 0, { h: 2 }] }, { remove: ['l', 0] }],
});
print('written/formula in a row the new place hides', {
  schema: object(
    {
      on: number,
      n: number,
      l: {
        type: 'array',
        prefixItems: [{ $ref: '#/$defs/node' }],
        items: { $ref: '#/$defs/node', ...active('/on === 1') },
      },
    },
    { $defs: { node: object({ v: number, d: derived('/n + 1') }) } },
  ),
  initial: { on: 0, n: 1, l: [{ v: 1 }] },
  steps: [
    { set: [['l', 0, 'd'], 9] },
    { insert: ['l', 0, { v: 2 }] },
    { set: ['n', 5] },
    { set: ['on', 1] },
  ],
});
