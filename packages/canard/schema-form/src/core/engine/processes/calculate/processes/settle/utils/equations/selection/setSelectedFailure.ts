import {
  OPERATION_REPORT_FAILURE,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import { markReportSource } from '../../reports/markReportSource';
import type { ExpressionInput } from '../../../../../structures/contract/types/graphInput';
import type { State } from '../../../../../structures/state/types/state';

/**
 * Set or clear one selected derived rule's operation failure.
 * @param state - The mounted state.
 * @param id - The mounted leaf occurrence.
 * @param expression - The selected author's expression.
 * @param result - A failed evaluation's cause, or undefined when the same rule evaluated normally.
 */
export function setSelectedFailure(state: State, id: number, expression: ExpressionInput, result?: { cause: unknown }): void {
  if (!state.graph.contractGates) return;
  const existing = state.selectedFailures?.get(id);
  if (!result) {
    existing?.delete(expression);
    if (existing?.size === 0) state.selectedFailures!.delete(id);
    return;
  }
  const entries = existing ?? new Map();
  entries.set(expression, result.cause);
  (state.selectedFailures ??= new Map()).set(id, entries);
  markReportSource(state, OPERATION_REPORT_FAILURE);
}
