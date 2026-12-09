import type { FieldNodeDelivery } from '../types/record';
import type { FieldNodeInputLifetime } from '../types/runtime';

/** A request stamped when its originating emitter and revision are known. */
interface OwnInputRefresh {
  readonly lifetime: FieldNodeInputLifetime;
  readonly revision: number;
}

/** Deliver a sole input origin privately while leaving public event snapshots unchanged. */
const ownRefreshes = new WeakMap<FieldNodeDelivery, OwnInputRefresh>();

/**
 * Read the origin of a delivered Refresh, including explicit commands.
 * @param event - Original delivery containing RequestRefresh.
 * @returns The sole input lifetime and its request revision, or null for any other cause.
 */
export function readFieldNodeRefreshCause(
  event: FieldNodeDelivery,
): OwnInputRefresh | null {
  return ownRefreshes.get(event) ?? null;
}

/**
 * Attach an origin to a Refresh, combining a previous request in the same event.
 * @param event - Pending delivery including the newly marked RequestRefresh.
 * @param cause - Sole input lifetime, or null for an external or mixed request.
 * @param hasPreviousRequest - Whether this event already included a Refresh.
 * @param revision - Committed ledger revision for this request.
 */
export function recordFieldNodeRefreshCause(
  event: FieldNodeDelivery,
  cause: FieldNodeInputLifetime | null,
  hasPreviousRequest: boolean,
  revision: number,
): void {
  if (
    cause &&
    (!hasPreviousRequest || ownRefreshes.get(event)?.lifetime === cause)
  )
    ownRefreshes.set(event, { lifetime: cause, revision });
  else ownRefreshes.delete(event);
}
