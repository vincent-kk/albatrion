import type { Graph } from '../../types/graph';

/**
 * Tells whether an occurrence takes part in the ranking relation: it holds a formula or its container is produced.
 * @param g - A graph whose produced flags are already set.
 * @param r - An occurrence local to `g`.
 * @returns True for a formula occurrence or a produced container.
 */
export function isRelationNode(g: Graph, r: number): boolean {
  return g.formula[r] !== null || g.produced[r];
}
