// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { BlueprintGate } from '../../../../../../../blueprint/index';
import type { GateFrame } from '../../../../../types/boundDeclaration';

/**
 * Follow the gate's relative edges to its concrete host.
 * @param gate - Condition carrying its position relative to its declaration.
 * @param target - Frame receiving the declaration.
 * @returns Pointer anchoring the condition's reads at this occurrence.
 * @throws Error when the target has fewer enclosing frames than the gate requires.
 */
export function readGateHost(gate: BlueprintGate, target: GateFrame): string {
  let frame = target;
  for (const _edge of gate.hostEdges) {
    if (!frame.parent)
      throw new Error(
        `Gate ${gate.schemaPath} cannot reach its host from ${target.pointer || '(root)'}`,
      );
    frame = frame.parent;
  }
  return frame.pointer;
}
