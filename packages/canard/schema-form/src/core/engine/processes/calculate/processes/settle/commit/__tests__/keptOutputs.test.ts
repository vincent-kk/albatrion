import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import {
  type ArrayNode,
  SetValueOption,
  isArrayNode,
} from '@/schema-form/core/surface';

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

/** The list trims its end only while `on` is 1. */
const switching = (list: object) => ({
  type: 'object',
  properties: { on: number, rows: { type: 'array', ...list } },
  allOf: [
    {
      controls: { active: '/on === 1' },
      properties: { rows: { options: { omitTrailingEmpty: true } } },
    },
  ],
});
const entries = { type: 'object', properties: { a: number } };
it.each<[string, object, object, (root: Root) => void]>([
  [
    'stops trimming as its empty end goes',
    switching({ items: number }),
    { on: 1, rows: [1, null] },
    (root) => root.setValue({ on: 0, rows: [1] }),
  ],
  [
    'starts trimming as it gets an empty end',
    switching({ items: number }),
    { on: 0, rows: [1] },
    (root) => root.setValue({ on: 1, rows: [1, null] }),
  ],
  [
    'stops trimming as its last row is removed',
    switching({ items: entries }),
    { on: 1, rows: [{ a: 1 }, {}] },
    (root) =>
      root.batch(() => {
        root.find('/on')?.setValue(0);
        void readList(root.find('/rows')).pop();
      }),
  ],
  [
    'stops trimming inside a row',
    switching({
      items: {
        type: 'array',
        items: number,
        controls: { active: '/on !== 5' },
      },
    }),
    { on: 1, rows: [[1], []] },
    (root) => root.setValue({ on: 0, rows: [[1]] }),
  ],
])('keeps the output of a list that %s', (_, schema, value, edit) => {
  const root = mount(schema, value);
  const before = root.find('/rows')?.outputValue;
  edit(root);
  expect(root.find('/rows')?.outputValue).toEqual(before);
  expect(root.find('/rows')?.outputValue).toBe(before);
  expect(readKey(root, 'rows')).toBe(before);
});

it('shows one object for a list and in the object around it, however its setting changes', () => {
  const root = mount(
    {
      type: 'object',
      properties: {
        on: number,
        box: {
          type: 'object',
          properties: { rows: { type: 'array', items: number } },
          allOf: [
            {
              controls: { active: '/on === 1' },
              properties: { rows: { options: { omitTrailingEmpty: true } } },
            },
          ],
        },
      },
    },
    { on: 1, box: { rows: [1, null] } },
  );
  const before = root.find('/box/rows')?.outputValue;
  for (const value of [
    { on: 0, box: { rows: [1] } },
    { on: 1, box: { rows: [1, null] } },
  ]) {
    root.setValue(value);
    expect(root.find('/box/rows')?.outputValue).toBe(before);
    expect(Reflect.get(Object(readKey(root, 'box')), 'rows')).toBe(before);
  }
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

it('keeps the output of a list whose rows lose their fields and stay as they were', () => {
  const root = mount(
    {
      type: 'object',
      properties: { on: number, l: { type: 'array' } },
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: { l: { items: entries } },
        },
      ],
    },
    { on: 1, l: [{ a: 1 }] },
  );
  const before = root.find('/l')?.outputValue;
  root.setValue({ on: 2, l: [{ a: 1 }] });
  expect(root.find('/l/0')).toBeNull();
  expect(root.find('/l')?.outputValue).toBe(before);
  expect(readKey(root, 'l')).toBe(before);
});

it('shows an object again that left in the input before, with the value it had', () => {
  const root = mount(
    {
      type: 'object',
      properties: {
        on: number,
        o: { ...entries, controls: { active: '/on === 1' } },
      },
    },
    { on: 1, o: { a: 1 } },
  );
  root.find('/on')?.setValue(0);
  expect(root.outputValue).toEqual({ on: 0 });
  root.find('/on')?.setValue(1);
  expect(root.find('/o')?.outputValue).toEqual({ a: 1 });
  expect(root.outputValue).toEqual({ on: 1, o: { a: 1 } });
});

it('keeps an output that stays the same in the input after one that did not settle', () => {
  const circle = (other: string) => ({
    ...number,
    controls: { derived: `/go === 1 ? ${other} + 1 : 0` },
  });
  const root = mount(
    {
      type: 'object',
      properties: {
        go: number,
        x: circle('/y'),
        y: circle('/x'),
        o: {
          type: 'object',
          properties: { a: number, s: { type: 'string' } },
        },
        whole: {
          ...number,
          controls: { derived: '(/o) === undefined ? 0 : 1' },
        },
      },
    },
    { go: 0, x: 0, y: 0, o: { a: 1, s: '' } },
  );
  const before = root.find('/o')?.outputValue;
  expect(() => root.setValue({ go: 1, x: 0, y: 0, o: { a: 2 } })).toThrow();
  expect(root.find('/o')?.outputValue).toBe(before);
  root.find('/o/s')?.setValue(undefined);
  expect(root.find('/o')?.outputValue).toBe(before);
  expect(readKey(root, 'o')).toBe(before);
});

/** `value` follows the input a wave later and ends as it began. The condition of `see` reads the object at every wave. */
const returning = (derived: string, more: object = {}) => ({
  type: 'object',
  properties: {
    drive: number,
    mode: { ...number, controls: { derived: '/drive' } },
    box: {
      type: 'object',
      properties: {
        value: { ...number, controls: { derived } },
        s: { type: 'string' },
      },
    },
    see: { ...number, controls: { active: '/box !== undefined' } },
  },
  ...more,
});
it.each<[string, object]>([
  ['that is patched on the way', returning('/drive * 0')],
  [
    'that is patched, then built anew for a setting of a field in it',
    returning('/mode * 0', {
      allOf: [
        {
          controls: { active: '/mode === 1' },
          properties: {
            box: { properties: { s: { options: { omitEmpty: false } } } },
          },
        },
      ],
    }),
  ],
])('keeps the output of an object %s and ends as it began', (_, schema) => {
  const root = mount(schema, { drive: 0, mode: 0, box: { value: 0 } });
  const before = root.find('/box')?.outputValue;
  root.setValue({ drive: 1, box: { value: 1 } }, SetValueOption.Merge);
  expect(root.outputValue).toEqual({ drive: 1, mode: 1, box: { value: 0 } });
  expect(root.find('/box')?.outputValue).toBe(before);
  expect(readKey(root, 'box')).toBe(before);
});
