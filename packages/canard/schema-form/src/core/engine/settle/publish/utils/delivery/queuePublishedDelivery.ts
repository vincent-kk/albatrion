import type { FieldNodeRecord, Publication } from '../../../../record';
import { compareDeliveryEmissions } from './compareDeliveryEmissions';
import { publishOperationDiagnostics } from './publishOperationDiagnostics';
import { queuePublishedChanges } from './queuePublishedChanges';

/**
 * Close the input ledger and queue events against the delivery endpoints.
 * @param context - Final records and the exact public changes to deliver
 */
export const queuePublishedDelivery = <Self extends FieldNodeRecord<Self>>(
  context: Publication<Self>,
): void => {
  publishOperationDiagnostics(context);
  queuePublishedChanges(context, compareDeliveryEmissions(context.root));
};
