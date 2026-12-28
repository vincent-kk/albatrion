import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { type FieldNode, FieldNodeEventType, SetValueOption } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';
import { FieldNodeWriteKind } from '../foundations/types/value';

it.each([
  { path: '/nowhere', expected: undefined },
  { path: '/box/none', expected: 7 },
  { path: '@.x', expected: undefined },
])('shows $path without subscribing a blank formula to it', ({ path, expected }) => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      $defs: { base: { type: 'number' } },
      properties: {
        box: { type: 'object', properties: {} },
        field: { $ref: '#/$defs/base', controls: { derived: '', watch: [path] } },
      },
    } as AuthoredSchema,
    defaultValue: { box: { none: 7 }, field: 9 } as never,
  }) as FieldNode;
  expect(root.find('/field')!.watchValues).toStrictEqual([expected]);
});

it('drops the subscription of a target formula disabled at the reference', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      $defs: {
        base: { type: 'number', controls: { derived: '/s + 1', watch: ['/nowhere'] } },
      },
      properties: {
        s: { type: 'number' },
        field: { $ref: '#/$defs/base', controls: { derived: '' } },
      },
    } as AuthoredSchema,
    defaultValue: { s: 1, field: 9 } as never,
  }) as FieldNode;
  root.find('/s')!.setValue(2);
  expect(root.find('/field')!.watchValues).toStrictEqual([undefined]);
  expect(root.find('/field')!.value).toBe(9);
});

it.each([
  { path: '/field', option: SetValueOption.Overwrite, source: FieldNodeWriteKind.CallerReplace },
  { path: '/field', option: SetValueOption.Merge, source: FieldNodeWriteKind.CallerPartial },
  { path: '/rows/0/field', option: SetValueOption.Overwrite, source: FieldNodeWriteKind.CallerReplace },
] as const)('attributes a write to $path to $source with a blank formula', ({ path, option, source }) => {
  const field = { type: 'number', controls: { derived: '' } };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        field,
        rows: { type: 'array', items: { type: 'object', properties: { field } } },
      },
    } as AuthoredSchema,
    defaultValue: { field: 1, rows: [{ field: 1 }] } as never,
  }) as FieldNode;
  const listener = vi.fn();
  root.find(path)!.subscribe(listener);
  root.setValue({ field: 2, rows: [{ field: 2 }] }, option);
  expect(listener).toHaveBeenCalledOnce();
  expect(listener.mock.lastCall?.[0].options[FieldNodeEventType.UpdateValue]).toEqual({ source });
});
