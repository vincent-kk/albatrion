import type { FormulaCell, GateCell } from '../../../../types/checkpointRegister';
import type { DerivedEquation, Equation } from '../../../../types/equation';
import { readDecisionCell } from '../../../projection/candidate/registers/readDecisionCell';
import type { CheckpointRows } from '../../../projection/candidate/rows/CheckpointRows';
import type { LayoutRelation } from '../relations/layoutRelation';

/** The existing row cell and its aligned member own one canonical input proof. */
export type RegisterEvidence =
  | { readonly kind: 'derived'; readonly member: DerivedEquation; readonly cell: FormulaCell }
  | { readonly kind: 'gate'; readonly member: Extract<Equation, { kind: 'gate' }>; readonly cell: GateCell };

/**
 * Read the certificates that can account for a reached loop's first charge.
 * @param checkpoint - Draft rows and their sealed predecessor
 * @param graph - Layout relation aligned with the current occurrences
 * @param component - Reader positions in canonical member order
 * @param invalidated - Readers whose topology was replaced before this prefix
 * @returns One matching successful cell per member, or absence when a fresh sweep is owed; a held
 * sweep replays conditions and formulas, and a flag is never a loop member
 */
export function readCheckpointComponent(
  checkpoint: CheckpointRows,
  graph: LayoutRelation,
  component: readonly number[],
  invalidated: ReadonlySet<number> | undefined,
): readonly RegisterEvidence[] | undefined {
  const evidence: RegisterEvidence[] = [];
  for (const ordinal of component) {
    if (invalidated?.has(ordinal)) return undefined;
    const member = graph.occurrences.read(ordinal);
    const address = graph.readerRows[ordinal];
    if (member.kind === 'gate') {
      const cell = readDecisionCell(checkpoint.predecessor?.rows.read(address)?.decisions, member.rule.key);
      if (!cell?.proof) return undefined;
      evidence.push({ kind: 'gate', member, cell });
    } else if (member.kind === 'derived') {
      const cell = checkpoint.readPreviousFormula(address);
      if (!cell || Math.abs(cell.proof) !== graph.readerIds[ordinal] + 1)
        return undefined;
      evidence.push({ kind: 'derived', member, cell });
    } else return undefined;
  }
  return evidence;
}
