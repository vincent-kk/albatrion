import type { FieldNodeRecord } from '../../../../../../../structures/record';
import type { OutcomeScope } from '../../../types/outcomeScope';
import { stagePublication } from '../../delivery/stagePublication';
import { throwUnclaimedOperationFailures } from '../../delivery/throwUnclaimedOperationFailures';

/**
 * Step P7 of the table: stage the assembled publication, then throw the operation's unclaimed failures.
 * @param scope - The outcome's publication scope.
 * @throws The operation's unclaimed failures
 */
export function stageOutcomePublication<Self extends FieldNodeRecord<Self>>(scope: OutcomeScope<Self>): void {
  stagePublication(scope.delivery);
  throwUnclaimedOperationFailures(scope.delivery);
}
