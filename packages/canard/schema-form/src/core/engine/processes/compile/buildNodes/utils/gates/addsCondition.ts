import { isUnconditional } from '../../../../../structures/blueprint';
import type { BlueprintGate } from '../../../../../structures/blueprint';

/**
 * Tell whether a condition chooses a piece in what holds it. A literal `active: true` chooses nothing.
 * @param gates - The conditions of the piece, those it inherits first.
 * @param inherited - The conditions of what holds it.
 */
export const addsCondition = (
  gates: readonly BlueprintGate[],
  inherited: readonly BlueprintGate[],
): boolean =>
  gates.slice(inherited.length).some((gate) => !isUnconditional(gate));
