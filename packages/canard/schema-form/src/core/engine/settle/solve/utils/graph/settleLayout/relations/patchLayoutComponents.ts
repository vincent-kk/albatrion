import type { Equation } from '../../../../types/equation';
import { stronglyConnected } from '../../stronglyConnected';
import type { LayoutPartition } from './layoutRelation';
import { mergeLayoutComponents } from './mergeLayoutComponents';
import { orderLayoutComponents } from './orderLayoutComponents';
import { splitLayoutComponents } from './splitLayoutComponents';

/**
 * Establish SCC membership and its two canonical orderings.
 * @param previous - Prior graph to repair, absent before the first layout
 * @param equations - Current occurrence order with stable binding keys
 * @param edges - Both directions have been installed before partitioning
 * @returns Forward and reverse traversal of the same partition
 */
export function patchLayoutComponents(
  previous: LayoutPartition | undefined,
  equations: readonly Equation[],
  edges: readonly (readonly number[])[],
) {
  const partition = previous
    ? mergeLayoutComponents(
        previous,
        equations,
        edges,
        splitLayoutComponents(
          previous,
          new Map(equations.map(({ rule }, ordinal) => [rule.key, ordinal])),
          edges,
        ),
      )
    : stronglyConnected(edges);
  return {
    get components() {
      return previous ? orderLayoutComponents(edges, partition, false) : partition;
    },
    get reverseComponents() {
      return orderLayoutComponents(edges, partition, true);
    },
  };
}
