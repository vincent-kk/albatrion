import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';
import { ValidationMode } from '../foundations/types/state';

const open = (properties: object, allOf: object[], defaultValue: unknown) =>
  nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties, allOf } as AuthoredSchema,
    defaultValue,
    validationMode: ValidationMode.None,
  });

it('reads what a rule wrote into a row by the type that applies, and as what it was once that type returns', () => {
  const items = (active: string, type: string) => ({
    controls: { active },
    items: { type },
  });
  const root = open(
    {
      numeric: { type: 'boolean' },
      phase: {
        type: 'number',
        controls: {
          inject: (value: unknown) => {
            if (value === 1) return { '/numeric': true, '/phase': 2 };
            if (value === 2) return { '/list/0': 7, '/phase': 3 };
            return value === 3 ? { '/numeric': false } : {};
          },
        },
      },
      list: {
        type: 'array',
        allOf: [
          items('/numeric === true', 'number'),
          items('/numeric !== true', 'string'),
        ],
      },
    },
    [],
    { numeric: true, list: [4], phase: 0 },
  );
  root.find('/numeric')!.setValue(false);
  expect(root.find('/list')!.value).toEqual(['4']);
  root.find('/phase')!.setValue(1);
  expect(root.value).toEqual({ numeric: false, phase: 3, list: ['7'] });
  root.find('/numeric')!.setValue(true);
  expect(root.find('/list')!.value).toEqual([7]);
});
