import type { BlueprintGate } from '../../../../blueprint';
import type { GateFrame } from '../../types/boundDeclaration';

/**
 * Follow the gate's relative edges to its concrete host.
 * @param gate - Condition carrying its position relative to its declaration.
 * @param target - Frame receiving the declaration.
 * @returns Pointer anchoring the condition's reads at this occurrence.
 */
export function readGateHost(gate: BlueprintGate, target: GateFrame): string {
  let frame = target;
  for (const _edge of gate.hostEdges) frame = frame.parent!;
  return frame.pointer;
}
