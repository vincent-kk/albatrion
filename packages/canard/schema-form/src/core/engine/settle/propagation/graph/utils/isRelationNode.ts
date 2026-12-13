import { CELL, SELECTION } from '../../constants/occurrenceKinds';
import type { Graph } from '../../types/graph';

/**
 * Tells whether an occurrence takes part in the ranking relation: it holds a formula, its container is produced, or
 * it is a position cell (rule P1a, R6).
 * @param graph - A graph whose produced flags are already set.
 * @param r - An occurrence local to `graph`.
 * @returns True for a formula occurrence, a produced container or a position cell.
 */
export function isRelationNode(graph: Graph, r: number): boolean {
  return graph.formula[r] !== null || graph.produced[r] || graph.kind[r] === CELL || graph.kind[r] === SELECTION;
}
