import type { FieldNodeRecord } from '../../../../../record';
import type { OutcomeScope } from '../../../types/outcomeScope';
import { publishOutcomeReports } from '../utils/publishOutcomeReports';

/**
 * Step P6 of the table for `reports`.
 * @param scope - The outcome's publication scope.
 */
export function deliverOutcomeReports<Self extends FieldNodeRecord<Self>>(scope: OutcomeScope<Self>): void {
  publishOutcomeReports(scope.outcome.reports, scope.delivery);
}
