import { BOUND_RANKS } from '../../../../../foundations/utils/ranks/boundRanks';
import type { AnalysisContext, MutableNode } from '../../../types/analysis';

/**
 * Publish recursive child layout through a memo that a frozen template can use.
 * @param context - Tables extended by successful materialization.
 * @param node - Template with complete declarations and a deferred child layout.
 * @param populate - Constructor that fills one draft layout.
 */
export function deferNodeChildren(
  context: AnalysisContext,
  node: MutableNode,
  populate: (draft: MutableNode) => void,
): void {
  const empty = node.childEntries;
  let layout: MutableNode | undefined;
  Object.defineProperties(node, {
    childEntries: {
      enumerable: true,
      get: () => layout?.childEntries ?? empty,
    },
    childGates: { get: () => layout?.childGates },
    hasPropertyCandidates: { get: () => layout?.hasPropertyCandidates },
    item: { get: () => layout?.item },
    itemCandidates: { get: () => layout?.itemCandidates },
    prefixItems: { get: () => layout?.prefixItems },
    prefixItemCandidates: { get: () => layout?.prefixItemCandidates },
    [BOUND_RANKS]: { get: () => layout?.[BOUND_RANKS] },
    materializeChildren: {
      value() {
        if (layout) return;
        const nodeCount = context.nodes.length;
        const fragmentCount = context.fragments.length;
        const declarationId = context.declarationId;
        const draft = { ...node, childEntries: [] };
        try {
          populate(draft);
        } catch (error) {
          for (const [key, templates] of context.templates)
            if (templates.some(({ id }) => id >= nodeCount))
              context.templates.delete(key);
          context.nodes.length = nodeCount;
          context.fragments.length = fragmentCount;
          for (let id = declarationId; id < context.declarationId; id++) {
            context.declarationOwners?.delete(id);
            context.layoutPlaces?.delete(id);
          }
          context.declarationId = declarationId;
          throw error;
        }
        if (process.env.NODE_ENV !== 'production') {
          Object.freeze(draft.childEntries);
          for (let id = nodeCount; id < context.nodes.length; id++) {
            const child = context.nodes[id];
            Object.freeze(child.childEntries);
            Object.freeze(child);
          }
        }
        layout = draft;
      },
    },
  });
}
