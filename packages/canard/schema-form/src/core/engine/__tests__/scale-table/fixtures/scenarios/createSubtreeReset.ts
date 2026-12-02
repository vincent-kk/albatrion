import { createFlatSchema } from './createFlatSchema';
import { createFlatValue } from './createFlatValue';
import { requireNode } from './requireNode';
import type { Scenario } from './types';

/**
 * Grow unrelated leaves around a fixed dirty subtree.
 * @param fieldCount - Number of flat siblings outside the reset scope
 * @returns Reset of the dirty branch to its fully supplied load snapshot
 */
export function createSubtreeReset(fieldCount: number): Scenario {
  const scopeSize = 16;
  const replacement = createFlatValue(scopeSize, 1);
  return {
    description:
      'n flat siblings grow with fixed d=2, a 16-field reset scope, no defaults and fixed c.',
    schema: createFlatSchema(fieldCount, undefined, {
      scope: createFlatSchema(scopeSize),
    }),
    initialValue: {
      scope: createFlatValue(scopeSize, 0),
      ...createFlatValue(fieldCount, 0),
    },
    prepare(root) {
      const scope = requireNode(root, '/scope');
      if (!scope.resetSubtree) throw new Error('Subtree reset is unavailable');
      scope.setValue(replacement);
      return () => scope.resetSubtree!();
    },
  };
}
