import type { FieldNodeRecord } from '../../../../../../../structures/record';
import type { OutcomeScope } from '../../../types/outcomeScope';
import { publishLifetimeReadings } from '../utils/publishLifetimeReadings';

/**
 * Steps P3 and P4 of the table: bind the arriving and reloaded lifetimes and install every changed reading; later
 * steps read what was installed from `scope.published`.
 * @param scope - The outcome's publication scope; `published` is set.
 */
export function installOutcomeReadings<Self extends FieldNodeRecord<Self>>(scope: OutcomeScope<Self>): void {
  scope.published = publishLifetimeReadings(scope.engine, scope.outcome, scope.binding, scope.delivery);
}
