import {
  FieldNodeEventType,
  readControlledPropertyBits,
} from '../../../../../../structures/record';
import type { FieldNodeRecord } from '../../../../../../structures/record';

/**
 * Queue the controlled properties event if the computed flags (including misfit)
 * or watched values differ between the edge's endpoints.
 * @param node - Live record already delivered once
 * @param mark - Records the event without a payload
 * @param isWatchChanged - Whether the record's watched values differ from the ones last delivered
 */
export function queueControlledPropertiesEvent<
  Self extends FieldNodeRecord<Self>,
>(
  node: Self,
  mark: (node: Self, bit: FieldNodeEventType) => void,
  isWatchChanged: boolean,
): void {
  if (
    isWatchChanged ||
    (node.__deliveryChanges__ & FieldNodeEventType.UpdateControlledProperties &&
      node.__deliveryPreviousComputedBits__ !==
        readControlledPropertyBits(node))
  )
    mark(node, FieldNodeEventType.UpdateControlledProperties);
}
