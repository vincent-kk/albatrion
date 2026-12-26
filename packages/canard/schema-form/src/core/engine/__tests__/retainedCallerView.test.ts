import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import { ValidationMode } from '../foundations/types/state';

it('reads the cleared object from a completed whole write inside a batch', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        o: {
          type: 'object',
          controls: { active: '/open === true' },
          properties: { amount: { type: 'number', default: 5 } },
        },
      },
    },
    defaultValue: { open: true, o: { amount: 1 } },
    validationMode: ValidationMode.None,
  });
  const host = root.find('/o')!;
  const seen: unknown[] = [];
  root.batch(() => {
    root.setValue({ open: true });
    host.setValue((previous: unknown) => {
      seen.push(previous, host.value, root.find('/o/amount')!.value);
      return { amount: 7 };
    });
  });
  expect(seen).toEqual([undefined, undefined, undefined]);
  expect(host.value).toEqual({ amount: 7 });
});
