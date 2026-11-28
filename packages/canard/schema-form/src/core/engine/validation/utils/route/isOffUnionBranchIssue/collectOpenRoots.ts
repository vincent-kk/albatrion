import type { ReferenceOccurrence } from './collectReferenceChains';
import { isOpenPointer } from './isOpenPointer';

/**
 * Compute, to a fixed point, the objects the form cannot know every application of: those a
 * `$ref` occurrence leads to from under an applicator the blueprint binds nothing for or from
 * inside an open object. Every object lying inside one of them is open too.
 * @param occurrences - Every `$ref` occurrence of the authored document with its chain.
 * @returns Canonical pointers of the open roots.
 */
export const collectOpenRoots = (
  occurrences: readonly ReferenceOccurrence[],
): ReadonlySet<string> => {
  const roots = new Set<string>();
  for (let isChanged = true; isChanged; ) {
    isChanged = false;
    for (const occurrence of occurrences) {
      if (
        !occurrence.isUnderUntracked &&
        !isOpenPointer(roots, occurrence.pointer)
      )
        continue;
      for (const link of occurrence.chain)
        if (!roots.has(link.pointer)) {
          roots.add(link.pointer);
          isChanged = true;
        }
    }
  }
  return roots;
};
