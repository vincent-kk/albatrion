import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';
import { SetValueOption } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';
import { discardInput } from './fixtures/model-answers/discardInput';

/** A live field with a supplied value distinguishes a changed formula from its first observation. */
function mount(first: string | undefined): FieldNode {
  const piece = (mode: number, derived: string | undefined) => ({
    controls: { active: '/mode === ' + mode },
    properties: { field: { type: 'number', controls: { derived } } },
  });
  return nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        mode: { type: 'number' },
        source: { type: 'number' },
        fail: { type: 'number' },
      },
      allOf: [
        piece(1, first),
        piece(2, '/source + 1'),
        piece(3, ''),
        {
          controls: { active: '/fail === 1' },
          properties: {
            loop: {
              type: 'number',
              default: 1,
              controls: { active: '/loop === undefined' },
            },
          },
        },
      ],
    } as AuthoredSchema,
    defaultValue: { mode: 1, source: 4, field: 9, fail: 0 } as never,
  }) as FieldNode;
}

it('keeps a supplied value on the first observation after an omitted formula', () => {
  const root = mount(undefined);
  root.find('/mode')!.setValue(2);
  expect(root.find('/field')!.value).toBe(9);
});

it('observes a blank formula without writing, including after leaving the field', () => {
  const root = mount('');
  const mode = root.find('/mode')!;
  root.find('/field')!.setValue(23);
  mode.setValue(3);
  expect(root.find('/field')!.value).toBe(23);
  mode.setValue(0);
  expect(root.find('/field')).toBeFalsy();
  mode.setValue(1);
  expect(root.find('/field')!.value).toBe(23);
  mode.setValue(2);
  expect(root.find('/field')!.value).toBe(5);
  mode.setValue(1);
  root.find('/field')!.setValue(17);
  root.find('/source')!.setValue(6);
  expect(root.find('/field')!.value).toBe(17);
  mode.setValue(2);
  expect(root.find('/field')!.value).toBe(7);
});

it('restores the blank observation after a failed switch', () => {
  const root = mount('');
  root.find('/field')!.setValue(23);
  discardInput(() => root.setValue({ mode: 2, fail: 1 }, SetValueOption.Merge));
  expect(root.outputValue).toStrictEqual({ mode: 1, field: 23, source: 4, fail: 0 });
  root.find('/mode')!.setValue(2);
  expect(root.find('/field')!.value).toBe(5);
});

it.each([
  { type: 'object', properties: { x: { type: 'number' } } },
  { type: 'array', items: { type: 'number' } },
])('leaves a blank formula at a number that can also be an $type', (container) => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { mode: { type: 'number' } },
      allOf: [
        { type: 'number', controls: { derived: '' } },
        container,
        { type: 'number' },
      ].map((f, index) => ({
        controls: { active: '/mode === ' + (index + 1) },
        properties: { f },
      })),
    } as AuthoredSchema,
    defaultValue: { mode: 3, f: 4 } as never,
  }) as FieldNode;
  const mode = root.find('/mode')!;
  mode.setValue(1);
  expect(root.outputValue).toStrictEqual({ mode: 1, f: 4 });
  mode.setValue(3);
  expect(root.outputValue).toStrictEqual({ mode: 3, f: 4 });
});

it('keeps a container when its only conditional formula is blank', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        mode: { type: 'number' },
        rows: { type: 'array', items: { type: 'number' } },
      },
      allOf: [{
        controls: { active: '/mode === 1' },
        properties: { rows: { controls: { derived: '' } } },
      }],
    } as AuthoredSchema,
    defaultValue: { mode: 1, rows: [3] } as never,
  }) as FieldNode;
  expect(root.outputValue).toStrictEqual({ mode: 1, rows: [3] });
  root.find('/mode')!.setValue(2);
  expect(root.outputValue).toStrictEqual({ mode: 2, rows: [3] });
});

it('leaves containers and array items with blank formulas open', () => {
  const controls = { derived: '' };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { rows: { type: 'array', controls, items: { type: 'number', controls } } },
    } as AuthoredSchema,
    defaultValue: { rows: [3] } as never,
  }) as FieldNode;
  expect(root.outputValue).toStrictEqual({ rows: [3] });
});

it('refuses an item whose writing formula is disabled only conditionally', () => {
  const rows = (derived: string) => ({
    type: 'array',
    items: { type: 'number', controls: { derived } },
  });
  expect(() => nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { mode: { type: 'number' }, rows: rows('/mode + 1') },
      allOf: [{
        controls: { active: '/mode === 1' },
        properties: { rows: rows('') },
      }],
    } as AuthoredSchema,
    defaultValue: { mode: 1, rows: [3] } as never,
  })).toThrowError(expect.objectContaining({
    details: expect.objectContaining({ refusal: 'derivedItemRoot' }),
  }));
});

it('admits an item that turns off its target formula without another reference', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      $defs: { item: { type: 'number', controls: { derived: '/source' } } },
      properties: {
        source: { type: 'number' },
        rows: { type: 'array', items: { $ref: '#/$defs/item', controls: { derived: '' } } },
      },
    } as AuthoredSchema,
    defaultValue: { source: 1, rows: [3] } as never,
  }) as FieldNode;
  root.find('/source')!.setValue(2);
  expect(root.outputValue).toStrictEqual({ source: 2, rows: [3] });
});

it('admits fixed references that turn off the only writing formula', () => {
  const controls = { derived: '/source' };
  const disabled = { controls: { derived: '' } };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      $defs: {
        item: { type: 'number', controls },
        list: { type: 'array', items: { type: 'number' }, controls },
      },
      properties: {
        source: { type: 'number' },
        list: { $ref: '#/$defs/list', ...disabled },
        rows: { type: 'array', items: { $ref: '#/$defs/item', ...disabled } },
      },
    } as AuthoredSchema,
    defaultValue: { source: 1, rows: [3], list: [4] } as never,
  }) as FieldNode;
  root.find('/source')!.setValue(2);
  expect(root.outputValue).toStrictEqual({ source: 2, rows: [3], list: [4] });
});
