import type { BlueprintNode } from '../../../../blueprint';
import type { BoundDeclaration } from '../../types/boundDeclaration';

/**
 * Reduce the votes on the deciding row after bound facet selection.
 * @param template - The selected type row, including its own union routes
 * @param facets - Contributions selected for this address
 * @returns The behavior strategy for the current solution
 */
export function readSelectedStrategy(
  template: BlueprintNode,
  facets: readonly BoundDeclaration[],
): BlueprintNode['strategy'] {
  if (template.kind === 'virtual') return 'branch';
  if (
    template.kind !== 'object' &&
    template.kind !== 'array' &&
    !(template.kind === 'union' && template.hasUnionLayoutChildren)
  )
    return 'terminal';
  let hasTerminalVote = false;
  for (const { strategyVote } of facets) {
    if (strategyVote === 'branch') return 'branch';
    if (strategyVote === 'terminal') hasTerminalVote = true;
  }
  return hasTerminalVote ? 'terminal' : 'branch';
}
