import type { FieldNodeDelivery } from '../types/record';
import type { FieldNodeInputLifetime } from '../types/runtime';

/** Deliver a sole input origin privately while leaving public event snapshots unchanged. */
const ownRefreshes = new WeakMap<FieldNodeDelivery, FieldNodeInputLifetime>();

/**
 * Read the origin of a delivered Refresh, including explicit commands.
 * @param event - Original delivery containing RequestRefresh.
 * @returns The sole originating input lifetime, or null for any other cause.
 */
export function readFieldNodeRefreshCause(
  event: FieldNodeDelivery,
): FieldNodeInputLifetime | null {
  return ownRefreshes.get(event) ?? null;
}

/**
 * Attach an origin to a Refresh, combining a previous request in the same event.
 * @param event - Pending delivery including the newly marked RequestRefresh.
 * @param cause - Sole input lifetime, or null for an external or mixed request.
 * @param hasPreviousRequest - Whether this event already included a Refresh.
 */
export function recordFieldNodeRefreshCause(
  event: FieldNodeDelivery,
  cause: FieldNodeInputLifetime | null,
  hasPreviousRequest: boolean,
): void {
  if (cause && (!hasPreviousRequest || ownRefreshes.get(event) === cause))
    ownRefreshes.set(event, cause);
  else ownRefreshes.delete(event);
}
