import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { isArrayNode } from '@/schema-form/core/surface';

import type * as comparing from '../enqueueChangedReaders/compareAddress';

/** Whether each compared occurrence had ended by then. */
const compared = vi.hoisted(() => [] as boolean[]);
vi.mock('../enqueueChangedReaders/compareAddress', async (load) => {
  const { compareAddress } = await load<typeof comparing>();
  return {
    compareAddress: (...call: Parameters<typeof compareAddress>) => {
      const [state, id] = call;
      compared.push(state.work.endedOccurrences.has(id));
      compareAddress(...call);
    },
  };
});

it('compares no address of a row that has ended', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: { type: 'array', items: { type: 'number' } },
    defaultValue: [1],
  });
  if (!isArrayNode(root)) throw new Error('Expected an array');
  compared.length = 0;
  void root.remove(0);
  expect(compared).toContain(false);
  expect(compared).not.toContain(true);
});
