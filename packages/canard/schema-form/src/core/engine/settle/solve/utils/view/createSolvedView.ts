import type { SolvedView } from '../../../types/solvedState';
import type { SolvedContributors } from '../../types/solvedContributors';
import type { AttachmentContexts } from './AttachmentContexts';
import { collectDefaultDependencies } from './collectDefaultDependencies';
import type { createDefaultPlacesReader } from './createDefaultPlacesReader';
import { readInjectHandler } from './readInjectHandler';

/**
 * Publish ordered facts with fresh attachment lists for each observation.
 * @param facts - Ordered non-getter keys of the completed view
 * @param getDefaults - Lazy reader bound to this solution's eligible default facts
 * @param defaultGraph - Read prerequisites of the same solution
 * @param recipes - Immutable, ordered attachment and strategy-opening contributors
 * @param contexts - Contexts pinned to this publication and its occurrences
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
  { attachments, openings: selectedOpenings }: Pick<SolvedContributors, 'attachments' | 'openings'>,
  contexts: AttachmentContexts,
): SolvedView {
  const attachmentCount = attachments.size;
  let injects: SolvedView['injects'] | undefined;
  let resets: SolvedView['resetInteraction'] | undefined;
  let openings: SolvedView['strategyOpenings'];
  let openingDirectory: SolvedContributors['openings'] | undefined = selectedOpenings;
  const view: SolvedView = {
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
    /** @returns A fresh list of attached injectors in declaration order. */
    get injects() {
      if (!attachmentCount) return [];
      if (!injects) {
        const ordered: SolvedView['injects'][number][] = [];
        for (const [occurrence, recipe] of attachments) {
          const positions = recipe.injects?.[0]?.arrayPositions.slice();
          for (const { authored, expression, rule, order, preorder } of recipe.injects ?? []) {
            const handler = readInjectHandler(authored, expression);
            if (!handler) throw new Error('Missing handler in a published injection recipe');
            ordered.push({
              rule: { ...rule },
              order,
              preorder,
              arrayPositions: positions ?? [],
              handler,
              context: contexts.get(occurrence),
            });
          }
        }
        injects = ordered;
      }
      return [...injects];
    },
    /** @returns A fresh list of attached resets in declaration order. */
    get resetInteraction() {
      if (!attachmentCount) return [];
      if (!resets) {
        const ordered: SolvedView['resetInteraction'][number][] = [];
        for (const [occurrence, recipe] of attachments)
          for (const { facet, rule, predicate, host } of recipe.resets ?? [])
            ordered.push({
              rule: { ...rule },
              predicate,
              reportingDeclaration: contexts.readDeclaration(occurrence, facet),
              context: contexts.get(occurrence, rule.schemaPath),
              ...(host !== undefined && { host }),
            });
        resets = ordered;
      }
      return [...resets];
    },
  };
  if (selectedOpenings.size)
    Object.defineProperty(view, 'strategyOpenings', {
      configurable: true,
      enumerable: true,
      /** @returns The selected opening sequence for this publication. */
      get() {
        if (openingDirectory) {
          openings = [...openingDirectory.values()];
          openingDirectory = undefined;
        }
        return openings;
      },
    });
  return view;
}
