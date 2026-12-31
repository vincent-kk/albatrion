import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { FieldNodeRecord } from '../../../../structures/record';
import type { ValidationIssue } from '../../types/issue';
import { groupIssuesByOwner } from './groupIssuesByOwner';
import { isValidationIssue } from './isValidationIssue';
import { isWithinPaths } from './isWithinPaths';
import { replaceKeptLists } from './placeKeptIssues/replaceKeptLists';

/** The nodes whose lists of validator issues changed, by the kind of list. */
export interface ReplacedIssueLists<Self> {
  /** Nodes that show other issues at the values they edit; the store can hold a key of another tree. */
  readonly own: ReadonlySet<unknown>;
  /** Nodes that show other issues at places below them that have no field. */
  readonly unbound: ReadonlySet<Self>;
}

/**
 * Give the issues in effect at some places, and below them, to the nodes that edit those places now. A node that no validation covered
 * takes none, and what is shown of any other place stays. The validator is not asked.
 * @param root - Live form root, whose tree is the final one.
 * @param nodes - The nodes at those places; one that has left counts no more.
 */
export const placeKeptIssues = <Self extends FieldNodeRecord<Self>>(
  root: Self,
  nodes: readonly Self[],
): ReplacedIssueLists<Self> => {
  const { runtime } = root;
  const places = new Set(
    nodes.flatMap(({ isDetached, path }) => (isDetached ? [] : path)),
  );
  const isPlaced = (issue: unknown): boolean =>
    isValidationIssue(issue) && isWithinPaths(issue.dataPath, places);
  const issues: readonly ValidationIssue[] =
    runtime.effectiveValidationErrors ?? EMPTY_ARRAY;
  const covered = runtime.validatedPaths ?? new Set<string>();
  const groups = groupIssuesByOwner(
    root,
    issues.filter(isPlaced),
    ({ path }) => isWithinPaths(path, covered),
  );
  return {
    own: replaceKeptLists<unknown, unknown>(
      (runtime.validationErrors ??= new Map()),
      groups.own,
      isPlaced,
    ),
    unbound: replaceKeptLists(
      (runtime.unboundValidationErrors ??= new Map()),
      groups.unbound,
      isPlaced,
    ),
  };
};
