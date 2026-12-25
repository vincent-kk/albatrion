import { CELL, SELECTION } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../structures/graph/types/graph';

/**
 * Tells whether an occurrence takes part in the ranking relation: it holds a formula, its container is produced, or
 * it is a position cell or a selection.
 * @param graph - A graph whose produced flags are already set.
 * @param occurrence - An occurrence local to `graph`.
 * @returns True for a formula occurrence, a produced container, a position cell or a selection.
 */
export function isRelationNode(graph: Graph, occurrence: number): boolean {
  return graph.formula[occurrence] !== null || graph.produced[occurrence] || graph.kind[occurrence] === CELL || graph.kind[occurrence] === SELECTION;
}
