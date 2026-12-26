import type { FieldNodeRecord } from '../../../../../../../structures/record';
import type { OutcomeScope } from '../../../types/outcomeScope';
import { publishSourceChanges } from '../utils/publishSourceChanges';

/**
 * Step P6 of the table for `sourceChanges`.
 * @param scope - The outcome's publication scope.
 */
export function publishOutcomeSources<Self extends FieldNodeRecord<Self>>(scope: OutcomeScope<Self>): void {
  publishSourceChanges(scope.binding, scope.outcome.sourceChanges, scope.kind, scope.delivery);
}
