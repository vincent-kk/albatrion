import {
  GUARD_CONDITION_KEY,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/conditions';

import {
  OPERATION_REPORT_FAILURE,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import { markReportSource } from '../../../utils/reports/markReportSource';
import type { GateInput } from '../../../../../structures/contract/types/formInput';
import { invokeGuard } from '../../../utils/selections/invokeGuard';
import { THREW } from '../../../constants/threw';
import type { Form } from '../../../../../structures/state/types/form';

/**
 * Invoke a validator condition and record its current failure, if any (MODEL 228).
 * @param form - The form with its mount service and operation failures.
 * @param id - The validator condition's occurrence.
 * @param gate - The authored condition.
 * @param reads - Values in the condition's authored order.
 * @returns True, false, undefined for neither branch, or THREW for neither with a diagnostic.
 */
export function evaluateGuard(form: Form, id: number, gate: GateInput, reads: readonly unknown[]): boolean | undefined | typeof THREW {
  if (!(GUARD_CONDITION_KEY in gate.condition)) return undefined;
  try {
    const decision = invokeGuard(form.guard, gate, reads);
    form.gateFailures?.delete(id);
    return decision;
  } catch (cause) {
    if (form.graph.contractGates) {
      (form.gateFailures ??= new Map()).set(id, cause);
      markReportSource(form, OPERATION_REPORT_FAILURE);
    }
    if (form.instrument) form.instrument.throws++;
    return THREW;
  }
}
