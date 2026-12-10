import { sameModelValue } from '../../../../utils/readings/sameModelValue';
import { verifyTrace } from '../../../../../utils/trace/verifyTrace';
import type { CheckpointBranch } from '../candidate/children/CheckpointBranch';
import type { CandidateChildBindings } from '../candidate/children/candidateBranch';
import { sameCandidateLayouts } from '../candidate/rows/sameCandidateLayouts';

/**
 * Decide whether a kept branch proof equals one just computed, member by member: layouts by their
 * bindings, the opening by value, and every other member by identity.
 * @param kept - The proof recorded with the reopened range
 * @param computed - The proof of this projection
 * @param layouts - The bound layouts `computed.layouts` was read from
 * @returns Whether the kept proof may stand for the computed one
 */
export function sameBranchProof(
  kept: CheckpointBranch,
  computed: CheckpointBranch,
  layouts: CandidateChildBindings['layouts'],
): boolean {
  return verifyTrace(readProofMembers(kept), readProofMembers(computed)) &&
    (kept.shape.opening === computed.shape.opening ||
      sameModelValue(kept.shape.opening, computed.shape.opening, true)) &&
    sameCandidateLayouts(kept.layouts, layouts);
}

/** List the members of a proof compared by identity; each required name is one member. */
function readProofMembers(proof: CheckpointBranch): unknown[] {
  const { shape, requiredNames } = proof;
  return [
    proof.ancestors, proof.replayChildren, proof.frontier, proof.hasTransientInputs,
    shape.template, shape.isObjectBranch, shape.isArrayBranch, shape.boundLength, shape.requestedLength,
    requiredNames?.length, ...(requiredNames ?? []),
  ];
}
