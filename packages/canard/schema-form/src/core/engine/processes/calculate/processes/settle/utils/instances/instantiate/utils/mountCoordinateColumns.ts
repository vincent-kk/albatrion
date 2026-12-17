import type { State } from '../../../../../../structures/state/types/state';
import type { Graph } from '../../../../../../structures/graph/types/graph';

/**
 * Bind the compiled columns at a new or reused template range.
 * @param state - The mounted state whose coordinate columns are extended.
 * @param graph - The compiled region.
 * @param map - The allocated occurrences by local index.
 * @param first - First local occurrence owned by the range.
 */
export function mountCoordinateColumns(state: State, graph: Graph, map: readonly number[], first: number): void {
  const { selections, placeChild, readView, installValue, readAccepted, accept, formula } = graph;
  for (let occurrence = first; occurrence < graph.count; occurrence++) {
    const id = map[occurrence];
    state.selectionAt[id] = selections?.get(occurrence);
    state.placeChild[id] = placeChild![occurrence];
    state.readView[id] = readView![occurrence];
    state.installValue[id] = installValue![occurrence];
    state.readAccepted[id] = readAccepted![occurrence];
    state.acceptAt[id] = accept[occurrence];
    state.formulaAt[id] = formula[occurrence];
  }
}
