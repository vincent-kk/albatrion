import { verifyTrace } from '../../../../utils/trace/verifyTrace';
import type { GateProof } from '../../types/checkpointRegister';
import { GateProofField } from '../../types/checkpointRegister';
import type { ProjectionState } from '../../types/projectionState';
import { readSelectedHostLifetime } from './agreesWithHeldEvidence/readSelectedHostLifetime';

/**
 * Decide whether a decision register may keep its held result (MODEL.md: an equation may use its
 * successful result when its binding and every consumed fact agree with this evaluation). A fact
 * agrees when it is the same object or the same primitive, for a gate and a flag alike.
 * @param state - Layout relation whose candidate pages name a provisional host's lifetime
 * @param held - Evidence of the held successful result, absent after a failure or suppression
 * @param proof - Evidence of this evaluation, laid out with the same binding header
 * @returns Whether every fact agrees; a held host without a lifetime takes the one the pages
 * allocated for the same slot and template
 */
export function agreesWithHeldEvidence(
  state: ProjectionState,
  held: GateProof | undefined,
  proof: GateProof,
): held is GateProof {
  if (!held) return false;
  if (held[GateProofField.HostInstance] != null) return verifyTrace(held, proof);
  const instance = readSelectedHostLifetime(
    state.layoutRelation?.candidate?.pages, held[GateProofField.HostSlot], held[GateProofField.HostTemplate],
  );
  return verifyTrace(
    held.map((fact, index) => (index === GateProofField.HostInstance ? instance : fact)),
    proof,
  );
}
