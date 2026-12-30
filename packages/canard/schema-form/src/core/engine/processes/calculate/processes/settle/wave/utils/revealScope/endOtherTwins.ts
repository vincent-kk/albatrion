import type { State } from '../../../../../structures/state/types/state';
import { type LayoutStep, relive } from '../structure/relive';
import { settleFlips } from '../structure/settleFlips';

/**
 * End what else shows an address that starts over. The occurrence that shows it from now on is live already where there is one:
 * an occurrence that leaves lets those written after it follow, and they would show what lies below by the conditions of
 * before the load.
 * @param state - The state, with the selection the loaded data is read with; journals liveness.
 * @param id - Any occurrence of the address, which has a selection: only then several types take turns at it.
 * @param chosen - The occurrence that shows it; undefined for none.
 */
export function endOtherTwins(
  state: State,
  id: number,
  chosen: number | undefined,
): void {
  const map = state.instanceMap[id];
  const step: LayoutStep = { isInput: true, flips: [] };
  for (const local of state.selectionAt[id]!.twins)
    if (map[local] !== chosen && state.live[map[local]])
      relive(state, map[local], step);
  settleFlips(state, step.flips);
}
