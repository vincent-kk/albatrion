import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { PointerSegment } from '@/schema-form/helpers/jsonPointer';

/**
 * Follow pointer segments through own properties, without resolving any pointer operator.
 * @param source - Snapshot or output the first segment is read from
 * @param segments - Segments from the source; an empty list names the source itself
 * @returns The value held there by reference, or undefined at the first missing step or operator segment
 */
export const readOwnPath = (
  source: unknown,
  segments: readonly PointerSegment[],
): unknown => {
  let value = source;
  for (const name of segments) {
    if (value === null || typeof value !== 'object') return undefined;
    if (typeof name !== 'string' || !hasOwnProperty(value, name)) return undefined;
    value = Reflect.get(value, name);
  }
  return value;
};
