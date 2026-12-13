// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { BoundGate } from '../../../../../types/boundGate';
import type { ProjectionState } from '../../../../../types/projectionState';

/**
 * Check a clause's selection using only decisions from the current calculation.
 * @param state - Local decision registers
 * @param occurrence - Concrete clause, including containing selection prerequisites
 * @param checked - Optional results scoped to one check of the current decisions
 * @returns Whether the clause permits its target contribution
 */
export const isGateSelected = (
  state: ProjectionState,
  occurrence: BoundGate,
  checked?: Map<BoundGate, boolean>,
): boolean => {
  const previous = checked?.get(occurrence);
  if (previous !== undefined) return previous;
  const selected =
    occurrence.prerequisites.every((gate) =>
      isGateSelected(state, gate, checked),
    ) &&
    state.decisions.get(occurrence.key) ===
      (occurrence.gate.isNegated !== true);
  checked?.set(occurrence, selected);
  return selected;
};
