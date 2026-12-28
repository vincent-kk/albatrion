import { resolveLiveItem } from '../../../../structures/state/utils/selections/resolveLiveItem';
import { ARRAY } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';

/**
 * Read the child fields of a field occurrence in layout order: an array's item roots in position order, else the
 * template's children mapped to this instance's occurrences.
 * @param state - The core state.
 * @param id - A field occurrence.
 * @returns The child occurrences, live or not; a new list for an instance occurrence.
 */
export function readChildren(state: State, id: number): readonly number[] {
  if (state.kind[id] === ARRAY) {
    const children = state.items[id] ?? [];
    return children.map((child) => resolveLiveItem(state, child));
  }
  if (state.contentTemplate[id] === state.graph) return state.graph.children[id];
  const map = state.contentMap[id];
  return state.contentTemplate[id].children[state.contentLocal[id]].map((local) => map[local]);
}
