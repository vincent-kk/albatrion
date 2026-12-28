import { ARRAY } from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../../structures/state/types/state';

/**
 * Queue every handler at a field and below it, by the branches that can hold one (`Graph.injectionReach`).
 * @param state - The state; `handlerQueue` gains the fields.
 * @param id - A field; nothing below one that is not live is reached.
 */
export function queueHandlersBelow(state: State, id: number): void {
  const graph = state.template[id];
  const local = state.local[id];
  if (!state.live[id] || !graph.injectionReach?.has(local)) return;
  if (graph.injectionRules?.has(local)) state.work.handlerQueue.add(id);
  if (state.kind[id] === ARRAY)
    for (const child of state.items[id]!) queueHandlersBelow(state, child);
  else
    for (const child of state.contentTemplate[id].children[
      state.contentLocal[id]
    ])
      queueHandlersBelow(state, state.contentMap[id][child]);
}
