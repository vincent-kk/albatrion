import {
  OPERATION_REPORT_BUDGET,
  OPERATION_REPORT_FAILURE,
  OPERATION_REPORT_INJECT_TARGET,
  OPERATION_REPORT_VIRTUAL_VALUES,
  OPERATION_REPORT_WRITE_REFUSED,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import {
  REPORT_SOURCE_INJECTION,
  REPORT_SOURCE_RECURSIVE,
} from '@/schema-form/core/engine/processes/calculate/structures/state/constants/reportSource';

import type { Report } from '../../../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../../../structures/state/types/engineState';
import type { State } from '../../../../structures/state/types/state';
import { collectBudgetReport } from './collectBudgetReport';
import { collectFailureReports } from './collectFailureReports';
import { collectInjectionReports } from './collectInjectionReports';

type Failure = Extract<Report, { kind: 'failure' }>;

/**
 * Drain pending reaction warnings, declaration failures and settlement errors (MODEL 432, 434).
 * @param engineState - The engine after choosing and installing the checkpoint.
 * @param state - The settled state and its pending report sources, when any.
 * @param previousOperation - The operation number on entry, undefined when mounting.
 * @returns Surviving reports, with caller and departure reports first, or undefined when none survived.
 */
export function appendOperationReports(engineState: EngineState, state: State, previousOperation?: number): Report[] | undefined {
  const sources = state.reportSources;
  let reports = state.inputReports;
  if (!sources) return reports;
  const changed = state.operation !== previousOperation;
  const injectionReports = sources.has(REPORT_SOURCE_INJECTION) && changed ? collectInjectionReports(engineState) : undefined;
  const failures = sources.has(OPERATION_REPORT_FAILURE) ? collectFailureReports(engineState) : undefined;
  if (injectionReports?.length) {
    (reports ??= []).push(...orderInjectionReports(engineState, injectionReports, failures));
  } else if (failures?.length) {
    (reports ??= []).push(...failures);
  }
  if (sources.has(REPORT_SOURCE_RECURSIVE) && changed && state.recursiveInputRefusal)
    (reports ??= []).push(state.recursiveInputRefusal);
  if (sources.has(OPERATION_REPORT_BUDGET) && (state.injections ? changed : previousOperation !== undefined)) {
    const budget = collectBudgetReport(state);
    if (budget) (reports ??= []).push(budget);
  }
  sources.clear();
  // An input that leaves the previous budget error in place can still publish it.
  if (state.error !== null) sources.add(OPERATION_REPORT_BUDGET);
  else state.reportSources = undefined;
  return reports;
}

/** Keep reaction warnings before reports ranked by the authored host declaration. */
function orderInjectionReports(engineState: EngineState, reports: readonly Report[], failures: readonly Failure[] | undefined): Report[] {
  const ordered = reports.filter((report) => report.kind === OPERATION_REPORT_FAILURE || report.kind === OPERATION_REPORT_INJECT_TARGET || report.kind === OPERATION_REPORT_VIRTUAL_VALUES);
  if (failures) ordered.push(...failures);
  ordered.sort((left, right) => engineState.compiled.compareContributions(left.host.edge.contributions[0], right.host.edge.contributions[0]));
  return [...reports.filter((report) => report.kind === OPERATION_REPORT_WRITE_REFUSED), ...ordered];
}
