import {
  OPERATION_REPORT_FAILURE,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';
import { REPORT_SOURCE_INJECTION } from '@/schema-form/core/engine/processes/calculate/structures/state/constants/reportSource';

import { EMPTY_LIST } from '../../../../structures/state/constants/empty';
import type { EngineState } from '../../../../structures/state/types/engineState';
import type { OperationReports, PlacedReport } from '../../../../structures/state/types/operationReports';
import type { State } from '../../../../structures/state/types/state';
import { collectFailureReports } from './collectFailureReports';
import { collectInjectionReports } from './collectInjectionReports';

/**
 * Collect the refused writes and the pending failures of handlers and declarations, which `orderGateReports` puts in order.
 * @param engineState - The engine after the settlement, committed or about to be discarded.
 * @param state - The settled state and its pending report sources, when any.
 * @param previousOperation - The operation number on entry, undefined when mounting.
 * @returns The surviving reports, or undefined when none survived.
 */
export function collectOperationReports(
  engineState: EngineState,
  state: State,
  previousOperation?: number,
): OperationReports | undefined {
  const sources = state.reportSources;
  let warnings = state.inputReports;
  if (state.refusedWrites) (warnings ??= []).push(...state.refusedWrites);
  if (!sources) return warnings && { warnings, failures: EMPTY_LIST };
  const failures: PlacedReport[] = [];
  if (
    sources.has(REPORT_SOURCE_INJECTION) &&
    state.operation !== previousOperation
  )
    failures.push(...collectInjectionReports(engineState));
  if (sources.has(OPERATION_REPORT_FAILURE))
    failures.push(...collectFailureReports(engineState));
  if (!warnings && !failures.length) return undefined;
  return { warnings: warnings ?? EMPTY_LIST, failures };
}
