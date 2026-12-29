import type { State } from '../../../../structures/state/types/state';
import { isOutputRead } from './isOutputRead';

/**
 * List the containers at an address and below it whose output nothing has read, so that nobody keeps it.
 * @param state - The state; read only.
 * @param id - An occurrence at the address.
 * @returns The containers of every type of the address, a child before its container.
 */
export function listUnreadContainers(
  state: State,
  id: number,
): readonly number[] {
  const map = state.instanceMap[id];
  const twins = state.selectionAt[id]?.twins ?? [state.local[id]];
  return twins.flatMap((local) => {
    const twin = map[local];
    const graph = state.template[twin];
    if (!graph.produced[local] || isOutputRead(state, twin)) return [];
    const below = state.contentMap[twin];
    const children =
      state.contentTemplate[twin].children[state.contentLocal[twin]] ?? [];
    return [
      ...(state.items[twin] ?? []),
      ...children
        .map((child) => below[child])
        .filter((child) => state.slot[child] === child),
    ]
      .flatMap((child) => listUnreadContainers(state, child))
      .concat(twin);
  });
}
