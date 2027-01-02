import { parsePointerSegments } from '@/schema-form/helpers/jsonPointer';
import {
  SCHEMA_KEYWORD_REQUIRED,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import { FALSE_SCHEMA_KEYWORD } from '../../../constants/schemaRouting';
import type { ValidationIssue } from '../../../types/issue';

/**
 * Read the instance locations the failing keyword can have been evaluated on. A validator
 * plugin moves two kinds of issue away from it: a `required` issue is reported at the missing
 * property, one token below, and this undoes that move. A `false schema` issue with a
 * `rejectedKey` was either moved to the parent with the rejected property in `rejectedKey` or
 * reported where it was evaluated, depending on how the plugin that wrote it reads the location;
 * the router cannot know which plugin wrote it, so both locations are candidates.
 * @param issue - Normalized issue with an absolute `dataPath`.
 * @param keyword - The issue's failing keyword: the last segment of its schema location.
 * @returns One list of decoded instance tokens, two for a `false schema` issue with a
 *   `rejectedKey` (`dataPath`, then `dataPath` with the key), or null when `dataPath` holds a
 *   pointer operator.
 */
export const readEvaluatedLocations = (
  issue: ValidationIssue,
  keyword: string,
): string[][] | null => {
  const tokens: string[] = [];
  for (const segment of parsePointerSegments(issue.dataPath)) {
    if (typeof segment !== 'string') return null;
    tokens.push(segment);
  }
  if (keyword === SCHEMA_KEYWORD_REQUIRED) tokens.pop();
  else if (keyword === FALSE_SCHEMA_KEYWORD && issue.rejectedKey !== undefined)
    return [tokens, [...tokens, issue.rejectedKey]];
  return [tokens];
};
