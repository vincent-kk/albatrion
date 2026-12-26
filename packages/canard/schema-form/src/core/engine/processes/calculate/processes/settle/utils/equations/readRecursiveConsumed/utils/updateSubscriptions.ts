import type { FormReading } from '../../../../../../structures/state/types/formReading';
import { toggleReader } from '../../../readers/toggleReader';

/**
 * Move a rule's registrations from the anchors it read before to those it reads now; an anchor in both keeps its own.
 * @param state - The state; changes `extReaders`, journaled.
 * @param id - The reading rule occurrence.
 * @param before - The anchors it was registered at.
 * @param after - The anchors it reads now.
 */
export function updateSubscriptions(state: FormReading, id: number, before: Set<number>, after: Set<number>): void {
  for (const owner of before) if (!after.has(owner)) toggleReader(state, owner, id, false);
  for (const owner of after) toggleReader(state, owner, id, true);
}
