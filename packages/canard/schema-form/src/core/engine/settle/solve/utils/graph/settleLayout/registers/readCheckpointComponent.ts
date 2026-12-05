import type { FormulaCell } from '../../../../types/checkpointRegister';
import type { CheckpointRows } from '../../../projection/candidate/CheckpointRows';
import type { LayoutRelation } from '../relations/layoutRelation';

/**
 * Read a complete component's certificates from its predecessor occurrence rows.
 * @param checkpoint - Draft rows and their sealed predecessor
 * @param graph - Layout relation aligned with the current occurrences
 * @param component - Reader positions in canonical member order
 * @param invalidated - Readers whose topology was replaced before this prefix
 * @returns All matching cells, or absence if any writer must run
 */
export function readCheckpointComponent(
  checkpoint: CheckpointRows,
  graph: LayoutRelation,
  component: readonly number[],
  invalidated: ReadonlySet<number> | undefined,
): readonly FormulaCell[] | undefined {
  const cells: FormulaCell[] = [];
  for (const ordinal of component) {
    const reader = graph.readerIds[ordinal];
    if (invalidated?.has(reader)) return undefined;
    const cell = checkpoint.readPreviousFormula(graph.readerRows[ordinal]);
    if (!cell || Math.abs(cell.proof) !== reader + 1) return undefined;
    cells.push(cell);
  }
  return cells;
}
