import type { FieldSource } from '../../../../../../types/sourceState';
import type { CandidateChildBindings } from '../candidateBranch';

/**
 * List the reads of the eager child grouping that are compared by identity, in a fixed order, so a
 * recorded grouping and the current bindings give lists of the same layout.
 * @param shape - Admitted branch shape of the owner
 * @param requiredNames - Names the owner requires; each name is one read
 * @param source - The owner's source
 * @param readsSplitObject - The named source of a split object is read through its children, not here
 * @returns Values for `verifyTrace`
 */
export function readGroupingReads(
  shape: CandidateChildBindings['shape'],
  requiredNames: readonly unknown[] | undefined,
  source: FieldSource,
  readsSplitObject: boolean,
): unknown[] {
  return [
    shape.template,
    shape.isObjectBranch,
    shape.isArrayBranch,
    shape.boundLength,
    shape.requestedLength,
    source.slot,
    source.template,
    source.storage,
    source.itemMembership,
    source.value,
    readsSplitObject ? undefined : source.object,
    source.array,
    requiredNames?.length,
    ...(requiredNames ?? []),
  ];
}
