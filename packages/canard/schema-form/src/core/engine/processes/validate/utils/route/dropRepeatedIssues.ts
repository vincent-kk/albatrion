import { createSafeFingerprint } from '@winglet/common-utils/object';

import type { Fn, Optional } from '@aileron/declare';

import type { ValidationIssue } from '../../types/issue';

/** The issues that share a key: the only one so far, and a finer division once there are two. */
interface IssueGroup {
  readonly first: ValidationIssue;
  finer?: Map<string, IssueGroup>;
}

/** What two issues are compared by, from the cheapest to all they hold; `source` can carry the whole value. */
const DIVISIONS: readonly Fn<[issue: ValidationIssue], string>[] = [
  ({ dataPath, schemaPath, keyword }) =>
    dataPath + '\n' + schemaPath + '\n' + keyword,
  ({ source: _, ...issue }) => createSafeFingerprint(issue),
  createSafeFingerprint,
];

/**
 * Keep one of the issues that are equal in everything. A validator reports a definition once for each branch that leads to
 * it, and nothing in the issues tells the branches apart.
 * @param issues - Ordered verdict of a validator, with normalized addresses; it is left as it is.
 * @returns The first issue of each kind in the given order; the given list when none is repeated.
 */
export const dropRepeatedIssues = (
  issues: readonly ValidationIssue[],
): readonly ValidationIssue[] => {
  if (issues.length < 2) return issues;
  const groups = new Map<string, IssueGroup>();
  let kept: Optional<ValidationIssue[]>;
  for (let index = 0; index < issues.length; index++) {
    const issue = issues[index];
    if (addIssue(groups, issue, 0)) kept?.push(issue);
    else kept ??= issues.slice(0, index);
  }
  return kept ?? issues;
};

/**
 * Put an issue into its group, and divide the group further while the issue shares its key.
 * @returns Whether the issue is the first of its kind.
 */
const addIssue = (
  groups: Map<string, IssueGroup>,
  issue: ValidationIssue,
  division: number,
): boolean => {
  const key = DIVISIONS[division](issue);
  const group = groups.get(key);
  if (!group) groups.set(key, { first: issue });
  const next = division + 1;
  if (!group || next === DIVISIONS.length) return !group;
  group.finer ??= new Map([[DIVISIONS[next](group.first), { first: group.first }]]);
  return addIssue(group.finer, issue, next);
};
