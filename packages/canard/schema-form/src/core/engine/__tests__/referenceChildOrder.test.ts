import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

/** Declare numbers by name, one letter each. */
const declare = (names: string) => ({
  properties: Object.fromEntries(
    [...names].map((name) => [name, { type: 'number' }]),
  ),
});

// Handlers are asked in another order: see handlerOrder.test.ts.
it.each([
  ['e', undefined, 'f', 'fe'],
  ['ab', undefined, 'cd', 'cdab'],
  ['ab', undefined, 'bc', 'bca'],
  ['a', 'b', 'c', 'cba'],
])(
  'lists the fields of the place before those of its target: %s, %s, %s',
  (target, middle, place, expected) => {
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        $defs: {
          target: { type: 'object', ...declare(target) },
          middle: { $ref: '#/$defs/target', ...declare(middle ?? '') },
        },
        properties: {
          field: {
            $ref: middle ? '#/$defs/middle' : '#/$defs/target',
            ...declare(place),
          },
        },
      } as AuthoredSchema,
      defaultValue: {
        field: Object.fromEntries([...expected].sort().map((name) => [name, 1])),
      } as never,
    }) as FieldNode;
    const field = root.find('/field')!;
    expect(field.children!.map(({ name }) => name).join('')).toBe(expected);
    expect(Object.keys(field.outputValue as object).join('')).toBe(expected);
  },
);
