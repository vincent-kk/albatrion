/**
 * Report whether an authored object is open: it is an open root or lies inside one.
 * @param roots - Canonical pointers of the open roots, or null when every object is open.
 * @param pointer - Canonical `#`-rooted pointer of the object.
 * @returns True when the pointer or one of its ancestors is an open root.
 */
export const isOpenPointer = (
  roots: ReadonlySet<string> | null,
  pointer: string,
): boolean => {
  if (roots === null) return true;
  if (!roots.size) return false;
  for (let path = pointer; ; path = path.slice(0, path.lastIndexOf('/'))) {
    if (roots.has(path)) return true;
    if (path.lastIndexOf('/') < 0) return false;
  }
};
