import type { BoundGate } from '../../types/boundGate';
import type { ProjectionState } from '../../types/projectionState';

/**
 * Check a clause's selection using only decisions from the current calculation.
 * @param state - Local decision registers
 * @param occurrence - Concrete clause, including containing selection prerequisites
 * @returns Whether the clause permits its target contribution
 */
export const isGateSelected = (
  state: ProjectionState,
  occurrence: BoundGate,
): boolean => {
  if (!occurrence.prerequisites.every((gate) => isGateSelected(state, gate)))
    return false;
  return (
    state.decisions.get(occurrence.key) === (occurrence.gate.isNegated !== true)
  );
};
