/**
 * Test ancestry on canonical pointers by token boundaries.
 * @param ancestor - Ancestor or same path.
 * @param path - Candidate descendant.
 * @returns Whether both paths address the same field or the first contains the second.
 */
export function atOrBelow(ancestor: string, path: string): boolean {
  return path === ancestor || path.startsWith(ancestor + '/');
}
