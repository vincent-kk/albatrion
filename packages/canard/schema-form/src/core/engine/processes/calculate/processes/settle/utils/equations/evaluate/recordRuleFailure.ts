import {
  OPERATION_REPORT_FAILURE,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import { THREW } from '../../../constants/threw';
import type { State } from '../../../../../structures/state/types/state';
import { markReportSource } from '../../reports/markReportSource';

/**
 * Record why a rule threw, under its occurrence, so that each row of an array reports its own failure.
 * @param state - The state inside the operation; gains the cause and schedules the report.
 * @param id - The failing evaluation occurrence.
 * @param cause - The thrown value.
 * @param isContractGate - Whether the occurrence is a condition, whose failures are kept apart.
 * @returns The thrown marker for the failed evaluation.
 */
export function recordRuleFailure(state: State, id: number, cause: unknown, isContractGate: boolean): typeof THREW {
  if (isContractGate) (state.gateFailures ??= new Map()).set(id, cause);
  else (state.ruleFailures ??= new Map()).set(id, cause);
  markReportSource(state, OPERATION_REPORT_FAILURE);
  if (state.instrument) state.instrument.throws++;
  return THREW;
}
