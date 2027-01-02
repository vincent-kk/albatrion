import type { FieldNodeRecord } from '../../../../../../structures/record';
import { FieldNodeWriteKind } from '../../../../../../foundations/types/value';
import { createRecordDelivery } from './createRecordDelivery';
import { publishOperationDiagnostics } from './publishOperationDiagnostics';
import { queuePublishedDelivery } from './queuePublishedDelivery';
import { reconcileBatchReadings } from './reconcileBatchReadings';

/**
 * Close the outer publication edge, including input emissions with no published changes.
 * @param root - Live root whose completed members are about to be delivered.
 */
export function publishSettlementEvents<Self extends FieldNodeRecord<Self>>(
  root: Self,
): void {
  const runtime = root.runtime;
  const edge = runtime.pendingPublication;
  runtime.pendingPublication = undefined;
  if (edge) {
    reconcileBatchReadings(edge);
    publishOperationDiagnostics(edge);
    queuePublishedDelivery(edge);
  } else if (runtime.inputEmissions?.length)
    queuePublishedDelivery(createRecordDelivery(root, FieldNodeWriteKind.Input));
}
