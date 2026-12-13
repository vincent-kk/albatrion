// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { BlueprintGate } from '../../../../../../../blueprint/index';

/**
 * Identify an authored literal that adds no work to a condition register.
 * @param gate - Clause retained in the template and its authored rule lineage.
 * @returns Whether its truth and applicability are already known.
 */
export function isUnconditionalGate(gate: BlueprintGate): boolean {
  return (
    gate.kind === 'active' &&
    gate.condition === true &&
    gate.isNegated !== true &&
    gate.appliesWhen === undefined
  );
}
