import type {
  BlueprintGate,
  BlueprintGateEdge,
} from '../../../../../../structures/blueprint';

/**
 * Rebase gates written relative to a parent frame onto a child frame by adding the edge between them, owner
 * conditions included.
 * @param gates - Gates relative to the parent frame
 * @param edge - Kind of the edge from the parent to the child
 * @returns New frozen gates relative to the child, in the same order
 */
export function descendGates(
  gates: readonly BlueprintGate[],
  edge: BlueprintGateEdge,
): readonly BlueprintGate[] {
  if (gates.length === 0) return gates;
  return gates.map((gate) =>
    Object.freeze({
      ...gate,
      hostEdges: Object.freeze([edge, ...gate.hostEdges]),
      ...(gate.appliesWhen && { appliesWhen: descendGates(gate.appliesWhen, edge) }),
    }),
  );
}
