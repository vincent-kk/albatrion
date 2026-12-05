import type { BlueprintGate, BlueprintGateEdge } from '../../types/node';

/**
 * Extend each inherited gate's relative host position by one target edge.
 * @param gates - An ordered gate list relative to the parent frame.
 * @param edge - The kind of edge from the parent to the new target frame.
 * @returns An ordered gate list relative to the child, including its prerequisites.
 */
export function descendGateHosts(
  gates: readonly BlueprintGate[],
  edge: BlueprintGateEdge,
): readonly BlueprintGate[] {
  if (gates.length === 0) return gates;
  return gates.map((gate) =>
    Object.freeze({
      ...gate,
      evaluationReads: Object.freeze([...gate.evaluationReads]),
      hostEdges: Object.freeze([edge, ...gate.hostEdges]),
      ...(gate.appliesWhen && {
        appliesWhen: Object.freeze(descendGateHosts(gate.appliesWhen, edge)),
      }),
    }),
  );
}
