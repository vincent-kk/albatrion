import { CELL } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import type { Graph } from '../../../../structures/graph/types/graph';

/**
 * The position cells of a new instance are created unbound, so the next flush
 * resolves, registers and enqueues each one.
 * @param state - The state; the cells join `rebinds`.
 * @param graph - The instantiated template.
 * @param map - The instance map from local coordinates to occurrence ids.
 */
export function markCreatedCells(state: State, graph: Graph, map: number[]): void {
  for (let templateOccurrence = 0; templateOccurrence < graph.count; templateOccurrence++) if (graph.kind[templateOccurrence] === CELL) state.rebinds.add(map[templateOccurrence]);
}
