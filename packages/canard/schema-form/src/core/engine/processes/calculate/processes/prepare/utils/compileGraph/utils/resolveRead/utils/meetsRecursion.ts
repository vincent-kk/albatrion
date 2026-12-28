import type { Graph } from '../../../../../../../structures/graph/types/graph';
import type { CompileUnit } from '../../../../../types/compileUnit';
import { type Place, listPlacesBelow } from '../../../../listPlacesBelow';

/**
 * Tell whether a position is read from inside a recursive template, or through a recursive property. A position cell is
 * bound to the one list its graph compiles, while every level of a recursion has a list of its own.
 * @param reader - The unit of the expression.
 * @param graph - The graph of the list the address reads a position of.
 * @param array - The list.
 * @param path - The steps from the list on.
 * @returns Whether the read cannot be served.
 */
export function meetsRecursion(
  reader: CompileUnit,
  graph: Graph,
  array: number,
  path: readonly (string | number)[],
): boolean {
  for (let unit: CompileUnit | null = reader; unit; unit = unit.parent)
    if (unit.isRecursive || unit.isPropertyRegion) return true;
  let places: Place[] = [[graph, array]];
  for (const step of path) {
    places = listPlacesBelow(places, step);
    if (places.some(([below, id]) => below.propertyRegions?.has(id)))
      return true;
  }
  return false;
}
