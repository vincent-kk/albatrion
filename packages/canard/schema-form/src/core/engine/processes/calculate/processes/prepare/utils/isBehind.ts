import { ARRAY, CELL } from '../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../structures/graph/types/graph';

/**
 * Tells whether an occurrence reads into the enclosed regions and so ranks after them (late): a produced array, or a
 * position cell (rule P1a, R6).
 * @param graph - A graph whose produced flags are already set.
 * @param occurrence - An occurrence local to `graph`.
 * @returns True for a produced array or a position cell.
 */
export function isBehind(graph: Graph, occurrence: number): boolean {
  return (graph.produced[occurrence] && graph.kind[occurrence] === ARRAY) || graph.kind[occurrence] === CELL;
}
