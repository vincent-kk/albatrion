import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import {
  OPERATION_REPORT_FAILURE,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { Report } from '../../../../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import { orderByLayout } from '../../../utils/lifetimes/orderByLayout';
import { readFailureAddress } from './readFailureAddress';

/**
 * Collect runtime failures of selected formula identities in field layout order.
 * @param engineState - The mounted state and its lifetime refs.
 * @returns Each formula failure still recorded at the boundary.
 */
export function collectSelectedFailures(engineState: EngineState): Extract<Report, { kind: 'failure' }>[] {
  const state = engineState.state;
  if (!state?.selectedFailures?.size) return [];
  const reports: Extract<Report, { kind: 'failure' }>[] = [];
  const ordered = orderByLayout(state, [], new Set(state.selectedFailures.keys()));
  for (const id of ordered) {
    const host = readFailureAddress(engineState, state, id);
    for (const [expression, cause] of state.selectedFailures.get(id)!)
      reports.push({ kind: OPERATION_REPORT_FAILURE, subject: CONTROL_KEY.derived, host, schemaPath: expression.schemaPath, cause });
  }
  return reports;
}
