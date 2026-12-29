import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import { type FieldNode, FieldNodeEventType } from '@/schema-form/core/surface';

it.each([
  { place: 'the only type', first: undefined, second: 'number' },
  { place: 'the same type', first: 'number', second: 'number' },
  { place: 'another type', first: 'number', second: ['number', 'string'] },
])('delivers a watched value that a declaration with $place states', async ({ first, second }) => {
  const piece = (f: object) => ({ controls: { active: '/a === 1' }, properties: { f } });
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { a: { type: 'number' }, w: { type: 'number' } },
      allOf: [
        ...(first ? [piece({ type: first })] : []),
        piece({ type: second, controls: { watch: ['/w'] } }),
      ],
    } as AuthoredSchema,
    defaultValue: { a: 1, w: 1, f: 0 } as never,
  }) as FieldNode;
  const field = root.find('/f')!;
  await Promise.resolve();
  const events: number[] = [];
  field.subscribe(({ type }) => events.push(type));
  root.find('/w')!.setValue(2);
  await Promise.resolve();
  expect(field.watchValues).toEqual([2]);
  expect(events).toEqual([FieldNodeEventType.UpdateControlledProperties]);
});

it('delivers the end of a watch whose piece closes', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { a: { type: 'number' }, w: { type: 'number' }, f: { type: 'number' } },
      allOf: [
        {
          controls: { active: '/a === 1' },
          properties: { f: { type: ['number', 'string'], controls: { watch: ['/w'] } } },
        },
      ],
    } as AuthoredSchema,
    defaultValue: { a: 1, w: 1, f: 0 } as never,
  }) as FieldNode;
  const field = root.find('/f')!;
  const masks: number[] = [];
  field.subscribe(({ type }) => masks.push(type & FieldNodeEventType.UpdateControlledProperties));
  root.find('/a')!.setValue(2);
  expect(field.watchValues).toEqual([]);
  root.find('/w')!.setValue(2);
  expect(masks).toEqual([FieldNodeEventType.UpdateControlledProperties]);
});
