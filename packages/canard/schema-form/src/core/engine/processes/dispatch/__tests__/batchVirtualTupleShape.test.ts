import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

it.each([false, true])(
  'settles the virtual tuple before the caller shortens it (sibling write=%s)',
  (withSibling) => {
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: {
          a: { type: 'string' },
          b: { type: 'string' },
          c: { type: 'number' },
        },
        options: { virtual: { pair: { fields: ['a', 'b'] } } },
      },
      defaultValue: { a: 'oldA', b: 'oldB', c: 0 },
    });
    const pair = root.find('/pair')!;
    const tuple = ['x', 'y'];

    expect(() =>
      root.batch(() => {
        pair.setValue(tuple);
        if (withSibling) root.find('/c')!.setValue(1);
        tuple.pop();
      }),
    ).not.toThrow();
    expect(root.value).toEqual({ a: 'x', b: 'y', c: withSibling ? 1 : 0 });
  },
);
