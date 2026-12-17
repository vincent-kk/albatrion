import { isPlainObject } from '@winglet/common-utils/filter';

import {
  joinPointer,
  parseStandardPointer,
} from '@/schema-form/helpers/jsonPointer';

import type { ValidationIssue } from '../../../types/issue';

/** Truth and display counts compared at original validator instance locations. */
export interface IssuePlacement {
  /** Truth issues with a field that are missing from the permitted display nodes. */
  readonly missing: readonly string[];
  /** Truth issues whose location has no field, even if an ancestor shows them. */
  readonly noField: number;
  /** Shown issues beyond the truth, including duplicates. */
  readonly extra: number;
}

/**
 * Compare a truth issue at its original AJV instance location, counting repeated issues.
 * @param truth - Normalized issues from the specialised schema.
 * @param shown - Displayed issues with the paths of the nodes showing them.
 * @param fields - Paths of all nodes in the mounted form.
 * @returns Display omissions, truth without fields, and shown issues beyond the truth.
 */
export const compareIssuePlacement = (
  truth: readonly ValidationIssue[],
  shown: ReadonlyMap<ValidationIssue, string>,
  fields: ReadonlySet<string>,
): IssuePlacement => {
  const displayed = [...shown].map(([issue, host]) => ({
    ...readOriginalIssue(issue),
    host,
    rejectedKey: issue.rejectedKey,
  }));
  const missing: string[] = [];
  let noField = 0;
  for (const issue of truth) {
    const { key, path, parent, name } = readOriginalIssue(issue);
    const hasField = fields.has(path);
    if (!hasField) noField++;
    const index = displayed.findIndex(
      (candidate) =>
        candidate.key === key &&
        (!hasField ||
          candidate.host === path ||
          (issue.keyword === 'required' && candidate.host === issue.dataPath) ||
          (candidate.host === parent && candidate.rejectedKey === name)),
    );
    if (index >= 0) displayed.splice(index, 1);
    else if (hasField) missing.push(key);
  }
  return { missing, noField, extra: displayed.length };
};

/**
 * Read the common AJV error identity before the plugins rewrite display locations.
 * @param issue - A normalized issue carrying the original AJV source.
 * @returns The multiset key and the corresponding form address with its parent and last key.
 */
const readOriginalIssue = (issue: ValidationIssue) => {
  const source = isPlainObject(issue.source) ? issue.source : {};
  const instancePath = source.instancePath ?? source.dataPath;
  if (typeof instancePath !== 'string')
    throw new Error('Expected an original AJV instance pointer');
  const segments = parseStandardPointer(instancePath);
  return {
    key: JSON.stringify([
      instancePath,
      issue.keyword,
      issue.details ?? {},
      issue.keyword === 'false schema' ? (source.propertyName ?? null) : null,
    ]),
    path: joinPointer(segments),
    parent: joinPointer(segments.slice(0, -1)),
    name: segments[segments.length - 1],
  };
};
