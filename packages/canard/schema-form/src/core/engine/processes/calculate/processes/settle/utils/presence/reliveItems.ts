import { ARRAY, OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { resolveLiveItem } from '../../../../structures/state/utils/selections/resolveLiveItem';
import { relive } from './relive';

/**
 * Give the items a scoped load created their liveness, each array in the scope outermost first, including items
 * created inside an item that kept its identity (alignment keeps live items).
 *
 * @param state - the mounted form; revives items through `relive`.
 * @param id - the root of the scope: an object, array or item occurrence id; other kinds are ignored.
 */
export function reliveItems(state: State, id: number) {
  const kind = state.kind[id];
  if (kind === ARRAY) {
    if (state.template[id].template[state.local[id]] === null) return;
    for (const item of state.items[id]!) {
      relive(state, item);
      reliveItems(state, resolveLiveItem(state, item));
    }
    return;
  }
  if (kind !== OBJECT) return;
  const instanceMap = state.instanceMap[id];
  for (const childOccurrence of state.template[id].children[state.local[id]]) {
    if (state.graph.hasRecursiveLayout && !state.live[instanceMap[childOccurrence]]) relive(state, instanceMap[childOccurrence]);
    reliveItems(state, instanceMap[childOccurrence]);
  }
}
