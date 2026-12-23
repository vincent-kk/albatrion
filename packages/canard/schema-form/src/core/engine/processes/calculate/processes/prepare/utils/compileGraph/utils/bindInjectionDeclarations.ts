import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import { K_ARRAY, K_NULL, K_OBJECT } from '../../../../../structures/contract/utils/kinds/kindBits';

import { LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { FieldFacts } from '../../../../../structures/graph/types/compiledGraph';
import type { Graph } from '../../../../../structures/graph/types/graph';
import { orderReferenceSettings } from '../../../../../../../foundations/utils/selection/orderReferenceSettings';
import { bindSourceRoutes } from './bindSourceRoutes';
import { markInjectionReach } from './markInjectionReach';
import type { ContributionInput, GraphInput } from '../../../../../structures/contract/types/graphInput';

/**
 * Index the handlers of a whole root by field, in increasing precedence. Handlers of different fields keep one authored
 * rank; within a field a declaration beside a `$ref` wins over the one of its target.
 * @param root - The root graph that owns the schema facts.
 * @param facts - Field facts in each graph and item template.
 * @param compare - The authored declaration order from GraphInput.
 * @returns Whether the root has attached handlers.
 */
export function bindInjectionDeclarations(root: Graph, facts: ReadonlyMap<Graph, readonly FieldFacts[]>, compare: GraphInput['compareContributions']): boolean {
  const attachments: { graph: Graph; local: number; handlers: readonly ContributionInput[] }[] = [];
  for (const [graph, fields] of facts) {
    for (let local = 0; local < fields.length; local++) {
      const mask = graph.accept[local];
      if (graph.kind[local] !== LEAF && ((mask & K_NULL) !== 0 || (mask & (K_OBJECT | K_ARRAY)) === (K_OBJECT | K_ARRAY))) bindSourceRoutes(root, graph, local);
      const handlers = orderReferenceSettings(
        fields[local].selections.filter(({ inject }) => inject),
        ({ referencePriority }) => referencePriority,
      );
      if (!handlers.length) continue;
      if (graph.kind[local] !== LEAF) root.hasContainerInjections = true;
      attachments.push({ graph, local, handlers });
    }
  }
  const authored = attachments.flatMap(({ handlers }) => handlers).sort(compare);
  const ranks = new Map<ContributionInput, number>();
  let rank = 0;
  authored.forEach((contribution, index) => {
    if (index && compare(authored[index - 1], contribution) !== 0) rank++;
    ranks.set(contribution, rank);
  });
  for (const { graph, local, handlers } of attachments)
    (graph.injectionRules ??= new Map()).set(
      local,
      handlers.map((contribution) => {
        const callback = contribution.inject!;
        return { contribution, rank: ranks.get(contribution)!, callback, declaration: { schemaPath: callback.schemaPath, kind: CONTROL_KEY.inject } };
      }),
    );
  if (attachments.length) {
    root.injectionFacts = facts;
    markInjectionReach(root, facts.keys());
  }
  return attachments.length !== 0;
}
