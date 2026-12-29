import type { ContributionInput } from '../../types/graphInput';
import { isAlternative } from './isAlternative';
import { isHead } from './splitRuns';

/**
 * Name the declaration at the root of a template that a run leads to (`splitRuns`). Runs with one name are ways to one
 * declaration.
 * @param candidate - The index of the edge that brings the run.
 * @param head - The first declaration of the run.
 */
export function readRootAddress(
  candidate: number,
  head: ContributionInput,
): string {
  const kind = head.admissionOnly
    ? 'tag'
    : head.host.climbSteps > 0
      ? 'control'
      : isHead(head)
        ? ''
        : 'target';
  return JSON.stringify([candidate, head.schemaPath, kind, isAlternative(head)]);
}
