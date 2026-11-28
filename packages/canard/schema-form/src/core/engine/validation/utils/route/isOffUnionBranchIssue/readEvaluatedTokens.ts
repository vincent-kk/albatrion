import { parsePointerSegments } from '@/schema-form/helpers/jsonPointer';

import type { ValidationIssue } from '../../../types/issue';

/** Keywords whose last location step places one child schema, as the plugins test before moving a `false schema` issue. */
const CHILD_KEYWORDS = [
  'properties',
  'patternProperties',
  'items',
  'prefixItems',
];

/** Keywords followed by an authored name or a tuple position, skipped when finding the last step's keyword. */
const NAMING_KEYWORDS = [
  'properties',
  'patternProperties',
  'definitions',
  'dependencies',
  '$defs',
  'dependentSchemas',
  'prefixItems',
];

/**
 * Read the instance path the failing keyword was evaluated on. The validator plugins move two
 * kinds of issue away from it and this undoes exactly those: a `required` issue is reported at
 * the missing property, one token below; a `false schema` issue whose location ends in a child
 * step is reported at the parent with the rejected property in `rejectedKey`, one token above.
 * @param issue - Normalized issue with an absolute `dataPath`.
 * @param location - Decoded segments of the issue's schema location, the failing keyword last.
 * @returns The decoded instance tokens, or null when `dataPath` holds a pointer operator.
 */
export const readEvaluatedTokens = (
  issue: ValidationIssue,
  location: readonly string[],
): string[] | null => {
  const tokens: string[] = [];
  for (const segment of parsePointerSegments(issue.dataPath)) {
    if (typeof segment !== 'string') return null;
    tokens.push(segment);
  }
  const keyword = location[location.length - 1];
  if (keyword === 'required') tokens.pop();
  else if (
    keyword === 'false schema' &&
    issue.rejectedKey !== undefined &&
    isChildLocation(location)
  )
    tokens.push(issue.rejectedKey);
  return tokens;
};

/**
 * Report whether a location's last step before its failing keyword places one child schema.
 * @param location - Decoded location segments, the failing keyword last.
 * @returns True when that step is `properties/<k>`, `patternProperties/<re>`, `items`, `items/<i>` or `prefixItems/<i>`.
 */
const isChildLocation = (location: readonly string[]): boolean => {
  const last = location.length - 2;
  let isName = false;
  for (let index = 0; index < last; index++)
    isName =
      !isName &&
      (NAMING_KEYWORDS.includes(location[index]) ||
        (location[index] === 'items' && /^\d+$/.test(location[index + 1])));
  return CHILD_KEYWORDS.includes(location[last - Number(isName)]);
};
