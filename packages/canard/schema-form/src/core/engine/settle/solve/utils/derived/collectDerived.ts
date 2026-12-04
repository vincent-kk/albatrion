import type { BoundDerived } from '../../types/boundDerived';
import type { ProjectedField } from '../../types/projectedField';
import type { ProjectionState } from '../../types/projectionState';
import { collectFieldDerived } from './collectDerived/collectFieldDerived';

/**
 * Gather possible formulas in candidate traversal order.
 * @param state - Current compiled expressions and any reusable bound coordinates
 * @param root - Provisional tree including inactive sources
 * @returns Unique authored formula occurrences and their bound dependencies
 */
export const collectDerived = (
  state: ProjectionState,
  root: ProjectedField,
): BoundDerived[] => {
  const rules = new Map<string, BoundDerived>();
  const pending = [root];
  const singleReads = new Map<string, readonly string[]>();
  for (const field of pending) {
    pending.push(...(field.equationChildren ?? field.children));
    const contributions =
      state.layoutShape?.readDerived(field, () => collectFieldDerived(state, field, singleReads)) ??
      collectFieldDerived(state, field, singleReads);
    for (const contribution of contributions)
      if (!rules.has(contribution.key)) rules.set(contribution.key, contribution);
  }
  return [...rules.values()];
};
