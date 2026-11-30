import type { ProjectedField } from '../../types/projectedField';

/**
 * Commit only a complete layout's fold choice to the next calculation pass.
 * @param root - Complete choice and projection for every fixed and repeated item
 * @param folds - Calculation-local source bindings by owning position
 * @returns Whether a live position ended in another fold than the layout bound its equations to,
 *   so the layout repeats in that fold
 */
export const switchFoldSources = (
  root: ProjectedField,
  folds: Map<string, string>,
): boolean => {
  let changed = false;
  const pending = [root];
  const selected = new Set<string>();
  for (const { children, isLive, fold, source } of pending) {
    if (!isLive) continue;
    pending.push(...children);
    if (!fold || selected.has(fold.position)) continue;
    selected.add(fold.position);
    if (source.slot === fold.initialSlot) continue;
    folds.set(fold.position, source.slot);
    changed = true;
  }
  return changed;
};
