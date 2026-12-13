import type { Equation } from '../../../../types/equation';
import type { CheckpointRows } from '../../../projection/candidate/rows/CheckpointRows';
import type { LayoutRelation } from './layoutRelation';
import { sameRelationBinding } from './sameRelationBinding';

/**
 * Align occurrences and recycle withdrawn reader identities only after recording removals.
 * @param previous - Existing kept relation
 * @param equations - Newly bound equations in authored order
 * @param rows - Occurrence addresses of those readers
 * @param rebindAll - Whether load or suffix coordinates change every registration's evidence
 * @param checkpoint - Current occurrence directory, supplying prior reader addresses
 * @returns Matched old and new rows plus the identities changed at this boundary
 */
export function alignRelationReaders(
  previous: LayoutRelation | undefined,
  equations: readonly Equation[],
  rows: readonly number[],
  rebindAll: boolean,
  checkpoint?: CheckpointRows,
) {
  const earlier = previous?.occurrences;
  const earlierSize = earlier?.size ?? 0;
  let displaced: Map<string, number> | undefined;
  const aligned = equations.map((equation, ordinal) => {
    if (!earlier) return undefined;
    const key = equation.rule.key;
    if (ordinal < earlierSize && earlier.rule(ordinal).key === key) return ordinal;
    if (equation.kind !== 'derived') return earlier.decisionOrdinal(key);
    if (checkpoint) {
      for (const reader of checkpoint.priorReaders(equation.rule.source.slot)) {
        const preceding = earlier.ordinal(reader);
        if (preceding < earlierSize && earlier.rule(preceding).key === key) return preceding;
      }
      return undefined;
    }
    if (!displaced) {
      displaced = new Map();
      for (let old = 0; old < earlierSize; old++)
        displaced.set(earlier.rule(old).key, old);
    }
    return displaced.get(key);
  });
  const occupied = new Set(aligned.flatMap((ordinal) =>
    ordinal === undefined ? [] : [previous?.readerIds[ordinal] ?? ordinal],
  ));
  let nextFree = 0;
  const ids = aligned.map((ordinal) => {
    if (ordinal !== undefined) return previous?.readerIds[ordinal] ?? ordinal;
    while (occupied.has(nextFree)) nextFree++;
    return nextFree++;
  });
  const kept = new Set(aligned);
  kept.delete(undefined);
  const withdrawn: number[] = [];
  if (!rebindAll && kept.size !== earlierSize)
    for (let ordinal = 0; ordinal < earlierSize; ordinal++)
      if (!kept.has(ordinal)) withdrawn.push(ordinal);
  const changed: number[] = [];
  for (const [ordinal, old] of aligned.entries())
    if (rebindAll || earlier === undefined || old === undefined ||
      previous?.readerRows[old] !== rows[ordinal] ||
      !sameRelationBinding(earlier.read(old), equations[ordinal])) {
      changed.push(ordinal);
      if (old !== undefined && !rebindAll) withdrawn.push(old);
    }
  return { aligned, changed, withdrawn, ids };
}
