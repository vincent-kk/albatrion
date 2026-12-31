import { createSafeFingerprint } from '@winglet/common-utils/object';
import type { Dictionary, Fn } from '@aileron/declare';
import type { ValidationIssue } from '../../../types/issue';
import { isSameIssue } from '../isSameIssue';

/** Different issues that share a key, one as long as nothing else shares it, and their finer division from then on. */
export interface IssueGroup {
  /** Those that are not equal. */
  readonly issues: ValidationIssue[];
  /** Present once a second one came to the group. */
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
 * Put an issue into its group, and divide the group further while the issue shares its key.
 * @returns Whether the issue is the first of its kind.
 */
export const addIssue = (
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

/** Read the key of an issue in a division; an issue that cannot be read has one key with all such. */
const readKey = (issue: ValidationIssue, division: number): string => {
  try {
    return DIVISIONS[division](issue);
  } catch {
    return UNREADABLE;
  }
};
