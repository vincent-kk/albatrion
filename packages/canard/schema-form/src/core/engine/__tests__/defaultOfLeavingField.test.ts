import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';
import { ValidationMode } from '../foundations/types/state';

it.each([
  ['', {}],
  [' and writes the same value', { '/value': 'filled' }],
])('keeps the default of a field whose handler hides it%s', (_title, echo) => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        value: {
          type: 'string',
          default: 'filled',
          controls: {
            active: '../open === true',
            inject: (value: unknown) =>
              value === 'filled' ? { '/open': false, ...echo } : undefined,
          },
        },
      },
    } as AuthoredSchema,
    defaultValue: { open: false },
    validationMode: ValidationMode.None,
  });
  root.find('/open')!.setValue(true);
  expect(root.outputValue).toEqual({ open: false });
  expect(root.find('/value')).toBeNull();
  expect(root.inactiveValues).toEqual([{ path: '/value', value: 'filled' }]);
});
