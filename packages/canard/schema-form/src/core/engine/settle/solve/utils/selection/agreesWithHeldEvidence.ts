import type { GateProof } from '../../types/checkpointRegister';
import { GateProofField } from '../../types/checkpointRegister';
import type { ProjectionState } from '../../types/projectionState';
import { readSelectedHostLifetime } from './agreesWithHeldEvidence/readSelectedHostLifetime';

/**
 * Decide whether a decision register may keep its held result (MODEL.md: an equation may use its
 * successful result when its binding and every consumed fact agree with this evaluation).
 * @param state - Layout relation whose candidate pages name a provisional host's lifetime
 * @param held - Evidence of the held successful result, absent after a failure or suppression
 * @param proof - Evidence of this evaluation, laid out with the same binding header
 * @param isSameFact - Agreement of two facts at one position: identity for a condition, whose fresh
 * compound reading is retried instead; content for a flag, as the model's reference compares
 * @returns Whether every fact agrees; a held host without a lifetime takes the one the pages
 * allocated for the same slot and template
 */
export function agreesWithHeldEvidence(
  state: ProjectionState,
  held: GateProof | undefined,
  proof: GateProof,
  isSameFact: (left: unknown, right: unknown) => boolean = Object.is,
): held is GateProof {
  if (!held || held.length !== proof.length) return false;
  const instance = held[GateProofField.HostInstance] ?? readSelectedHostLifetime(
    state.layoutRelation?.candidate?.pages, held[GateProofField.HostSlot], held[GateProofField.HostTemplate],
  );
  return proof.every((fact, index) =>
    isSameFact(fact, index === GateProofField.HostInstance ? instance : held[index]));
}
