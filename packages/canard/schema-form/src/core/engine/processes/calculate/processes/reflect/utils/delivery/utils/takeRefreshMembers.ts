import type { RefreshMember } from '../../../types/refreshMember';
import { refreshMembers } from '../refreshMembers';

/**
 * Take the refresh members staged for one delivery off the store: those kept on the runtime while a batch had no edge,
 * then the delivery's own, in operation order. Both entries are removed, so a member is read once.
 * @param runtime - The root's runtime.
 * @param delivery - The completed delivery.
 * @returns The members, possibly none.
 */
export function takeRefreshMembers(runtime: object, delivery: object): RefreshMember[] {
  const members = [...(refreshMembers.get(runtime) ?? []), ...(refreshMembers.get(delivery) ?? [])];
  refreshMembers.delete(runtime);
  refreshMembers.delete(delivery);
  return members;
}
