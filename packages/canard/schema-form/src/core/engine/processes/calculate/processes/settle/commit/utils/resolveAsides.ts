import type { State } from '../../../../structures/state/types/state';
import { restoreAside } from '../../utils/presence/restoreAside';
import { retireAsideItems } from './resolveAsides/retireAsideItems';

/**
 * Decide every set-aside subtree once at the commit checkpoint (MODEL 84): it is discarded when an instance of a
 * node type other than the address's entry holder is live there at commit; otherwise its sources and holders return.
 * @param state - The mounted state at commit. Restores the surviving asides through `restoreAside` and empties
 * `state.asides`.
 */
export function resolveAsides(state: State) {
  const asides = state.asides;
  for (let index = asides.length - 1; index >= 0; index--) {
    const aside = asides[index];
    const id = aside.entering;
    const graph = state.template[id];
    const local = state.local[id];
    const mu = state.instanceMap[id];
    const list = [...(graph.twinsBefore[local] ?? []), local, ...(graph.twinsAfter[local] ?? [])];
    let other = false;
    for (const twin of list)
      if (state.live[mu[twin]] && graph.ntype[twin] !== aside.entry)
        other = true;
    if (other) retireAsideItems(state, aside);
    else restoreAside(state, aside, true);
  }
  asides.length = 0;
}
