import type { State } from '../../../../structures/state/types/state';

/**
 * Let the next layout step decide the direct children of a container whose source or template now admits others.
 * @param state - The state; the children join `layoutQueue`.
 * @param id - An object or an array occurrence.
 */
export function touchChildren(state: State, id: number): void {
  for (const item of state.items[id] ?? []) state.work.layoutQueue.add(item);
  const map = state.contentMap[id];
  for (const child of state.contentTemplate[id].children[
    state.contentLocal[id]
  ])
    state.work.layoutQueue.add(map[child]);
}
