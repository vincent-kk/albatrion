import type { CheckpointRows } from '../../../projection/candidate/rows/CheckpointRows';
import type { LayoutRelation } from '../relations/layoutRelation';
import { readChangedRegisterReaders } from './readChangedRegisterReaders';

/**
 * Remove certificates whose exact binding or incoming topology departed.
 * @param previous - Relation of the sealed predecessor
 * @param current - Relation after rebinding reached occurrences
 * @param checkpoint - Draft rows to clean before current writers run
 * @returns Current reader ordinals whose evidence cannot be reused
 */
export function invalidateChangedCertificates(
  previous: LayoutRelation,
  current: LayoutRelation,
  checkpoint: CheckpointRows,
): ReadonlySet<number> {
  const retained = new Set<number>();
  for (const ordinal of readChangedRegisterReaders(previous, current, (ordinal) => retained.add(ordinal))) {
    const member = previous.occurrences.read(ordinal);
    const row = previous.readerRows[ordinal];
    if (member.kind !== 'derived') {
      const next = current.occurrences.decisionOrdinal(member.rule.key);
      if (next === undefined || current.readerRows[next] !== row)
        checkpoint.writeDecision(row, member.rule.key, undefined);
    } else {
      const reader = previous.readerIds[ordinal];
      const { slot } = member.rule.source;
      const cell = checkpoint.readFormula(slot);
      if (cell && Math.abs(cell.proof) === reader + 1) checkpoint.writeFormula(slot, undefined);
    }
  }
  const invalidated = new Set<number>();
  for (const ordinal of current.readerIds.keys())
    if (!retained.has(ordinal)) invalidated.add(ordinal);
  return invalidated;
}
