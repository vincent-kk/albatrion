import type { BlueprintGateEdge } from '../../../../../../structures/blueprint';
import type { HostInput } from '../../../../structures/contract/types/graphInput';
import { VIRTUAL_MEMBER_GATE_EDGE } from '../../constants/gateEdge';

/**
 * Turn the frame edges from a target up to a rule's host into a climb over occurrences. A `virtual-member`
 * edge leads from a member to its group's frame, which sits beside the member under the same owner: followed by
 * the group's `virtual` edge it is one climb to the owner; as the last edge it names the group as the host.
 * @param hostEdges - Edges from the target frame to the host frame, target first
 * @param group - Name of the group a `virtual-member` edge enters; required when one is the last edge
 * @returns The host relative to the target
 */
export function readHost(
  hostEdges: readonly BlueprintGateEdge[],
  group?: string,
): HostInput {
  let climbSteps = 0;
  for (let index = 0; index < hostEdges.length; index++) {
    climbSteps++;
    if (hostEdges[index] !== VIRTUAL_MEMBER_GATE_EDGE) continue;
    if (index === hostEdges.length - 1) {
      if (group === undefined)
        throw new Error('A gate hosted at a virtual group needs the group name');
      return { climbSteps, group };
    }
    index++;
  }
  return { climbSteps };
}
