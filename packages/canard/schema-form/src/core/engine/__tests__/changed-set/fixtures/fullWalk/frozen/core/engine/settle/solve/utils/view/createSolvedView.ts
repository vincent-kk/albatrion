// Frozen for judge W from src/core/engine/settle/solve/utils/view/createSolvedView.ts at 544b08ba1.
import type { SolvedView } from '@/schema-form/core/engine/settle/types/solvedState';
import { collectDefaultDependencies } from './collectDefaultDependencies';
import type { createDefaultPlacesReader } from '@/schema-form/core/engine/settle/solve/utils/view/createDefaultPlacesReader';

/**
 * Publish the solved facts in order, with one memoized default collection and fresh rule lists.
 * @param facts - Ordered non-getter keys of the completed view
 * @param getDefaults - Lazy reader bound to this solution's eligible default facts
 * @param defaultGraph - Read prerequisites of the same solution
 * @param injects - Injection attachments in field and declaration order
 * @param resets - Interaction attachments in field and declaration order
 * @returns The completed view, whose getters do not close over Solve's working scope
 */
export function createSolvedView(
  facts: Omit<
    SolvedView,
    | 'defaultPlaces'
    | 'latentDefaultPlaces'
    | 'defaultDependencies'
    | 'injects'
    | 'resetInteraction'
  >,
  getDefaults: ReturnType<typeof createDefaultPlacesReader>,
  defaultGraph: Parameters<typeof collectDefaultDependencies>[0],
  injects: SolvedView['injects'],
  resets: SolvedView['resetInteraction'],
): SolvedView {
  return {
    ...facts,
    get defaultPlaces() {
      return getDefaults().selected;
    },
    get latentDefaultPlaces() {
      return getDefaults().latent;
    },
    get defaultDependencies() {
      const { latent, heldLoadFormulaSlots } = getDefaults();
      return collectDefaultDependencies(
        defaultGraph,
        latent,
        heldLoadFormulaSlots,
      );
    },
    get injects() {
      return [...injects];
    },
    get resetInteraction() {
      return [...resets];
    },
  };
}
