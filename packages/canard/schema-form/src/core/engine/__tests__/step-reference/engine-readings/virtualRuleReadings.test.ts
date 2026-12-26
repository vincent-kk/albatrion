import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';

it.each([
  { data: { a: 1, b: 3 }, tuple: [1, 3] },
  { data: { a: 1 }, tuple: [1, undefined] },
  { data: {}, tuple: [undefined, undefined] },
])(
  'reads the virtual address as undefined in a rule with input $data',
  ({ data, tuple }) => {
    const { root } = startSceneRun(
      {
        schema: {
          type: 'object',
          options: { virtual: { group: { fields: ['a', 'b'] } } },
          properties: {
            a: { type: 'number' },
            b: { type: 'number' },
            seen: {
              type: 'boolean',
              controls: { derived: '../group === undefined' },
            },
          },
        },
      },
      data,
    );
    expect(root.find('/group')?.value).toEqual(tuple);
    expect(root.find('/seen')?.value).toBe(true);
  },
);
