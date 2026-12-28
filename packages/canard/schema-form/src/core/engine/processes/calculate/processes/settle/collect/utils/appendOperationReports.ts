import {
  OPERATION_REPORT_FAILURE,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';
import { REPORT_SOURCE_INJECTION } from '@/schema-form/core/engine/processes/calculate/structures/state/constants/reportSource';

import type { Report } from '../../../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../../../structures/state/types/engineState';
import type { State } from '../../../../structures/state/types/state';
import { collectFailureReports } from './collectFailureReports';
import { collectInjectionReports } from './collectInjectionReports';

/**
 * Collect the refused writes, then the pending failures of handlers and declarations, which `orderGateReports` ranks.
 * @param engineState - The engine after the settlement, committed or about to be discarded.
 * @param state - The settled state and its pending report sources, when any.
 * @param previousOperation - The operation number on entry, undefined when mounting.
 * @returns Surviving reports, with caller reports first, or undefined when none survived.
 */
export function appendOperationReports(
  engineState: EngineState,
  state: State,
  previousOperation?: number,
): Report[] | undefined {
  const sources = state.reportSources;
  let reports = state.inputReports;
  if (state.refusedWrites) (reports ??= []).push(...state.refusedWrites);
  if (!sources) return reports;
  const changed = state.operation !== previousOperation;
  const injectionReports =
    sources.has(REPORT_SOURCE_INJECTION) && changed
      ? collectInjectionReports(engineState)
      : undefined;
  const failures = sources.has(OPERATION_REPORT_FAILURE)
    ? collectFailureReports(engineState)
    : undefined;
  if (injectionReports?.length) (reports ??= []).push(...injectionReports);
  if (failures?.length) (reports ??= []).push(...failures);
  return reports;
}
