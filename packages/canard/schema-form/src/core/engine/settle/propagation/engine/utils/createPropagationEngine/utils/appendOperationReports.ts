import type { Report } from '../../../../../types/engineContract/operationOutcome';
import type { EngineState } from '../../../../types/engineState';
import type { Form } from '../../../../types/form';
import { collectBudgetReport } from './collectBudgetReport';
import { collectFailureReports } from './collectFailureReports';
import { collectInjectionReports } from './collectInjectionReports';

type Failure = Extract<Report, { kind: 'failure' }>;

/**
 * Drain pending reaction warnings, declaration failures and settlement errors (MODEL 432, 434).
 * @param state - The engine after choosing and installing the checkpoint.
 * @param form - The settled form and its pending report sources, when any.
 * @param previousOperation - The operation number on entry, undefined when mounting.
 * @returns Surviving reports, with caller and departure reports first, or undefined when none survived.
 */
export function appendOperationReports(state: EngineState, form: Form, previousOperation?: number): Report[] | undefined {
  const sources = form.reportSources;
  let reports = form.inputReports;
  if (!sources) return reports;
  const changed = form.operation !== previousOperation;
  const injectionReports = sources.has('injection') && changed ? collectInjectionReports(state) : undefined;
  const failures = sources.has('failure') ? collectFailureReports(state) : undefined;
  if (injectionReports?.length) {
    (reports ??= []).push(...orderInjectionReports(state, injectionReports, failures));
  } else if (failures?.length) {
    (reports ??= []).push(...failures);
  }
  if (sources.has('recursive') && changed && form.recursiveInputRefusal)
    (reports ??= []).push(form.recursiveInputRefusal);
  if (sources.has('budget') && (form.injections ? changed : previousOperation !== undefined)) {
    const budget = collectBudgetReport(form);
    if (budget) (reports ??= []).push(budget);
  }
  sources.clear();
  // An input that leaves the previous budget error in place can still publish it.
  if (form.error !== null) sources.add('budget');
  else form.reportSources = undefined;
  return reports;
}

/** Keep reaction warnings before reports ranked by the authored host declaration. */
function orderInjectionReports(state: EngineState, reports: readonly Report[], failures: readonly Failure[] | undefined): Report[] {
  const ordered = reports.filter((report) => report.kind === 'failure' || report.kind === 'injectTarget' || report.kind === 'virtualValues');
  if (failures) ordered.push(...failures);
  ordered.sort((left, right) => state.compiled.compareContributions(left.host.edge.contributions[0], right.host.edge.contributions[0]));
  return [...reports.filter((report) => report.kind === 'writeRefused'), ...ordered];
}
