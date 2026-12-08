import type { CheckpointBranch } from '../../projection/candidate/children/CheckpointBranch';
import { sameCandidateDeclaration } from '../../projection/candidate/rows/sameCandidateDeclaration';
import { expandDeclarationBinding } from '../../selection/declarationBinding';

/**
 * Compare two member collections as sets: the same object first, then equal size and membership.
 * @param before - The stored proof's members, absent when it has none
 * @param after - The current proof's members, absent when it has none
 * @returns Whether both hold the same distinct members
 */
function sameMembers<T>(before: ReadonlySet<T> | readonly T[] | undefined, after: ReadonlySet<T> | readonly T[] | undefined): boolean {
  if (before === after) return true;
  if (!before || !after) return false;
  const left = new Set(before);
  const right = new Set(after);
  return left.size === right.size && [...left].every((member) => right.has(member));
}

/**
 * Rule R1 for a branch proof: the same object, or equal in every fact a reader of `range.branch` uses. The opening
 * value is compared by Object.is only, so no user model data is walked; templates by reference; declarations by
 * sameCandidateDeclaration; ancestors, required names and replay positions by reference first, then as sets.
 * @param before - The stored row's proof
 * @param after - The proof the current projection built
 * @returns Whether every reader of the proof decides the same with either
 */
export function sameCheckpointBranch(before: CheckpointBranch, after: CheckpointBranch): boolean {
  if (before === after) return true;
  const { shape: a } = before;
  const { shape: b } = after;
  return a.template === b.template && a.isObjectBranch === b.isObjectBranch && a.isArrayBranch === b.isArrayBranch &&
    a.boundLength === b.boundLength && a.requestedLength === b.requestedLength &&
    (a.opening === b.opening || (!!a.opening && !!b.opening && Object.is(a.opening.value, b.opening.value))) &&
    before.frontier === after.frontier && before.hasTransientInputs === after.hasTransientInputs &&
    sameMembers(before.ancestors, after.ancestors) && sameMembers(before.replayChildren, after.replayChildren) &&
    sameMembers(before.requiredNames, after.requiredNames) && before.layouts.length === after.layouts.length &&
    before.layouts.every((layout, index) => {
      const other = after.layouts[index];
      return layout.template === other.template && layout.isLive === other.isLive &&
        layout.declarations.length === other.declarations.length &&
        layout.declarations.every((declaration, position) => declaration === other.declarations[position] ||
          sameCandidateDeclaration(declaration, expandDeclarationBinding(other.declarations[position])));
    });
}
