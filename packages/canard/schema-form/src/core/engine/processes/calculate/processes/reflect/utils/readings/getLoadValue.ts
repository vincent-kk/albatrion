import {
  type PointerSegment,
  parsePointerSegments,
} from '@/schema-form/helpers/jsonPointer';

import { readOwnPath } from './readOwnPath';

/**
 * Read one node's immutable load source from the root snapshot.
 * @param snapshot - Configured load snapshot
 * @param path - Absolute JSON Pointer of the node
 * @param segments - Optional prepared syntax for repeated reads
 * @returns The exact retained source reference, or undefined when absent
 */
export const getLoadValue = (
  snapshot: unknown,
  path: string,
  segments?: readonly PointerSegment[],
): unknown =>
  path ? readOwnPath(snapshot, segments ?? parsePointerSegments(path)) : snapshot;
