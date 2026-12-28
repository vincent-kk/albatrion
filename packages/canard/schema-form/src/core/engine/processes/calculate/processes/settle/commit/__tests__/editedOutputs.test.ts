import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import {
  type ArrayNode,
  type FieldNode,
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
