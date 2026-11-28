import {
  parsePointer,
  resolvePointer,
} from '@/schema-form/helpers/jsonPointer';

import type { ValidationIssue } from '../../../types/issue';

/** Address of a nested error's host and identity of its violation. */
type NestedIssue = readonly [host: string, issue: string];

/** Differences between nested deliveries and the truth issues they should cover. */
export interface NestedIssuePlacement {
  /** Expected deliveries absent from their nearest node. */
  readonly missing: readonly NestedIssue[];
  /** Deliveries without a corresponding truth issue at their host. */
  readonly extra: readonly NestedIssue[];
}

/**
 * Compare the nested lists with truth issues at addresses without a field.
 * @param truth - Issues from the specialised schema.
 * @param shown - Issue keys already covered by nodes' own errors.
 * @param nested - Every issue delivered to a node's nested list, with its host path.
 * @param fields - Paths of every mounted node.
 * @param toIssueKey - Common issue identity across the form and the oracle.
 * @returns Missing and extra nested deliveries, retaining multiplicity.
 */
export const compareNestedIssuePlacement = (
  truth: readonly ValidationIssue[],
  shown: readonly string[],
  nested: readonly NestedIssue[],
  fields: ReadonlySet<string>,
  toIssueKey: (issue: ValidationIssue) => string,
): NestedIssuePlacement => {
  const own = shown.slice();
  const extra = nested.slice();
  const missing: NestedIssue[] = [];
  for (const issue of truth) {
    const key = toIssueKey(issue);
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
    else missing.push([host, key]);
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
