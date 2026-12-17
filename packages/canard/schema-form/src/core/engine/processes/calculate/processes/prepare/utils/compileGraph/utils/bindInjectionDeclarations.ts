import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import { K_ARRAY, K_NULL, K_OBJECT } from '../../../../../structures/contract/utils/kinds/kindBits';

import { LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { FieldFacts } from '../../../../../structures/graph/types/compiledGraph';
import type { Graph } from '../../../../../structures/graph/types/graph';
import { bindSourceRoutes } from './bindSourceRoutes';
import { markInjectionReach } from './markInjectionReach';
import type { ContributionInput, GraphInput } from '../../../../../structures/contract/types/graphInput';

/**
 * Index the selected, fixed-layout handler attachments of a whole root (MODEL 266, 270).
 * @param root - The root graph that owns the schema facts.
 * @param facts - Field facts in each graph and item template.
 * @param compare - The authored declaration order from GraphInput.
 * @returns Whether the root has attached handlers.
 */
export function bindInjectionDeclarations(root: Graph, facts: ReadonlyMap<Graph, readonly FieldFacts[]>, compare: GraphInput['compareContributions']): boolean {
  const sites: { graph: Graph; local: number; contribution: ContributionInput }[] = [];
  for (const [graph, fields] of facts) {
    for (let local = 0; local < fields.length; local++) {
      const mask = graph.accept[local];
      if (graph.kind[local] !== LEAF && ((mask & K_NULL) !== 0 || (mask & (K_OBJECT | K_ARRAY)) === (K_OBJECT | K_ARRAY))) bindSourceRoutes(root, graph, local);
      for (const contribution of fields[local].selections) {
        if (!contribution.injectTo) continue;
        if (graph.kind[local] !== LEAF) root.hasContainerInjections = true;
        sites.push({ graph, local, contribution });
      }
    }
  }
  sites.sort((left, right) => compare(left.contribution, right.contribution));
  let rank = 0;
  sites.forEach(({ graph, local, contribution }, index) => {
    if (index && compare(sites[index - 1].contribution, contribution) !== 0) rank++;
    const rules = graph.injectionRules ??= new Map();
    const site = rules.get(local) ?? [];
    if (!site.length) rules.set(local, site);
    const callback = contribution.injectTo!;
    site.push({ rank, callback, declaration: { schemaPath: callback.schemaPath, kind: CONTROL_KEY.injectTo } });
  });
  if (sites.length) {
    root.injectionFacts = facts;
    markInjectionReach(root, facts.keys());
  }
  return sites.length !== 0;
}
