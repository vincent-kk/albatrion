import type { LoopCharge } from '../../types/loopCharge';
import type { ProjectedField } from '../../types/projectedField';
import { chargeLoopEvaluation } from './chargeLoopEvaluation';

/**
 * Commit only a complete layout's fold choice to the next calculation pass.
 * @param root - Complete choice and projection for every fixed and repeated item
 * @param folds - Calculation-local source bindings by owning position
 * @param budget - Loop charges kept across layout passes
 * @returns Whether the layout must repeat, or the position that exhausted its budget
 */
export const switchFoldSources = (
  root: ProjectedField,
  folds: Map<string, string>,
  budget: Map<string, LoopCharge>,
): { changed: boolean; exhausted?: ProjectedField } => {
  let changed = false;
  const pending = [root];
  for (const field of pending) {
    const { children, isLive, fold, source } = field;
    if (!isLive) continue;
    pending.push(...children);
    if (!fold || source.slot === fold.initialSlot) continue;
    if (!chargeLoopEvaluation(budget, fold.position, [source.slot]))
      return { changed, exhausted: field };
    folds.set(fold.position, source.slot);
    changed = true;
  }
  return { changed };
};
