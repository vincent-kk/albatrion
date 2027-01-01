/**
 * Tell whether an address, or one above it, is among some addresses.
 * @param path - Data pointer, also one that a validator wrote and no field has.
 * @param paths - Data pointers; the empty one holds every address.
 */
export const isWithinPaths = (
  path: string,
  paths: ReadonlySet<string>,
): boolean => {
  let place = path;
  while (!paths.has(place)) {
    if (!place) return false;
    place = place.slice(0, Math.max(place.lastIndexOf('/'), 0));
  }
  return true;
};
