import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';

it('lets a formula that reads an object see that a field with an output of its own left it', () => {
  const number = { type: 'number' } as const;
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        on: number,
        outer: {
          type: 'object',
          properties: {
            box: {
              type: 'object',
              properties: { x: number },
              controls: { active: '/on === 1' },
            },
          },
        },
        seen: {
          ...number,
          controls: {
            derived: '((/outer) || {}).box === undefined ? 0 : 1',
          },
        },
      },
    },
    defaultValue: { on: 1, outer: { box: { x: 2 } } },
  });
  const seen = [2, 1, 0].map((on) => {
    root.find('/on')?.setValue(on);
    return root.find('/seen')?.value;
  });
  expect(seen).toEqual([0, 1, 0]);
});

/** A definition that holds itself without an end. While `u` is 1, `Beside` gives the field a type without fields from level 2 on. */
const openEndless = (type: 'null' | 'string', u: number) =>
  nodeFromJSONSchema<AuthoredSchema>({
    jsonSchema: {
      type: 'object',
      properties: { u: { type: 'number' }, r: { $ref: '#/$defs/Endless' } },
      $defs: {
        Endless: {
          allOf: [
            { properties: { next: { $ref: '#/$defs/Beside' } } },
            { properties: { next: { $ref: '#/$defs/Endless' } } },
          ],
        },
        Beside: {
          properties: {
            next: { allOf: [{ type, controls: { active: '/u === 1' } }] },
          },
        },
      },
    },
    defaultValue: { u },
  });

it.each(['null', 'string'] as const)(
  'ends a recursion where a condition gives the field that comes back the type %s',
  (type) => {
    const root = openEndless(type, 1);
    expect(root.value).toEqual({ u: 1 });
    expect(root.find('/r/next/next')?.children ?? []).toEqual([]);
    expect(() => openEndless(type, 0)).toThrow('budget exceeded');
  },
);
