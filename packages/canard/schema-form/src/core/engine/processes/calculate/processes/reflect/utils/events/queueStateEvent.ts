import { BIT_MASK_NONE } from '@/schema-form/constants/bitmask';

import { FieldNodeEventType } from '../../../../../../structures/record';
import type { FieldNodeRecord } from '../../../../../../structures/record';

/**
 * Decide the interaction state event of one record: its state differs between the edge's endpoints.
 * A state patch already queued for the record carries the state itself, so the edge adds no second event.
 * @param node - Live record already delivered once
 * @param mark - Records the event without a payload
 * @returns Nothing; a changed state also asks the form for its state callback
 */
export function queueStateEvent<Self extends FieldNodeRecord<Self>>(
  node: Self,
  mark: (node: Self, bit: FieldNodeEventType) => void,
): void {
  if (
    !(node.__deliveryChanges__ & FieldNodeEventType.UpdateState) ||
    node.__deliveryPreviousState__ === node.__state__
  )
    return;
  node.runtime.hasStateChanged = true;
  if (
    !(
      (node.__pendingNonSettleDelivery__?.type ?? BIT_MASK_NONE) &
      FieldNodeEventType.UpdateState
    )
  )
    mark(node, FieldNodeEventType.UpdateState);
}
