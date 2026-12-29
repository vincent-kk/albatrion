import type { BlueprintGate } from '../../../../../../../../structures/blueprint';
import type { AdmissionVerdict } from '../../../../../types/admission';

/** Ask that a condition does not hold. No piece is chosen while no condition is decided, so this counts as passed then. */
const refuse = ({ isNegated, ...gate }: BlueprintGate): BlueprintGate =>
  Object.freeze({ ...gate, isNegated: !isNegated, isAssumed: true });

/**
 * Tell when a piece leaves its alternative alone, because one of its conditions does not hold.
 * @param gates - The conditions that choose the piece, outermost first. A later one is decided only where the earlier hold.
 * @returns Yes with the first condition that fails, no where all of them hold.
 */
export const judgeUnchosen = (
  gates: readonly BlueprintGate[],
): AdmissionVerdict => ({
  yes: gates.map((gate, index) => [...gates.slice(0, index), refuse(gate)]),
  no: [gates],
});
