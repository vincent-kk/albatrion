import type { ProjectedField } from '../../types/projectedField';

/**
 * Locate positions whose selected item kind can change the raw source.
 * @param root - Current field layout including every candidate
 * @returns Concrete pointers occupied by independent alternative sources
 */
export const collectFoldPointers = (
  root: ProjectedField,
): ReadonlySet<string> => {
  const folds = new Set<string>();
  const pending = [root];
  for (const { children } of pending) {
    pending.push(...children);
    const positions = new Map<string, string>();
    for (const { pointer, source } of children) {
      if (typeof source.path.at(-1) !== 'number') continue;
      const first = positions.get(pointer);
      if (first === undefined) positions.set(pointer, source.slot);
      else if (first !== source.slot) folds.add(pointer);
    }
  }
  return folds;
};
