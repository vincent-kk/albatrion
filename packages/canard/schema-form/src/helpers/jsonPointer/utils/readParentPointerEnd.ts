import { JSONPointer } from '../constants/JSONPointer';

/**
 * Read the preceding prefix boundary without allocating a parent address.
 * @param path - Canonical node address rooted at the empty pointer
 * @param end - Length of a prefix ending at a segment boundary
 * @returns Length of that prefix's parent pointer, or -1 at the root
 */
export const readParentPointerEnd = (path: string, end: number): number =>
  end === 0 ? -1 : path.lastIndexOf(JSONPointer.Separator, end - 1);
