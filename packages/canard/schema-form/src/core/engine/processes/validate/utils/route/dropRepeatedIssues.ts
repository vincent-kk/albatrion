import { createSafeFingerprint } from '@winglet/common-utils/object';

import type { Dictionary, Fn, Optional } from '@aileron/declare';

import type { ValidationIssue } from '../../types/issue';
import { identifyHiddenContent } from './dropRepeatedIssues/identifyHiddenContent';
import { identifyObject } from './dropRepeatedIssues/identifyObject';

/** The issues that share a key: the only one so far, and a finer division once there are two. */
interface IssueGroup {
  readonly first: ValidationIssue;
  finer?: Map<string, IssueGroup>;
}

/**
 * What two issues are compared by, from the cheapest to all they hold. `source` can carry the whole value, so it is read
 * only when all the rest is equal; what a fingerprint does not show of it is asked last.
 */
const DIVISIONS: readonly Fn<[issue: ValidationIssue], string>[] = [
  ({ dataPath, schemaPath, keyword }) =>
    dataPath + '\n' + schemaPath + '\n' + keyword,
  (issue) => {
    const rest: Dictionary<unknown> = {};
    for (const key of Object.keys(issue))
      if (key !== 'source') rest[key] = Reflect.get(issue, key);
    return createSafeFingerprint(rest);
  },
  createSafeFingerprint,
  identifyHiddenContent,
];

/**
 * Keep one of the issues that are equal in everything. A validator reports a definition once for each branch that leads to
 * it, and nothing in the issues tells the branches apart. Issues whose equality cannot be established stay.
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
  const key = readKey(issue, division);
  const group = groups.get(key);
  if (!group) groups.set(key, { first: issue });
  const next = division + 1;
  if (!group || next === DIVISIONS.length) return !group;
  group.finer ??= new Map([[readKey(group.first, next), { first: group.first }]]);
  return addIssue(group.finer, issue, next);
};

/** The key of an issue in a division; an issue that cannot be read there equals only itself. */
const readKey = (issue: ValidationIssue, division: number): string => {
  try {
    return DIVISIONS[division](issue);
  } catch {
    return identifyObject(issue);
  }
};
