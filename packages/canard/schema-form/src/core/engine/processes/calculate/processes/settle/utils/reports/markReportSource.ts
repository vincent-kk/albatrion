import type { ReportSource } from '../../../../structures/state/types/inputRecord';
import type { State } from '../../../../structures/state/types/state';

/**
 * Schedule a report source when it records an entry.
 * @param state - The state whose current operation will drain the source.
 * @param source - The source of the new entry.
 */
export function markReportSource(state: State, source: ReportSource): void {
  (state.reportSources ??= new Set()).add(source);
}
