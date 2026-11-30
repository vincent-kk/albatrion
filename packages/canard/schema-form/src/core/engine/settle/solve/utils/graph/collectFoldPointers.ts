import { getItemEntries } from '../../../../blueprint';
import type { ProjectedField } from '../../types/projectedField';

/**
 * Locate positions whose selected item kind can change the raw source: the array positions
 * declared with several item folds, each storing its own source.
 * @param root - Current field layout
 * @returns Concrete pointers of the projected positions with more than one fold
 */
export const collectFoldPointers = (
  root: ProjectedField,
): ReadonlySet<string> => {
  const folds = new Set<string>();
  const pending = [root];
  for (const { children, template } of pending) {
    pending.push(...children);
    for (const { pointer, source } of children) {
      const index = source.path.at(-1);
      if (
        typeof index === 'number' &&
        getItemEntries(template, index).length > 1
      )
        folds.add(pointer);
    }
  }
  return folds;
};
