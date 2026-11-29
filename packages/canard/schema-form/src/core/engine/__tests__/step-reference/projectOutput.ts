import { isRecord } from './isRecord';
import type { Facets, Value } from './types';

/**
 * Apply authored output options to a live reading without changing its local value.
 * @param value - Output assembled from admitted child outputs.
 * @param facets - Selected projection settings.
 * @param isRoot - Whether a compound root must preserve its empty shape.
 * @returns The projected value.
 */
export function projectOutput(
  value: Value,
  facets: Facets,
  isRoot: boolean,
): Value {
  let output = value;
  if (facets.omitTrailingEmpty && Array.isArray(value)) {
    let end = value.length;
    while (end > 0 && (value[end - 1] === null || isEmpty(value[end - 1])))
      end--;
    output = value.slice(0, end);
  }
  const isContainer = Array.isArray(output) || isRecord(output);
  return (facets.omitEmpty ?? isContainer) &&
    isEmpty(output) &&
    !(isRoot && isContainer)
    ? undefined
    : output;
}

/**
 * Test a shallow empty output that has no contents.
 * @param value - A calculated JSON value, including absence.
 * @returns Whether the value represents an empty string, array or object, or absence.
 */
function isEmpty(value: Value): boolean {
  return (
    value === undefined ||
    value === '' ||
    (Array.isArray(value) && value.length === 0) ||
    (isRecord(value) && Object.keys(value).length === 0)
  );
}
