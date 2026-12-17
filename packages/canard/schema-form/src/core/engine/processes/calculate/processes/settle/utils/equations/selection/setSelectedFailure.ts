import {
  OPERATION_REPORT_FAILURE,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import { markReportSource } from '../../reports/markReportSource';
import type { ExpressionInput } from '../../../../../structures/contract/types/formInput';
import type { Form } from '../../../../../structures/state/types/form';

/**
 * Set or clear one selected derived rule's operation failure.
 * @param form - The mounted form.
 * @param id - The mounted leaf occurrence.
 * @param expression - The selected author's expression.
 * @param result - A failed evaluation's cause, or undefined when the same rule evaluated normally.
 */
export function setSelectedFailure(form: Form, id: number, expression: ExpressionInput, result?: { cause: unknown }): void {
  if (!form.graph.contractGates) return;
  const existing = form.selectedFailures?.get(id);
  if (!result) {
    existing?.delete(expression);
    if (existing?.size === 0) form.selectedFailures!.delete(id);
    return;
  }
  const entries = existing ?? new Map();
  entries.set(expression, result.cause);
  (form.selectedFailures ??= new Map()).set(id, entries);
  markReportSource(form, OPERATION_REPORT_FAILURE);
}
