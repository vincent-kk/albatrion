import {
  JSONPointer as $,
  parsePointerSegments,
} from '@/schema-form/helpers/jsonPointer';

import type { ValidationIssue } from '../../../types/issue';

/** Prefix of an authored fragment-rooted JSON Pointer. */
const FRAGMENT_PREFIX = `${$.Fragment}${$.Separator}`;

/**
 * Read an issue's schema location as decoded segments, the failing keyword last.
 * @param issue - Normalized issue; its location may restart at a reference.
 * @returns The segments; undefined when the location is not a `#`-rooted pointer of names or ends at another keyword.
 */
export const readIssueLocation = (
  issue: ValidationIssue,
): string[] | undefined => {
  const schemaPath = issue.schemaPath;
  if (!schemaPath?.startsWith(FRAGMENT_PREFIX)) return undefined;
  const location: string[] = [];
  for (const segment of parsePointerSegments(schemaPath)) {
    if (typeof segment !== 'string') return undefined;
    location.push(segment);
  }
  const keyword = location[location.length - 1];
  if (
    keyword === undefined ||
    (issue.keyword !== undefined && keyword !== issue.keyword)
  )
    return undefined;
  return location;
};
