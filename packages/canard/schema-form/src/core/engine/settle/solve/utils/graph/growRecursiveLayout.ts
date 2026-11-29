import type { DeclarationKey } from '../../../types/address';
import type { SolveInput } from '../../../types/solve';
import type { ProjectedField } from '../../types/projectedField';
import type { RecursiveDemand } from '../../types/recursiveDemand';
import { inheritLineage } from '../source/inheritLineage';

/** Longest chain a single authored declaration may demand in one settlement. */
const RECURSION_LIMIT = 50;

/**
 * Admit newly demanded shapes using the nearest owner's inherited lineage.
 * @param input - Lineage already installed and effective write provenance
 * @param root - Most recent complete projection of the layout
 * @param discovered - Demands already charged across layouts of this solve
 * @returns Whether to analyze another layout, or the first exhausted demand
 */
export const growRecursiveLayout = (
  input: SolveInput,
  root: ProjectedField,
  discovered: Map<string, RecursiveDemand>,
): { changed: boolean; exhausted?: RecursiveDemand } => {
  const lineages = new Map<string, Map<DeclarationKey, number>>();
  const pending = [root];
  let changed = false;
  for (const field of pending) {
    pending.push(...field.children);
    const { source } = field;
    const parent =
      source.parentSlot === undefined
        ? undefined
        : lineages.get(source.parentSlot);
    const counts = inheritLineage(input, source, parent);
    const demand = discovered.get(source.slot) ?? field.recursion;
    if (demand) {
      const count =
        Math.max(
          counts.get(demand.declaration) ?? 0,
          parent?.get(demand.declaration) ?? 0,
        ) + 1;
      if (count > RECURSION_LIMIT) return { changed, exhausted: demand };
      counts.set(demand.declaration, count);
      if (!discovered.has(source.slot)) {
        discovered.set(source.slot, demand);
        changed = true;
      }
    }
    lineages.set(source.slot, counts);
  }
  return { changed };
};
