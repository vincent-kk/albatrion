import type { State } from '../../../../structures/state/types/state';
import { instantiate } from './instantiate';
import { readItemTemplate } from './readItemTemplate';

/**
 * Instantiates the item template of an array at a position: the prefix template for a prefix place, else the tail
 * template. The step shared by `createItem` and `installInitial`, which then install the item's source and
 * original and activate it; it holds no source yet and is not live.
 * @param state - The mounted state; allocates the instance and writes its `pos`.
 * @param array - An array occurrence id whose item template exists at `position`.
 * @param position - The index the item will take in the array.
 * @returns The instance map of the new item; its root is entry 0 and its template is `state.template` of the root.
 */
export function instantiateItem(
  state: State,
  array: number,
  position: number,
): number[] {
  const graph = state.template[array];
  const local = state.local[array];
  const map = instantiate(
    state,
    readItemTemplate(state, array, position),
    state.instanceMap[array],
    array,
    state.depth[array] + 1,
    undefined,
    graph.answersAt?.get(local)?.[
      Math.min(position, graph.prefix[local]?.length ?? 0)
    ],
  );
  state.pos[map[0]] = position;
  return map;
}
