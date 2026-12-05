import { parsePointerSegments } from '@/schema-form/helpers/jsonPointer';

import type { WriteTarget } from '../../../types/write';

/**
 * Decode the committed address of a live reference.
 * @param path - Absolute pointer produced by the record path writer
 * @returns Decoded names with object and array distinction deferred to installation
 */
export function readRecordWriteTarget(path: string): WriteTarget {
  return {
    segments: parsePointerSegments(path).filter(
      (segment): segment is string => typeof segment === 'string',
    ),
  };
}
