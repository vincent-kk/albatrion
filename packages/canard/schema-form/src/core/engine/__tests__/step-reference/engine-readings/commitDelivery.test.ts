import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { ValidationMode } from '@/schema-form/core/engine/foundations/types/state';
import { FieldNodeEventType } from '@/schema-form/core/surface';

it('delivers effective schema and child membership changes as field event bits', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        n: { type: ['string', 'number'] },
      },
      allOf: [
        {
          controls: { active: './on === true' },
          properties: { n: { type: 'number' }, extra: { type: 'string' } },
        },
      ],
    },
    defaultValue: { on: false },
  });
  const on = root.find('/on');
  const n = root.find('/n');
  if (!on || !n) throw new Error('expected the base fields');
  const deliveries: unknown[] = [];
  const mask =
    FieldNodeEventType.UpdateChildren |
    FieldNodeEventType.UpdateJsonSchema |
    FieldNodeEventType.UpdateValue;
  for (const node of [root, on, n])
    node.subscribe(({ type }) => {
      if (type & mask) deliveries.push([node.path, type & mask]);
    });
  on.setValue(true);
  expect(root.find('/extra')?.path).toBe('/extra');
  expect(deliveries).toEqual([
    [
      '',
      // A field that appears changes the children of the root and none of its own settings.
      FieldNodeEventType.UpdateValue | FieldNodeEventType.UpdateChildren,
    ],
    ['/on', FieldNodeEventType.UpdateValue],
    ['/n', FieldNodeEventType.UpdateJsonSchema],
  ]);
});

it('delivers value changes per field and validates the final listener-written state', async () => {
  const timeline: unknown[][] = [];
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { a: { type: 'number' }, b: { type: 'number' } },
    },
    defaultValue: { a: 0, b: 0 },
    deferMountValidation: true,
    validationMode: ValidationMode.OnChange,
    validator: {
      compile: () => async (value) => {
        timeline.push(['validation', value]);
        return [];
      },
      compileGuard: () => () => true,
    },
    onChange: (value) => timeline.push(['onChange', value]),
  });
  const a = root.find('/a');
  const b = root.find('/b');
  if (!a || !b) throw new Error('expected both fields');
  timeline.length = 0;
  a.subscribe((event) => {
    if (event.type & FieldNodeEventType.UpdateValue) {
      timeline.push(['a', a.value, b.value]);
      b.setValue(2);
      timeline.push(['listener return', b.value]);
    }
  });
  b.subscribe((event) => {
    if (event.type & FieldNodeEventType.UpdateValue)
      timeline.push(['b', b.value]);
  });
  root.subscribe((event) => {
    if (event.type & FieldNodeEventType.UpdateValue)
      timeline.push(['root', root.value]);
  });
  a.setValue(1);
  await expect
    .poll(() => timeline.filter(([name]) => name === 'validation'))
    .toEqual([['validation', { a: 1, b: 2 }]]);
  expect(timeline).toEqual([
    ['root', { a: 1, b: 0 }],
    ['a', 1, 0],
    ['listener return', 2],
    ['root', { a: 1, b: 2 }],
    ['b', 2],
    ['onChange', { a: 1, b: 2 }],
    ['validation', { a: 1, b: 2 }],
  ]);
});
