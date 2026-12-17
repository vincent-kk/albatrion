import {
  OPERATION_REPORT_FAILURE,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import { THREW } from '../../../constants/threw';
import type { State } from '../../../../../structures/state/types/state';
import { markReportSource } from '../../reports/markReportSource';

/**
 * Schedule surviving failure collection after a rule throws.
 * @param state - The operation holding the recorded failures.
 * @param id - The failing evaluation occurrence.
 * @param cause - The thrown value.
 * @param isContractGate - Whether the occurrence records a direct gate failure in core state.
 * @returns The thrown marker for the failed evaluation.
 */
export function recordRuleFailure(state: State, id: number, cause: unknown, isContractGate: boolean): typeof THREW {
  if (isContractGate) (state.gateFailures ??= new Map()).set(id, cause);
  if (isContractGate || state.template[id] === state.graph) markReportSource(state, OPERATION_REPORT_FAILURE);
  if (state.instrument) state.instrument.throws++;
  return THREW;
}
