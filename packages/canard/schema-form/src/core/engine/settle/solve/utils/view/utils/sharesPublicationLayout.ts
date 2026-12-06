import type { FieldReading } from '../../../../types/solvedState';

/**
 * Check the selected parent layouts before borrowing their child coordinates.
 * @param before - Parent reading of the selected predecessor
 * @param current - Parent reading from the completed current projection
 * @returns Whether the two layouts interpret the child bindings in the same domain.
 */
export function sharesPublicationLayout(before: FieldReading, current: FieldReading): boolean {
  return before.template === current.template && before.strategy === current.strategy &&
    before.hasChildLayout === current.hasChildLayout && before.isArrayBranch === current.isArrayBranch &&
    before.isMisfit === current.isMisfit && before.hasSplitLayout === current.hasSplitLayout &&
    (before.types === current.types || (before.types.length === current.types.length &&
      before.types.every((type, ordinal) => type === current.types[ordinal])));
}
