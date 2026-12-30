import { createSafeFingerprint } from '@winglet/common-utils/object';

import type { Dictionary, Fn, Optional } from '@aileron/declare';

import type { ValidationIssue } from '../../types/issue';
import { isSameIssue } from './isSameIssue';

/** Different issues that share a key, one as long as nothing else shares it, and their finer division from then on. */
interface IssueGroup {
  readonly issues: ValidationIssue[];
  finer?: Map<string, IssueGroup>;
}

/**
 * The keys that find the issues worth comparing, from the cheapest to all that a fingerprint shows. `source` can carry the
 * whole value, so it is read only when all the rest is equal. `isSameIssue` alone decides.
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
];

/** The key of every issue that cannot be read in a division. */
const UNREADABLE = '';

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
  if (!group) {
    groups.set(key, { issues: [issue] });
    return true;
  }
  const { issues } = group;
  const next = division + 1;
  if (next === DIVISIONS.length) {
    if (issues.some((other) => isSameIssue(other, issue))) return false;
    issues.push(issue);
    return true;
  }
  group.finer ??= new Map([
    [readKey(issues[0], next), { issues: [issues[0]] }],
  ]);
  return addIssue(group.finer, issue, next);
};

const readKey = (issue: ValidationIssue, division: number): string => {
  try {
    return DIVISIONS[division](issue);
  } catch {
    return UNREADABLE;
  }
};
