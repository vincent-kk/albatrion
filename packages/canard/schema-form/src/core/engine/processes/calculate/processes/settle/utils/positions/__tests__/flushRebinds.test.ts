import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { isArrayNode } from '@/schema-form/core/surface';

import type * as readers from '../../readers/toggleReader';

const joins = vi.hoisted(() => [] as boolean[]);
vi.mock('../../readers/toggleReader', async (load) => {
  const { toggleReader } = await load<typeof readers>();
  return {
    toggleReader: (...call: Parameters<typeof toggleReader>) => {
      joins.push(call[3]);
      toggleReader(...call);
    },
  };
});

it('registers every cell at its new place before it takes one off its old place', () => {
  const number = { type: 'number' } as const;
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        box: { type: 'array', items: number },
        first: { ...number, controls: { derived: '/box/0' } },
        second: { ...number, controls: { derived: '/box/1' } },
      },
    },
    defaultValue: { box: [1, 2] },
  });
  const box = root.find('/box');
  if (!box || !isArrayNode(box)) throw new Error('Expected an array');
  joins.length = 0;
  void box.insert(0, 3);
  expect(root.outputValue).toEqual({ box: [3, 1, 2], first: 3, second: 1 });
  expect(joins).toEqual([true, true, false, false]);
});
