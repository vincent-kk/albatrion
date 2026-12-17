import type { FieldNodeEventType, FieldNodeRecord } from '../../../../../../structures/record';

/**
 * Read the previous reading of an event that is still pending from an earlier edge of the same chain.
 * A listener has not seen that event yet, so its previous reading stays the one it carries.
 * @param node - Record receiving the event
 * @param bit - Event whose pending payload is read
 * @param fallback - Previous reading of this edge, used when no event of the bit is pending
 * @returns The pending event's previous reading, or the fallback
 */
export function readPendingPrevious<Self extends FieldNodeRecord<Self>>(
  node: Self,
  bit: FieldNodeEventType,
  fallback: unknown,
): unknown {
  const pending = node.__pendingDelivery__?.payload?.[bit];
  return pending !== null && typeof pending === 'object'
    ? Reflect.get(pending, 'previous')
    : fallback;
}
