import type { FormerOutput } from '../../../../structures/state/types/formerOutput';
import { setPlace } from '../../utils/outputs/setPlace';

/**
 * Put the places of a twin that was replaced back to what they held before the input, so it can be compared as a whole.
 * Nothing edits such a twin any more, and it ends with the input.
 * @param former - What the twin of a container held before the input; its twin is edited in place.
 */
export function restoreFormerTwin({ twin, places }: FormerOutput): void {
  if (twin === null) return;
  places?.forEach((value, place) => setPlace(twin, place, value));
}
