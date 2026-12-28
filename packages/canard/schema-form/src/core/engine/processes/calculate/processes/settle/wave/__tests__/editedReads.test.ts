import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

/**
 * A consumer can write into an object the form published. A wave compares a container with the engine's own copy, so the
 * rules that read it see an input that brings the very value the consumer wrote.
 */
const number = { type: 'number' } as const;
const seen = vi.fn((value: unknown) => JSON.stringify(value).length);
const mount = (properties: object, defaultValue: object): FieldNode =>
  nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties },
    defaultValue,
    context: { seen },
  } as Parameters<typeof nodeFromJSONSchema>[0]) as unknown as FieldNode;
const readKey = (value: unknown, key: string): any =>
  Reflect.get(Object(value), key);

it.each<[string, object, object, string, string | number]>([
  [
    'an object',
    { type: 'object', properties: { x: number, y: number } },
    { x: 1, y: 2 },
    '/box/x',
    'x',
  ],
  ['a list', { type: 'array', items: number }, [1, 2], '/box/0', 0],
])(
  'runs a formula that reads %s whose published value holds the number already',
  (_, box, value, address, key) => {
    const root = mount(
      { box, length: { ...number, controls: { derived: '@.seen(/box)' } } },
      { box: value },
    );
    const published = root.find('/box')?.outputValue;
    Reflect.set(Object(published), key, 5);
    seen.mockClear();
    root.find(address)?.setValue(5);
    expect(seen).toHaveBeenCalledTimes(1);
    const now = root.find('/box')?.outputValue;
    expect(readKey(now, String(key))).toBe(5);
    expect(now).not.toBe(published);
    expect(readKey(root.outputValue, 'box')).toBe(now);
  },
);

it('runs a formula that reads the object around the edited one', () => {
  const root = mount(
    {
      outer: {
        type: 'object',
        properties: { box: { type: 'object', properties: { x: number } } },
      },
      length: { ...number, controls: { derived: '@.seen(/outer)' } },
    },
    { outer: { box: { x: 1 } } },
  );
  Reflect.set(Object(root.find('/outer/box')?.outputValue), 'x', 5);
  seen.mockClear();
  root.find('/outer/box/x')?.setValue(5);
  expect(seen).toHaveBeenCalledTimes(1);
  expect(readKey(root.find('/outer')?.outputValue, 'box')).toBe(
    root.find('/outer/box')?.outputValue,
  );
});

it('runs a formula that reads an object written as a whole to what a consumer made of it', () => {
  const root = mount(
    {
      box: { type: 'object', properties: { x: number, y: number } },
      length: { ...number, controls: { derived: '@.seen(/box)' } },
    },
    { box: { x: 1, y: 2 } },
  );
  const published = root.find('/box')?.outputValue;
  Reflect.set(Object(published), 'x', 5);
  seen.mockClear();
  root.find('/box')?.setValue({ x: 5, y: 2 });
  expect(seen).toHaveBeenCalledTimes(1);
  expect(root.find('/box')?.outputValue).toEqual({ x: 5, y: 2 });
  expect(root.find('/box')?.outputValue).not.toBe(published);
});
