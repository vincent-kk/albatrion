import { OPERATION_REPORT_VALUE_REFUSED } from '../../../../../structures/contract/constants/outcome';
import type { State } from '../../../../../structures/state/types/state';
import { formatPath } from '../../../../../structures/state/utils/address/formatPath';
import { readTypedPath } from '../../../../../structures/state/utils/address/readTypedPath';
import { readDefault } from './readDefault';

/**
 * Report that a default contains itself, once each time its field appears. The fields below that would take their part of
 * it say nothing of their own.
 * @param state - The state; `inputReports` gains the report.
 * @param id - A field that appears and could not take its default.
 */
export function reportCyclicDefault(state: State, id: number): void {
  if (readDefault(state, id) === undefined) return;
  (state.inputReports ??= []).push({
    kind: OPERATION_REPORT_VALUE_REFUSED,
    path: formatPath(readTypedPath(state, id)),
  });
}
