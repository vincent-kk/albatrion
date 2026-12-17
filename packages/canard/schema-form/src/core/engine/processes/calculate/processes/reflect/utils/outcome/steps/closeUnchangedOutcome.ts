import type { FieldNodeRecord } from '../../../../../../../structures/record';
import type { OutcomeScope } from '../../../types/outcomeScope';
import { publishSettlementEvents } from '../../delivery/publishSettlementEvents';
import { stagePublication } from '../../delivery/stagePublication';

/**
 * Last step of the table for an outcome that changed nothing but refused values (boundary `none`; product
 * `publishRecordOutcome.ts:77-97`): when the operation touched an address while an input emission is open or
 * held, or a batch is open, the outcome's publication is staged, so its refresh member reaches the input screen
 * decision (an equal write touches); otherwise the settlement events are flushed outside a batch.
 * @param scope - The outcome's publication scope, after its refresh member was staged.
 */
export function closeUnchangedOutcome<Self extends FieldNodeRecord<Self>>(scope: OutcomeScope<Self>): void {
  const root = scope.target.rootNode;
  const { runtime } = root;
  const observesInput = runtime.batchDepth || runtime.inputEmissions?.length || runtime.heldInputEmissions?.size;
  if (scope.outcome.touches.length && observesInput) stagePublication(scope.delivery);
  else if (!runtime.batchDepth) publishSettlementEvents(root);
}
