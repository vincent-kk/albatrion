import type { RefreshMember } from '../../types/refreshMember';

/**
 * The refresh members of each open delivery, in operation order: the batch's edge publication, a lone member, or the
 * runtime while a batch has no edge yet.
 */
export const refreshMembers = new WeakMap<object, RefreshMember[]>();
