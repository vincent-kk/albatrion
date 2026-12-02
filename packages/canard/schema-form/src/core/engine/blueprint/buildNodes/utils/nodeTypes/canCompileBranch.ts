import type { BlueprintNode } from '../../../types/node';

/**
 * Decide whether the template needs potential child bindings.
 * @param node - Template with its declaration votes and intrinsic kind.
 * @returns Whether a branch layout has to be available.
 */
export function canCompileBranch(node: BlueprintNode): boolean {
  if (node.strategy === 'branch') return true;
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
