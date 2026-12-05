import { hasOwnProperty } from '@winglet/common-utils/lib';

import {
  type PointerSegment,
  parsePointerSegments,
} from '@/schema-form/helpers/jsonPointer';

import { PublishedLoadData } from './PublishedLoadData';

/**
 * Read one node's immutable load source from the root snapshot.
 * @param snapshot - Load data with any alignment captured for a retired read
 * @param path - Absolute JSON Pointer of the node
 * @param segments - Optional prepared syntax for repeated reads
 * @returns The exact retained source reference, or undefined when absent
 */
export const getLoadValue = (
  snapshot: unknown,
  path: string,
  segments?: readonly PointerSegment[],
): unknown => {
  const tokens = path ? segments ?? parsePointerSegments(path) : [];
  if (snapshot instanceof PublishedLoadData)
    return tokens.every((token) => typeof token === 'string')
      ? snapshot.read(path, tokens)
      : undefined;
  let value = snapshot;
  for (const name of tokens) {
    if (value === null || typeof value !== 'object') return undefined;
    if (typeof name !== 'string' || !hasOwnProperty(value, name)) return undefined;
    value = Reflect.get(value, name);
  }
  return value;
};
