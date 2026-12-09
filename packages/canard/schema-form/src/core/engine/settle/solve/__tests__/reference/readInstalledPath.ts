import {
  appendSegment,
  parsePointerSegments,
} from '@/schema-form/helpers/jsonPointer';

import type { FieldPath } from '../../../types/address';
import type { FieldSource } from '../../../types/sourceState';

/**
 * Decode a write's canonical address against the installed reference shape.
 * @param bound - Current slot paths, including declared numeric property names
 * @param pointer - Concrete reference address
 * @returns Token path preserving property names and numeric array positions
 */
export const readInstalledPath = (
  bound: ReadonlyMap<string, FieldSource>,
  pointer: string,
): FieldPath => {
  const exact = bound.get(pointer);
  if (exact) return exact.path;
  const path: (string | number)[] = [];
  let prefix = '';
  for (const token of parsePointerSegments(pointer)) {
    if (typeof token !== 'string')
      throw new Error('Expected concrete write path');
    const array = bound.get(prefix)?.array;
    path.push(array && /^(0|[1-9][0-9]*)$/.test(token) ? Number(token) : token);
    prefix = appendSegment(prefix, token);
  }
  return path;
};
