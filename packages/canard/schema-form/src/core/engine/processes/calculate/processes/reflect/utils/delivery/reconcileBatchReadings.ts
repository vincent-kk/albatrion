import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';

import { FieldNodeEventType } from '../../../../../../structures/record';
import type { FieldNodeRecord, Publication } from '../../../../../../structures/record';
import { getLoadValue } from '../readings/getLoadValue';
import { readLoadSegments } from '../readings/readLoadSegments';
import { reusePublishedValue } from '../record/reusePublishedValue';

/**
 * Reuse equal batch-start readings when the batch closes, including output at a
 * position whose record was replaced. Only the readings are reconciled.
 * @param edge - Completed batch with its original output and changed records
 */
export function reconcileBatchReadings<Self extends FieldNodeRecord<Self>>(
  edge: Publication<Self>,
): void {
  for (const node of edge.changedNodes) {
    if (
      node.isDetached ||
      !(node.__deliveryChanges__ & FieldNodeEventType.UpdateValue)
    )
      continue;
    node.__value__ = reusePublishedValue(
      [node.__deliveryPreviousValue__, node.__value__],
      node.__value__,
    );
    node.__outputValue__ = reusePublishedValue(
      [node.__deliveryPreviousOutputValue__, node.__outputValue__],
      node.__outputValue__,
    );
  }
  for (const node of edge.enteredNodes) {
    if (
      node.isDetached ||
      node.__isDeliveryInitialized__ ||
      node.behavior.type === NODE_TYPE_VIRTUAL
    )
      continue;
    const previous = getLoadValue(
      edge.previousOutputValue,
      node.path,
      readLoadSegments(node),
    );
    node.__outputValue__ = reusePublishedValue(
      [previous, node.__outputValue__],
      node.__outputValue__,
    );
  }
}
