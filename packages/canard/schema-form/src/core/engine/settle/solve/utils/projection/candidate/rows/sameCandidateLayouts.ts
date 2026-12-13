import type { CheckpointBranch } from '../children/CheckpointBranch';
import type { CandidateChildBindings } from '../children/candidateBranch';
import { sameCandidateDeclaration } from './sameCandidateDeclaration';

/**
 * Compare recorded child layouts with the current ones: same templates, liveness and declarations.
 * @param before - Layouts recorded with an earlier grouping
 * @param current - Layouts the owner binds now
 * @returns Whether collectors bind the same declarations in the same order
 */
export function sameCandidateLayouts(
  before: CheckpointBranch['layouts'],
  current: CandidateChildBindings['layouts'],
): boolean {
  return before.length === current.length && before.every((layout, ordinal) => {
    const now = current[ordinal];
    return layout.template === now.template && layout.isLive === now.isLive &&
      layout.declarations.length === now.declarations.length &&
      now.declarations.every((declaration, index) =>
        sameCandidateDeclaration(layout.declarations[index], declaration));
  });
}
