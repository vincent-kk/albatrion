import { REPORT_SOURCE_INJECTION } from '@/schema-form/core/engine/processes/calculate/structures/state/constants/reportSource';

import type { Report } from '../../../../../structures/contract/types/operationOutcome';
import type { InjectionWrite } from '../../../../../structures/state/types/injectionState';
import type { State } from '../../../../../structures/state/types/state';
import { markReportSource } from '../../../utils/reports/markReportSource';

/** What a run of a handler can fail at. */
export type HandlerReport = Extract<
  Report,
  { kind: 'failure' | 'injectTarget' | 'virtualValues' }
>;

/**
 * Report why an entry a handler returned has no effect. A run has one report: the failed entry that comes first in the
 * return, whatever is wrong with it and whenever that was found.
 * @param state - The state; gains the report, which lasts until the handler runs again.
 * @param entry - The run and the place of the entry in the return.
 * @param report - What is wrong.
 */
export function reportEntry(
  state: State,
  { owner, source, place }: Pick<InjectionWrite, 'owner' | 'source' | 'place'>,
  report: HandlerReport,
): void {
  const { rule, rank, path } = source;
  const failures = (state.injections!.failures ??= new Map());
  const key = `${owner}:${rule.declaration.schemaPath}`;
  const known = failures.get(key);
  if (known && known.place <= place) return;
  failures.set(key, { owner, rule, rank, path, place, report });
  markReportSource(state, REPORT_SOURCE_INJECTION);
}
