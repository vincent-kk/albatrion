import type { Equation } from '../../../../types/equation';
import type { LayoutRelation } from './layoutRelation';
import { sameRelationBinding } from './sameRelationBinding';

/**
 * Align occurrences and recycle withdrawn reader identities only after recording removals.
 * @param previous - Existing kept relation
 * @param equations - Newly bound equations in authored order
 * @param rebindAll - Whether load or suffix coordinates change every registration's evidence
 * @returns Matched old and new rows plus the identities changed at this boundary
 */
export function alignRelationReaders(
  previous: LayoutRelation | undefined,
  equations: readonly Equation[],
  rebindAll: boolean,
) {
  const earlier = previous?.equations;
  const before = new Map(earlier?.map(({ rule }, ordinal) => [rule.key, ordinal]));
  const aligned = equations.map(({ rule }) => before.get(rule.key));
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
  const withdrawn: number[] = [];
  if (earlier && !rebindAll)
    for (const ordinal of earlier.keys())
      if (!kept.has(ordinal)) withdrawn.push(ordinal);
  const changed: number[] = [];
  for (const [ordinal, old] of aligned.entries())
    if (rebindAll || earlier === undefined || old === undefined ||
      !sameRelationBinding(earlier[old], equations[ordinal])) {
      changed.push(ordinal);
      if (old !== undefined && !rebindAll) withdrawn.push(old);
    }
  return { aligned, changed, withdrawn, ids };
}
