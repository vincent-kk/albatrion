import { isArray } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { PointerSegment } from '@/schema-form/helpers/jsonPointer';

import { isCanonicalArrayIndex } from '../../../../../../foundations/utils/paths/isCanonicalArrayIndex';

/**
 * Follow pointer segments through own properties, without resolving any pointer operator. A list has its positions only, not
 * its `length`.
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
    if (isArray(value) && !isCanonicalArrayIndex(name)) return undefined;
    value = Reflect.get(value, name);
  }
  return value;
};
