import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type {
  FieldNodeRecord,
  PendingIssueChanges,
} from '../../../../structures/record';
import type { ValidationIssue } from '../../types/issue';
import { groupIssuesByOwner } from './groupIssuesByOwner';
import { isValidationIssue } from './isValidationIssue';
import { isWithinPaths } from './isWithinPaths';
import { replaceKeptLists } from './placeKeptIssues/replaceKeptLists';

/**
 * Give the issues in effect at some places, and below them, to the nodes that edit those places now. A node that no validation covered
 * takes none, and what is shown of any other place stays. The validator is not asked.
 * @param root - Live form root, whose tree is the final one.
 * @param places - The addresses of those places.
 * @param former - Gains the list that each changed node showed before.
 */
export const placeKeptIssues = <Self extends FieldNodeRecord<Self>>(
  root: Self,
  places: ReadonlySet<string>,
  former: Pick<PendingIssueChanges<Self>, 'own' | 'unbound'>,
): void => {
  const { runtime } = root;
  const isPlaced = (issue: unknown): boolean =>
    isValidationIssue(issue) && isWithinPaths(issue.dataPath, places);
  const issues: readonly ValidationIssue[] =
    runtime.effectiveValidationErrors ?? EMPTY_ARRAY;
  const validated = runtime.validatedPaths ?? new Set<string>();
  const groups = groupIssuesByOwner(
    root,
    issues.filter(isPlaced),
    ({ path }) => isWithinPaths(path, validated),
  );
  replaceKeptLists<unknown, unknown>(
    (runtime.validationErrors ??= new Map()),
    groups.own,
    isPlaced,
    issues,
    former.own,
  );
  replaceKeptLists(
    (runtime.unboundValidationErrors ??= new Map()),
    groups.unbound,
    isPlaced,
    issues,
    former.unbound,
  );
};
