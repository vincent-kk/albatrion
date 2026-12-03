import { createFlatSchema } from './createFlatSchema';
import { createFlatValue } from './createFlatValue';
import { requireNode } from './requireNode';
import type { Scenario } from './types';

/**
 * Measure a fixed derived loop while one discovery step adds an array item.
 * @param fieldCount - Number of unrelated numeric leaves
 * @returns A narrow write that changes two formulas and grows one derived array
 */
export function createLoopDiscovery(fieldCount: number): Scenario {
  return {
    description:
      'n unrelated leaves grow beside two mutually dependent formulas and one derived array that adds one item.',
    schema: createFlatSchema(fieldCount, undefined, {
      limit: { type: 'number' },
      a: {
        type: 'number',
        controls: { derived: 'Math.min((../b ?? 0) + 1, ../limit)' },
      },
      b: { type: 'number', controls: { derived: '../a ?? 0' } },
      list: {
        type: 'array',
        items: { type: 'number' },
        controls: { derived: '../limit > 1 ? [7] : []' },
      },
    }),
    initialValue: {
      limit: 1,
      a: 1,
      b: 1,
      list: [],
      ...createFlatValue(fieldCount, 0),
    },
    prepare(root) {
      const limit = requireNode(root, '/limit');
      return () => limit.setValue(2);
    },
  };
}
