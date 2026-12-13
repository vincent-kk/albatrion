import { CONTROL_KEY } from '@/schema-form/core/engine/constants/controlKey';

import {
  OPERATION_REPORT_FAILURE,
} from '@/schema-form/core/engine/settle/constants/outcome';

import type { Report } from '../../../../../../types/engineContract/operationOutcome';
import type { EngineState } from '../../../../../types/engineState';
import { orderByLayout } from '../lifetimes/orderByLayout';
import { readFailureAddress } from './readFailureAddress';

/**
 * Collect runtime failures of selected formula identities in field layout order.
 * @param state - The mounted form and its lifetime refs.
 * @returns Each formula failure still recorded at the boundary.
 */
export function collectSelectedFailures(state: EngineState): Extract<Report, { kind: 'failure' }>[] {
  const form = state.form;
  if (!form?.selectedFailures?.size) return [];
  const reports: Extract<Report, { kind: 'failure' }>[] = [];
  const ordered = orderByLayout(form, [], new Set(form.selectedFailures.keys()));
  for (const id of ordered) {
    const host = readFailureAddress(state, form, id);
    for (const [expression, cause] of form.selectedFailures.get(id)!)
      reports.push({ kind: OPERATION_REPORT_FAILURE, subject: CONTROL_KEY.derived, host, schemaPath: expression.schemaPath, cause });
  }
  return reports;
}
