import type { State } from '../../../../../structures/state/types/state';
import { touchChildren } from '../../../utils/queue/touchChildren';
import { measureReach } from './measureReach';

/**
 * Queue the children of the live containers that the snapshot reaches another way than the state does, so the next layout
 * step decides them again.
 * @param state - The state; the children join `layoutQueue`.
 * @param extents - How far the snapshot reaches below each container in question.
 */
export function queueUnreached(
  state: State,
  extents: Iterable<readonly [container: number, extent: number]>,
): void {
  for (const [id, extent] of extents)
    if (state.live[id] && measureReach(state, id) !== extent)
      touchChildren(state, id);
}
