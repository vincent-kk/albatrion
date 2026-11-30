import {
  DISABLED_BIT_SHIFT,
  FieldNodeEventType,
  READ_ONLY_BIT_SHIFT,
  VISIBLE_BIT_SHIFT,
} from '../../../../record';
import type { FieldNodeRecord } from '../../../../record';

/**
 * Decide the controlled properties event of one record: its liveness or one of the three presentation
 * flags differs between the edge's endpoints, or a value it watches changed.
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
        (+node.isActive |
          (+node.isVisible << VISIBLE_BIT_SHIFT) |
          (+node.isReadOnly << READ_ONLY_BIT_SHIFT) |
          (+node.isDisabled << DISABLED_BIT_SHIFT)))
  )
    mark(node, FieldNodeEventType.UpdateControlledProperties);
}
