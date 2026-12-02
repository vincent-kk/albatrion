import { createFlatSchema } from './createFlatSchema';
import { createFlatValue } from './createFlatValue';
import { requireNode } from './requireNode';
import type { Scenario } from './types';

/**
 * Reset a subtree whose size grows with n, under a root with one fixed sibling.
 * @param fieldCount - Number of numbered fields in the reset scope
 * @returns Reset of a dirty branch to a fully supplied load snapshot
 */
export function createSubtreeReset(fieldCount: number): Scenario {
  const replacement = createFlatValue(fieldCount, 1);
  return {
    schema: {
      type: 'object',
      properties: {
        scope: createFlatSchema(fieldCount),
        sibling: { type: 'number' },
      },
    },
    initialValue: { scope: createFlatValue(fieldCount, 0), sibling: 7 },
    prepare(root) {
      const scope = requireNode(root, '/scope');
      if (!scope.resetSubtree) throw new Error('Subtree reset is unavailable');
      scope.setValue(replacement);
      return () => scope.resetSubtree!();
    },
  };
}
