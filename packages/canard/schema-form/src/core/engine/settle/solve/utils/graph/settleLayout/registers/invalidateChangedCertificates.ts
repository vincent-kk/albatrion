import type { CheckpointRows } from '../../../projection/candidate/CheckpointRows';
import type { LayoutRelation } from '../relations/layoutRelation';
import { readChangedRegisterReaders } from './readChangedRegisterReaders';

/**
 * Remove certificates whose exact binding or incoming topology departed.
 * @param previous - Relation of the sealed predecessor
 * @param current - Relation after rebinding reached occurrences
 * @param checkpoint - Draft rows to clean before current writers run
 * @returns Previously certified readers whose evidence cannot be reused
 */
export function invalidateChangedCertificates(
  previous: LayoutRelation,
  current: LayoutRelation,
  checkpoint: CheckpointRows,
): ReadonlySet<number> {
  const invalidated = new Set<number>();
  for (const ordinal of readChangedRegisterReaders(previous, current)) {
    const member = previous.occurrences.read(ordinal);
    const row = previous.readerRows[ordinal];
    if (member.kind === 'gate') checkpoint.writeDecision(row, member.rule.key, undefined);
    else {
      const reader = previous.readerIds[ordinal];
      invalidated.add(reader);
      const { slot } = member.rule.source;
      const cell = checkpoint.readFormula(slot);
      if (cell && Math.abs(cell.proof) === reader + 1) checkpoint.writeFormula(slot, undefined);
    }
  }
  return invalidated;
}
