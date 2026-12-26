import type { FieldFacts } from '../../../../../../structures/graph/types/compiledGraph';

/**
 * Check whether the declaration has its own activation condition or an inherited one.
 * @param facts - The compiled declaration facts.
 * @returns Whether a gate can hide the declaration.
 */
export function hasGate(facts: FieldFacts): boolean {
  return facts.selections.some(({ gates }) => gates.length > 0);
}
