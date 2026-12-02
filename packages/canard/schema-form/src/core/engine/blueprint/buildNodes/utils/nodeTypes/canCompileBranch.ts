import type { AnalysisContext } from '../../../types/analysis';
import type { BlueprintNode } from '../../../types/node';

/**
 * Decide whether the template needs potential child bindings.
 * @param context - Construction mode for this blueprint.
 * @param node - Template with its declaration votes and intrinsic kind.
 * @returns Whether a branch layout has to be available.
 */
export function canCompileBranch(
  context: AnalysisContext,
  node: BlueprintNode,
): boolean {
  if (node.strategy === 'branch') return true;
  if (!context.options.useSelectedStrategy) return false;
  if (
    node.kind !== 'object' &&
    node.kind !== 'array' &&
    !node.hasUnionLayoutChildren
  )
    return false;
  const [only] = node.declarations;
  return !(
    node.declarations.length === 1 &&
    only.role === 'declaration' &&
    only.gates.length === 0 &&
    only.strategyVote === 'terminal'
  );
}
