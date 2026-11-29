import {
  parsePointer,
  resolvePointer,
} from '@/schema-form/helpers/jsonPointer';

import type { ValidationIssue } from '../../../types/issue';

/** Address of a nested error's host and identity of its violation. */
type NestedIssue = readonly [host: string, issue: string];

/** Differences between nested deliveries and the truth issues they should cover. */
export interface NestedIssuePlacement {
  /** Reported truth issues missing from their nearest node. */
  readonly missing: readonly NestedIssue[];
  /** Deliveries without a corresponding truth issue at their host. */
  readonly extra: readonly NestedIssue[];
}

/**
 * Compare the nested lists with truth issues at addresses without a field.
 * @param truth - Issues from the specialised schema.
 * @param written - Issue keys reported by the whole-schema validator.
 * @param shown - Issue keys already covered by nodes' own errors.
 * @param nested - Every issue delivered to a node's nested list, with its host path.
 * @param fields - Paths of every mounted node.
 * @param toIssueKey - Common issue identity across the form and the oracle.
 * @returns Missing and extra nested deliveries, retaining multiplicity.
 */
export const compareNestedIssuePlacement = (
  truth: readonly ValidationIssue[],
  written: readonly string[],
  shown: readonly string[],
  nested: readonly NestedIssue[],
  fields: ReadonlySet<string>,
  toIssueKey: (issue: ValidationIssue) => string,
): NestedIssuePlacement => {
  const reported = new Map<string, number>();
  for (const key of written) reported.set(key, (reported.get(key) ?? 0) + 1);
  const own = shown.slice();
  const extra = nested.slice();
  const missing: NestedIssue[] = [];
  for (const issue of truth) {
    const key = toIssueKey(issue);
    const remaining = reported.get(key) ?? 0;
    if (remaining > 0) reported.set(key, remaining - 1);
    const index = own.indexOf(key);
    if (index >= 0) {
      own.splice(index, 1);
      continue;
    }
    if (fields.has(issue.dataPath) || !parsePointer(issue.dataPath).isAbsolute)
      continue;
    const host = nearestField(issue.dataPath, fields);
    const match = extra.findIndex(
      ([path, issueKey]) => path === host && issueKey === key,
    );
    if (match >= 0) extra.splice(match, 1);
    else if (remaining > 0) missing.push([host, key]);
  }
  return { missing, extra };
};

/**
 * Find the deepest mounted prefix of the issue's address.
 * @param path - Absolute data pointer.
 * @param fields - Paths of every mounted node, including the root.
 * @returns The nearest node's path.
 */
const nearestField = (path: string, fields: ReadonlySet<string>): string => {
  while (path && !fields.has(path)) path = resolvePointer(path, '..');
  return path;
};
