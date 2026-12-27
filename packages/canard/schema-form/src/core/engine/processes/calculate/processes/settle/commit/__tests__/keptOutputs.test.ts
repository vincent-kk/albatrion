import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { type ArrayNode, isArrayNode } from '@/schema-form/core/surface';

/** An output that stays the same in value is the same object, for the field and in the output around it. */
const number = { type: 'number' } as const;
const rows = {
  type: 'array',
  items: { type: 'object', properties: { a: number } },
  options: { omitTrailingEmpty: true, omitEmpty: false },
} as const;
const mount = (jsonSchema: object, defaultValue: unknown) =>
  nodeFromJSONSchema({ jsonSchema, defaultValue } as Parameters<
    typeof nodeFromJSONSchema
  >[0]);
type Root = ReturnType<typeof mount>;
const readList = (node: ReturnType<Root['find']>): ArrayNode => {
  if (!node || !isArrayNode(node)) throw new Error('Expected an array');
  return node;
};
/** What the output of the form holds under a name of the root. */
const readKey = ({ outputValue }: Root, key: string): unknown =>
  Reflect.get(Object(outputValue), key);

it.each<[string, object[], (list: ArrayNode) => unknown]>([
  ['an empty row before it', [{}], (list) => list.insert(0, {})],
  ['the last empty row leaving', [{ a: 1 }, {}], (list) => list.pop()],
  ['an empty row at the end', [{ a: 1 }], (list) => list.push({})],
])('keeps the output of a list that trims %s', (_, value, edit) => {
  const root = mount(
    { type: 'object', properties: { other: number, rows } },
    { rows: value },
  );
  const list = readList(root.find('/rows'));
  const before = list.outputValue;
  expect(readKey(root, 'rows')).toBe(before);
  void edit(list);
  expect(list.outputValue).toBe(before);
  expect(readKey(root, 'rows')).toBe(before);
  // The object around the list is made again, but what it holds for the list has not changed.
  root.find('/other')?.setValue(1);
  expect(readKey(root, 'rows')).toBe(before);
});

it('keeps the output of a list whose trimmed row takes another empty value', () => {
  const root = mount(
    {
      type: 'object',
      properties: { rows: { ...rows, items: { type: 'string' } } },
    },
    { rows: ['a', ''] },
  );
  const list = readList(root.find('/rows'));
  const before = list.outputValue;
  expect(before).toEqual(['a']);
  root.find('/rows/1')?.setValue(undefined);
  expect(list.value).toEqual(['a', undefined]);
  expect(list.outputValue).toBe(before);
  expect(readKey(root, 'rows')).toBe(before);
});

it('keeps the output of a root list that trims an empty row', () => {
  const root = mount(rows, [{}]);
  const before = root.outputValue;
  void readList(root).insert(0, {});
  expect(root.value).toEqual([{}, {}]);
  expect(root.outputValue).toBe(before);
});

/** `mode` follows `on` a wave later, so a field hidden while it is 1 leaves and returns within one input. */
it.each<[string, object, unknown]>([
  ['a list', { type: 'array', items: number }, [9]],
  [
    'an object with a list',
    {
      type: 'object',
      properties: { a: number, l: { type: 'array', items: number } },
    },
    { a: 1, l: [3] },
  ],
  ['a list with a trimmed end', rows, [{ a: 1 }, {}]],
])(
  'keeps the output of %s that left and returned in one input',
  (_, v, value) => {
    const root = mount(
      {
        type: 'object',
        properties: {
          on: number,
          mode: { ...number, controls: { derived: '/on' } },
          v: { ...v, controls: { active: '/mode !== 1' } },
        },
      },
      { on: 0, mode: 0, v: value },
    );
    const before = root.find('/v')?.outputValue;
    root.setValue({ on: 2, mode: 1, v: value });
    expect(root.outputValue).toMatchObject({ on: 2, mode: 2 });
    expect(root.find('/v')?.outputValue).toBe(before);
    expect(readKey(root, 'v')).toBe(before);
  },
);

it('takes over the object of a key that becomes a field', () => {
  const inner = {
    type: 'object',
    properties: { p: { type: 'object', properties: { a: number } } },
  };
  const root = mount(
    {
      type: 'object',
      properties: { on: number, o: { type: 'object', properties: {} } },
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: { o: { properties: { l: inner } } },
        },
      ],
    },
    { on: 0, o: { l: { p: { a: 1 } } } },
  );
  const before = root.find('/o')?.outputValue;
  root.setValue({ on: 1, o: { l: { p: { a: 1 } } } });
  expect(root.find('/o')?.outputValue).toBe(before);
  const l = Reflect.get(Object(before), 'l');
  expect(root.find('/o/l')?.outputValue).toBe(l);
  expect(root.find('/o/l/p')?.outputValue).toBe(l.p);
});

it('keeps the output of a row that takes its default again in a list a condition reads', () => {
  const row = {
    type: 'object',
    properties: { p: { ...number, default: 0 } },
  };
  const root = mount(
    {
      type: 'object',
      properties: {
        z: { ...number, controls: { active: '/l === undefined' } },
        l: { type: 'array', prefixItems: [row] },
      },
    },
    { l: [2] },
  );
  const before = root.find('/l/0')?.outputValue;
  expect(before).toEqual({ p: 0 });
  root.find('/l')?.setValue([2, {}]);
  expect(root.find('/l/0')?.outputValue).toBe(before);
});
