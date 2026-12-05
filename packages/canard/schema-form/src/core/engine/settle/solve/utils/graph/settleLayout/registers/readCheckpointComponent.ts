import type { FormulaCell } from '../../../../types/checkpointRegister';
import type { CheckpointRows } from '../../../projection/candidate/CheckpointRows';
import type { LayoutRelation } from '../relations/layoutRelation';

/**
 * Read the certificates that can account for a reached loop's first charge.
 * @param checkpoint - Draft rows and their sealed predecessor
 * @param graph - Layout relation aligned with the current occurrences
 * @param component - Reader positions in canonical member order
 * @param invalidated - Readers whose topology was replaced before this prefix
 * @returns One matching charged-formula cell per member, or absence when a fresh sweep is owed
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
    if (invalidated?.has(ordinal)) return undefined;
    const cell = checkpoint.readPreviousFormula(graph.readerRows[ordinal]);
    if (!cell || Math.abs(cell.proof) !== reader + 1) return undefined;
    cells.push(cell);
  }
  return cells;
}
