import { ARRAY, CELL } from '../../constants/occurrenceKinds';
import type { Graph } from '../../types/graph';

/**
 * Tells whether an occurrence reads into the enclosed regions and so ranks after them (late): a produced array, or a
 * position cell (rule P1a, R6).
 * @param g - A graph whose produced flags are already set.
 * @param x - An occurrence local to `g`.
 * @returns True for a produced array or a position cell.
 */
export function isBehind(g: Graph, x: number): boolean {
  return (g.produced[x] && g.kind[x] === ARRAY) || g.kind[x] === CELL;
}
