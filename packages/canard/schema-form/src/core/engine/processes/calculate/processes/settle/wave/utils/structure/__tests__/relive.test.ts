import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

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
