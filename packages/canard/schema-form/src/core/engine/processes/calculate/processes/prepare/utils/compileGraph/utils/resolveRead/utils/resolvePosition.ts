import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import { CELL } from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../../../structures/graph/types/graph';
import type { CompileUnit } from '../../../../../types/compileUnit';
import { addOccurrence } from '../../addOccurrence';

/**
 * Share a cell among all readers of one path, including those that reach it through different parents.
 * @param unit - Any unit in this compilation. Its root holds the address index.
 * @param graph - The template whose instances supply the cell.
 * @param array - The first list or recursive property of the address.
 * @param steps - The remaining steps from that place.
 * @returns The cell's coordinate in the supplying template.
 */
export function resolvePosition(
  unit: CompileUnit,
  graph: Graph,
  array: number,
  steps: readonly (string | number)[],
): number {
  while (unit.parent) unit = unit.parent;
  const cells = unit.cells.get(graph) ?? new Map<string, number>();
  unit.cells.set(graph, cells);
  const path = steps.map(readStep);
  const key = `${array}${JSON.stringify(path)}`;
  const known = cells.get(key);
  if (known !== undefined) return known;
  const cell = addOccurrence(
    graph,
    CELL,
    `${graph.pointer[array]}${JSON.stringify(path)}`,
    $.Root,
    -1,
    0,
  );
  graph.position[cell] = { array, path };
  cells.set(key, cell);
  return cell;
}
/** Read a canonical position as a number, any other step as a name. */
function readStep(step: string | number): string | number {
  return /^(0|[1-9]\d*)$/.test(String(step)) &&
    Number.isSafeInteger(Number(step))
    ? Number(step)
    : String(step);
}
