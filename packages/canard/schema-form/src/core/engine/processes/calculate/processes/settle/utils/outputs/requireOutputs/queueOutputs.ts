import type { State } from '../../../../../structures/state/types/state';
import { isOutputRead } from '../isOutputRead';
import { queueOutput } from '../queueOutput';
import { noteFirstRead } from './noteFirstRead';

/**
 * Queue the containers at an address and below it whose output nothing has read, a child before its container.
 * @param state - The state; the containers join `publishQueue` and `newlyRead`.
 * @param id - An occurrence at the address.
 */
export function queueOutputs(state: State, id: number): void {
  const map = state.instanceMap[id];
  for (const local of state.selectionAt[id]?.twins ?? [state.local[id]]) {
    const twin = map[local];
    const graph = state.template[twin];
    if (!graph.produced[local] || isOutputRead(state, twin)) continue;
    for (const row of state.items[twin] ?? []) queueOutputs(state, row);
    const below = state.contentMap[twin];
    for (const child of state.contentTemplate[twin].children[
      state.contentLocal[twin]
    ] ?? [])
      if (state.slot[below[child]] === below[child])
        queueOutputs(state, below[child]);
    // What changed before the first reading was noted nowhere.
    queueOutput(state, twin, twin);
    noteFirstRead(state, twin);
  }
}
