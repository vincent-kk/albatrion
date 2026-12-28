import type { State } from '../../../../../structures/state/types/state';
import { isOutputRead } from '../isOutputRead';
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
    for (const child of graph.children[local] ?? [])
      if (state.slot[map[child]] === map[child])
        queueOutputs(state, map[child]);
    state.work.publishQueue.add(twin);
    noteFirstRead(state, twin);
  }
}
