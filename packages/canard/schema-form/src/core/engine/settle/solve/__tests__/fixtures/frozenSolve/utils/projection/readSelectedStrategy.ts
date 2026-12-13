// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { BlueprintNode } from '../../../../../../../blueprint/index';
import type { NodeStrategy } from '../../../../../../../types/strategy';
import { hasBranchLayout } from '../../../../../../../utils/nodeIdentity/hasBranchLayout';
import { readStrategyVote } from '../../../../../../../utils/nodeIdentity/readStrategyVote';
import type { BoundDeclaration } from '../../../../../types/boundDeclaration';

/**
 * Reduce the votes on the deciding row after bound facet selection.
 * @param template - The selected type row, including its own union routes
 * @param facets - Contributions selected for this address
 * @returns The behavior strategy for the current solution
 */
export function readSelectedStrategy(
  template: BlueprintNode,
  facets: readonly BoundDeclaration[],
): NodeStrategy {
  if (template.kind === 'virtual') return 'branch';
  return hasBranchLayout(template.kind, template.hasUnionLayoutChildren)
    ? readStrategyVote(facets)
    : 'terminal';
}
