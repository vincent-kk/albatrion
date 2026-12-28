import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

import { openJointForm } from '../../../../__tests__/fixtures/openJointForm';

const number = { type: 'number' };
const text = { type: 'string' };
/** A piece of the form that applies while `/on` has a value. */
const whileOn = (on: number, piece: object) => ({
  controls: { active: `/on === ${on}` },
  ...piece,
});
const open = (schema: object, defaultValue: object) =>
  openJointForm(
    () =>
      nodeFromJSONSchema({
        jsonSchema: { type: 'object', ...schema } as any,
        defaultValue,
      }) as unknown as FieldNode,
  );
/** Two pieces that give the rows of `/l` another type each. */
const switchedRows = (items: object) => ({
  properties: { on: number, l: { type: 'array', items } },
  allOf: [
    whileOn(0, { properties: { l: { items: text } } }),
    whileOn(1, { properties: { l: { items: number } } }),
  ],
});

it('gives a handler the row of the type that shows', () => {
  const inject = vi.fn((_: unknown, _context: any) => undefined);
  const root = open(switchedRows({ controls: { inject } }), {
    on: 1,
    l: [1, 3],
  });
  const read = () =>
    inject.mock.calls.map(([value, { dataPath, rootValue }]) => [
      dataPath,
      value,
      rootValue.l,
    ]);
  expect(read()).toEqual([
    ['/l/0', 1, [1, 3]],
    ['/l/1', 3, [1, 3]],
  ]);
  inject.mockClear();
  root.find('/l/1')!.setValue(4);
  expect(read()).toEqual([['/l/1', 4, [1, 4]]]);
});

it('gives a handler the schema of the declarations that apply', () => {
  const inject = vi.fn((_: unknown, _context: any) => undefined);
  const root = open(
    {
      title: 'form',
      properties: {
        on: number,
        x: { ...number, title: 'field', controls: { inject } },
      },
      allOf: [
        whileOn(1, {
          title: 'form while on',
          properties: { x: { title: 'field while on', maximum: 9 } },
        }),
      ],
    },
    { on: 0, x: 3 },
  );
  const read = () =>
    inject.mock.calls.map(
      ([value, { jsonSchema, parentJSONSchema, rootJSONSchema }]) => [
        value,
        jsonSchema.title,
        jsonSchema.maximum,
        parentJSONSchema.title,
        rootJSONSchema.title,
      ],
    );
  expect(read()).toEqual([[3, 'field', undefined, 'form', 'form']]);
  root.find('/on')!.setValue(1);
  inject.mockClear();
  root.find('/x')!.setValue(4);
  expect(read()).toEqual([
    [4, 'field while on', 9, 'form while on', 'form while on'],
  ]);
});

it('asks the handler of a row that a piece no longer cuts off the end', () => {
  const inject = vi.fn((_: unknown) => undefined);
  const root = open(
    {
      properties: {
        on: number,
        l: { type: 'array', items: { ...text, controls: { inject } } },
      },
      allOf: [
        whileOn(1, {
          properties: { l: { options: { omitTrailingEmpty: true } } },
        }),
      ],
    },
    { on: 1, l: ['a', '', ''] },
  );
  inject.mockClear();
  root.find('/l/2')!.setValue('c');
  expect(inject.mock.calls.map(([value]) => value)).toEqual(['', 'c']);
});

/** The Lean model asks the handler, which sees no value: the two types share none. */
it('runs the handler of a declaration whose type is not the one the field shows', () => {
  const inject = vi.fn();
  const root = open(
    {
      properties: { on: number },
      allOf: [
        {
          controls: { active: '/on !== 2' },
          properties: { x: { ...number, controls: { inject } } },
        },
        { controls: { active: '/on !== 0' }, properties: { x: text } },
      ],
    },
    { on: 2, x: 3 },
  );
  expect(root.find('/x')!.value).toBe('3');
  expect(inject).not.toHaveBeenCalled();
  // The handler forgets what it saw each time its declaration ends, also while the other type shows.
  for (const times of [1, 2]) {
    expect(() => root.find('/on')!.setValue(1)).toThrow('conflict');
    expect(inject.mock.calls).toEqual(Array(times).fill([undefined, expect.anything()]));
    root.find('/on')!.setValue(2);
  }
});
