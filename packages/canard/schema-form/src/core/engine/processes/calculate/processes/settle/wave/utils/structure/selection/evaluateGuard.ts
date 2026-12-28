import { GUARD_CONDITION_KEY } from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/conditions';
import { OPERATION_REPORT_FAILURE } from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import type { State } from '../../../../../../structures/state/types/state';
import { THREW } from '../../../../constants/threw';
import { markReportSource } from '../../../../utils/reports/markReportSource';
import { invokeGuard } from '../../../../utils/selections/invokeGuard';

/**
 * Invoke a validator condition and record its current failure, if any.
 * @param state - The state with its mount service and operation failures.
 * @param id - The validator condition's occurrence.
 * @param gate - The authored condition.
 * @param reads - What the condition read, its arguments first in authored order.
 * @returns True, false, undefined for neither branch, or THREW for neither with a diagnostic.
 */
export function evaluateGuard(
  state: State,
  id: number,
  gate: GateInput,
  reads: readonly unknown[],
): boolean | undefined | typeof THREW {
  if (!(GUARD_CONDITION_KEY in gate.condition)) return undefined;
  try {
    const decision = invokeGuard(state.guard, gate, reads);
    state.gateFailures?.delete(id);
    return decision;
  } catch (cause) {
    if (state.graph.contractGates) {
      (state.gateFailures ??= new Map()).set(id, cause);
      markReportSource(state, OPERATION_REPORT_FAILURE);
    }
    if (state.instrument) state.instrument.throws++;
    return THREW;
  }
}
