import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import {
  type ArrayNode,
  type FieldNode,
  FieldNodeEventType,
  SetValueOption,
  isArrayNode,
} from '@/schema-form/core/surface';

/**
 * A consumer can write into an object the form published. What the engine compares with is its own copy, so the next input
 * that changes the value publishes a new object even where the consumer wrote the same.
 */
const number = { type: 'number' } as const;
const mount = (jsonSchema: object, defaultValue: unknown): FieldNode =>
  nodeFromJSONSchema({ jsonSchema, defaultValue } as Parameters<
    typeof nodeFromJSONSchema
  >[0]) as unknown as FieldNode;
const readList = (root: FieldNode, path: string): ArrayNode => {
  const node = root.find(path);
  if (!node || !isArrayNode(node)) throw new Error('Expected an array');
  return node;
};
const readKey = (value: unknown, key: string): any =>
  Reflect.get(Object(value), key);

describe('an object a consumer edited to what the input brings', () => {
  it('is replaced where the value changes over several waves', () => {
    const root = mount(
      {
        type: 'object',
        properties: {
          box: {
            type: 'object',
            properties: {
              x: number,
              y: { ...number, controls: { derived: '../x + 1' } },
            },
          },
          whole: {
            ...number,
            controls: { derived: '(../box) === undefined ? 0 : 1' },
          },
        },
      },
      { box: { x: 1, y: 2 } },
    );
    const box = root.find('/box');
    const before = box?.outputValue;
    Object.assign(Object(before), { x: 5, y: 6 });
    root.find('/box/x')?.setValue(5);
    expect(box?.outputValue).toEqual({ x: 5, y: 6 });
    expect(box?.outputValue).not.toBe(before);
    expect(readKey(root.outputValue, 'box')).toBe(box?.outputValue);
  });

  it('is replaced where it is the list a trimmed end left', () => {
    const root = mount(
      {
        type: 'object',
        properties: {
          rows: {
            type: 'array',
            items: { type: 'string' },
            options: { omitTrailingEmpty: true },
          },
        },
      },
      { rows: ['a', ''] },
    );
    const list = readList(root, '/rows');
    const before = list.outputValue;
    expect(before).toEqual(['a']);
    Reflect.set(Object(before), 0, 'b');
    root.find('/rows/0')?.setValue('b');
    expect(list.outputValue).toEqual(['b']);
    expect(list.outputValue).not.toBe(before);
    expect(readKey(root.outputValue, 'rows')).toBe(list.outputValue);
  });
});

const object = (properties: object) => ({ type: 'object', properties });
const trimmed = { type: 'string' } as const;
/** An object of the form, what a consumer does to its published value, and an input that leaves the value as it was. */
type Damage = [
  title: string,
  schema: object,
  value: unknown,
  path: string,
  damage: (output: any) => void,
  act: (root: FieldNode) => void,
];
const EDIT = (output: any) => void (output.x = 88);
const RESET = (root: FieldNode) => root.find('/v')?.resetSubtree();

describe('an object a consumer edited is not handed out again by an input that visits it', () => {
  it.each<Damage>([
    ['when it is reset', object({ x: number }), { x: 1 }, '/v', EDIT, RESET],
    [
      'when a name was added to it',
      object({ x: number }),
      { x: 1 },
      '/v',
      (output) => void (output.more = 1),
      RESET,
    ],
    [
      'when its names were put in another order',
      object({ x: number, y: number }),
      { x: 1, y: 2 },
      '/v',
      (output) => {
        delete output.x;
        output.x = 1;
      },
      RESET,
    ],
    [
      'when the list around it is written anew',
      { type: 'array', items: object({ x: number }) },
      [{ x: 1 }, { x: 1 }],
      '/v/0',
      EDIT,
      (root) => root.find('/v')?.setValue([{ x: 1 }, { x: 1 }]),
    ],
    [
      'when a field in it changes and comes back within the input',
      object({ x: number, d: { ...number, controls: { derived: '/t * 0' } } }),
      { x: 1, d: 0 },
      '/v',
      (output) => void (output.d = 88),
      (root) => root.setValue({ t: 2, v: { d: 5 } }, SetValueOption.Merge),
    ],
    [
      'when a row that trims its end gets another empty value',
      { type: 'array', items: trimmed, options: { omitTrailingEmpty: true } },
      ['a', ''],
      '/v',
      (output) => void (output[0] = 'b'),
      (root) => readList(root, '/v').push(''),
    ],
    [
      'when the list that trims its end is written anew',
      { type: 'array', items: trimmed, options: { omitTrailingEmpty: true } },
      ['a', ''],
      '/v',
      (output) => void output.pop(),
      (root) => root.find('/v')?.setValue(['a', '', '']),
    ],
    [
      'when the list has no end left to trim',
      { type: 'array', items: trimmed, options: { omitTrailingEmpty: true } },
      ['a', ''],
      '/v',
      (output) => void (output[0] = 'b'),
      (root) => root.setValue({ v: ['a'], t: 1 }),
    ],
    [
      'when rows were taken off a list that has no end left to trim',
      { type: 'array', items: trimmed, options: { omitTrailingEmpty: true } },
      ['a', 'b', ''],
      '/v',
      (output) => void output.pop(),
      (root) => root.setValue({ v: ['a', 'b'], t: 1 }),
    ],
    [
      'when rows were taken off the list that trims its end',
      { type: 'array', items: trimmed, options: { omitTrailingEmpty: true } },
      ['a', 'b', ''],
      '/v',
      (output) => void output.pop(),
      RESET,
    ],
  ])('%s', (_, schema, value, path, damage, act) => {
    const root = mount(object({ v: schema, t: number }), { v: value, t: 1 });
    const expected = structuredClone(readKey(root.outputValue, 'v'));
    const before = root.find(path)?.outputValue;
    damage(before);
    act(root);
    const now = readKey(root.outputValue, 'v');
    expect(JSON.stringify(now)).toBe(JSON.stringify(expected));
    expect(root.find(path)?.outputValue).not.toBe(before);
    expect(now).toBe(root.find('/v')?.outputValue);
  });

  it('while a row beside it changes', () => {
    const root = mount(
      object({ v: { type: 'array', items: object({ x: number }) } }),
      { v: [{ x: 1 }, { x: 2 }] },
    );
    Object.assign(Object(root.find('/v/0')?.outputValue), { x: 88 });
    root.find('/v')?.setValue([{ x: 1 }, { x: 3 }]);
    expect(root.outputValue).toEqual({ v: [{ x: 1 }, { x: 3 }] });
    expect(readKey(root.find('/v')?.outputValue, '0')).toBe(
      root.find('/v/0')?.outputValue,
    );
  });

  it('but stays where the input changes another field, which does not look at it', () => {
    const root = mount(object({ v: object({ x: number }), t: number }), {
      v: { x: 1 },
      t: 1,
    });
    const before = root.find('/v')?.outputValue;
    Object.assign(Object(before), { x: 88 });
    root.find('/t')?.setValue(2);
    expect(root.find('/v')?.outputValue).toBe(before);
  });
});

it('shows the value an input brings after one that did not settle, whatever a consumer wrote', () => {
  const root = mount(
    object({
      on: number,
      box: object({
        x: number,
        a: { ...number, controls: { derived: '/on * (../a + 1)' } },
      }),
    }),
    { on: 0, box: { x: 1, a: 0 } },
  );
  const box = root.find('/box');
  for (const value of [2, 3]) {
    expect(() => root.find('/on')?.setValue(1)).toThrow();
    Object.assign(Object(box?.outputValue), { x: value === 2 ? 2 : 88 });
    root.find('/box/x')?.setValue(value);
    expect(root.outputValue).toEqual({ on: 0, box: { x: value, a: 0 } });
    expect(readKey(root.outputValue, 'box')).toBe(box?.outputValue);
  }
});

it('tells its subscribers when a reset replaces an edited object', () => {
  const root = mount(object({ x: number }), { x: 1 });
  const events: number[] = [];
  Object.assign(Object(root.outputValue), { x: 88 });
  root.subscribe(({ type }) => void events.push(type));
  root.resetSubtree();
  expect(root.outputValue).toEqual({ x: 1 });
  expect(events).toHaveLength(1);
  expect(events[0]! & FieldNodeEventType.UpdateValue).toBe(
    FieldNodeEventType.UpdateValue,
  );
});

describe('a list whose published object a consumer edited', () => {
  it('still publishes a row whose omission ends', () => {
    const root = mount(
      {
        type: 'object',
        properties: {
          rows: {
            type: 'array',
            items: { type: 'string' },
            options: { omitTrailingEmpty: true },
          },
        },
      },
      { rows: [''] },
    );
    const list = readList(root, '/rows');
    expect(root.find('/rows/0')?.outputValue).toBeUndefined();
    Reflect.set(Object(list.value), 0, 'q');
    void list.push('a');
    expect(list.outputValue).toEqual(['', 'a']);
    expect(root.find('/rows/0')?.outputValue).toBe('');
  });
});
