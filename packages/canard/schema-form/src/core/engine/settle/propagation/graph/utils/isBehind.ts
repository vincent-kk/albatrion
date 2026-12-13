import { ARRAY, CELL } from '../../constants/occurrenceKinds';
import type { Graph } from '../../types/graph';

/**
 * Tells whether an occurrence reads into the enclosed regions and so ranks after them (late): a produced array, or a
 * position cell (rule P1a, R6).
 * @param graph - A graph whose produced flags are already set.
 * @param x - An occurrence local to `graph`.
 * @returns True for a produced array or a position cell.
 */
export function isBehind(graph: Graph, x: number): boolean {
  return (graph.produced[x] && graph.kind[x] === ARRAY) || graph.kind[x] === CELL;
}
