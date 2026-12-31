import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import { CELL } from '../../../../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../../../../structures/graph/types/graph';
import type { ReadCompilation } from '../../../../../../types/compileUnit';
import { addOccurrence } from '../../../addOccurrence';
import { readAddressStep } from '../../utils/readAddressStep';

/**
 * Share a cell among all readers of one path, including those that reach it through different parents.
 * @param compilation - Owns the shared address index.
 * @param graph - The template whose instances supply the cell.
 * @param start - The first list, recursive property or object with an undeclared suffix.
 * @param steps - The remaining steps from that place.
 * @param isRowQuestion - Whether the cell tells if a row stands there (`PositionAddress.isRowQuestion`) and not its value.
 * @returns The cell's coordinate in the supplying template.
 */
export function resolvePosition(
  { cellsByAddress }: ReadCompilation,
  graph: Graph,
  start: number,
  steps: readonly (string | number)[],
  isRowQuestion = false,
): number {
  const cells = cellsByAddress.get(graph) ?? new Map<string, number>();
  cellsByAddress.set(graph, cells);
  const path = steps.map(readAddressStep);
  const key = `${start}${JSON.stringify(path)}${isRowQuestion ? '?' : ''}`;
  const known = cells.get(key);
  if (known !== undefined) return known;
  const cell = addOccurrence(
    graph,
    CELL,
    `${graph.pointer[start]}${JSON.stringify(path)}`,
    $.Root,
    -1,
    0,
  );
  graph.position[cell] = { start, path, ...(isRowQuestion && { isRowQuestion }) };
  cells.set(key, cell);
  return cell;
}
