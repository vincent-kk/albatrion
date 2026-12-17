import type { GateInput } from '../../../../../structures/contract/types/graphInput';
import { REFUSAL_GATE } from '../../../constants/compileRefusal';
import { CONDITION_EXPRESSION_KEY } from '../../../constants/gateCondition';

/**
 * Check that each selected condition and prerequisite has a resolvable host and read set.
 * @param gates - The contribution's conditions, including their prerequisite bindings.
 * @returns The ordinary gate refusal, or undefined when all conditions can be bound.
 */
export function readSelectionGateFeature(gates: readonly GateInput[]): string | undefined {
  return gates.some((gate) => gate.host.group !== undefined ||
    (CONDITION_EXPRESSION_KEY in gate.condition && !gate.condition.expression.exhaustive) ||
    readSelectionGateFeature(gate.prerequisites) !== undefined) ? REFUSAL_GATE : undefined;
}
