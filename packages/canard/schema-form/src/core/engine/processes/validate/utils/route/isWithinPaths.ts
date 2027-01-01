import { readParentPointerEnd } from '@/schema-form/helpers/jsonPointer';

/**
 * Tell whether an address, or one above it, is among some addresses.
 * @param path - Data pointer, also one that a validator wrote and no field has.
 * @param paths - Data pointers; the empty one holds every address.
 */
export const isWithinPaths = (
  path: string,
  paths: ReadonlySet<string>,
): boolean => {
  for (let end = path.length; end >= 0; end = readParentPointerEnd(path, end))
    if (paths.has(path.slice(0, end))) return true;
  return false;
};
