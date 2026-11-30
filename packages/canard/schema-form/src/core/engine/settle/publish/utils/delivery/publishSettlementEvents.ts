import type { FieldNodeRecord } from '../../../../record';
import { queuePublishedDelivery } from './queuePublishedDelivery';

/**
 * Close the outer publication edge before delivering its events.
 * @param root - Runtime whose completed members are about to be delivered.
 */
export function publishSettlementEvents<Self extends FieldNodeRecord<Self>>(
  root: Self,
): void {
  const edge = root.runtime.pendingPublication;
  if (!edge) return;
  root.runtime.pendingPublication = undefined;
  queuePublishedDelivery(edge);
}
