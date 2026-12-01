import type { FieldNodeRecord } from '../../../../record';
import { queuePublishedDelivery } from './queuePublishedDelivery';

/**
 * Close the outer publication edge before delivering its events.
 * @param root - Runtime whose completed members are about to be delivered.
 */
export function publishSettlementEvents<Self extends FieldNodeRecord<Self>>(
  root: Self,
): void {
  const runtime = root.runtime;
  const edge = runtime.pendingPublication;
  runtime.pendingPublication = undefined;
  if (edge) queuePublishedDelivery(edge);
  else runtime.inputEmissions = undefined;
}
