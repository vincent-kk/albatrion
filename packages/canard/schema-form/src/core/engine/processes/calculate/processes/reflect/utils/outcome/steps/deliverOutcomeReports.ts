import type { FieldNodeRecord } from '../../../../../../../structures/record';
import type { OutcomeScope } from '../../../types/outcomeScope';
import { publishOutcomeReports } from '../utils/publishOutcomeReports';

/**
 * Step P6 of the table for `reports`.
 * @param scope - The outcome's publication scope.
 */
export function deliverOutcomeReports<Self extends FieldNodeRecord<Self>>(scope: OutcomeScope<Self>): void {
  const reports = scope.outcome.reports;
  if (reports.length) publishOutcomeReports(reports, scope.delivery, scope.binding);
}
