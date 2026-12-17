import {
  OPERATION_REPORT_FAILURE,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import { THREW } from '../../../constants/threw';
import type { Form } from '../../../../../structures/state/types/form';
import { markReportSource } from '../../reports/markReportSource';

/**
 * Schedule surviving failure collection after a rule throws.
 * @param form - The operation holding the recorded failures.
 * @param id - The failing evaluation occurrence.
 * @param cause - The thrown value.
 * @param isContractGate - Whether the occurrence records a direct gate failure in core state.
 * @returns The thrown marker for the failed evaluation.
 */
export function recordRuleFailure(form: Form, id: number, cause: unknown, isContractGate: boolean): typeof THREW {
  if (isContractGate) (form.gateFailures ??= new Map()).set(id, cause);
  if (isContractGate || form.template[id] === form.graph) markReportSource(form, OPERATION_REPORT_FAILURE);
  if (form.instrument) form.instrument.throws++;
  return THREW;
}
