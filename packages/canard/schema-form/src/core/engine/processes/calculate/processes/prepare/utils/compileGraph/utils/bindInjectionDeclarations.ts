import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import { LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { BudgetDeclaration } from '../../../../../structures/state/types/budgetParticipant';
import type { FieldFacts } from '../../../../../structures/graph/types/compiledGraph';
import type { Graph } from '../../../../../structures/graph/types/graph';
import { collectTemplates } from '../../collectTemplates';
import type { GraphInput } from '../../../../../structures/contract/types/graphInput';
import type { SelectionContribution } from '../../../../../structures/graph/types/selection';
import type { CompileUnit } from '../../../types/compileUnit';
import { pickSuppliers } from '../../../../../structures/contract/utils/declarations/pickSuppliers';
import { markHidingLists } from './bindInjectionDeclarations/markHidingLists';
import { selectFacets } from './selectFacets';

/**
 * Index the handlers of a form by field. The rank that orders the handlers of different fields follows from
 * the ways that are open (`createRankReader`).
 * @param units - Every unit, with the root first; its graph owns the schema facts of a form with a handler.
 * @param facts - Field facts in each graph and item template.
 * @param input - Gives the order of the names of an object.
 */
export function bindInjectionDeclarations(
  units: readonly CompileUnit[],
  facts: ReadonlyMap<Graph, readonly FieldFacts[]>,
  input: Pick<GraphInput, 'orderHandlerNames'>,
): void {
  const root = units[0].graph;
  const declarations = new Map<string, BudgetDeclaration>();
  /** The graphs with a handler that observes a whole object or list. */
  const observing = new Set<Graph>();
  let hasRule = false;
  for (const [graph, fields] of facts)
    for (let local = 0; local < fields.length; local++) {
      // Only saves work: a field without a handler among its declarations has none to list.
      let isStated = false;
      const selected = graph.selections?.get(local)?.contributions;
      if (selected) for (const { input: stated } of selected) isStated ||= stated.inject !== undefined;
      else for (const { inject } of fields[local].selections) isStated ||= inject !== undefined;
      if (!isStated) continue;
      const handlers = listHandlers(graph, local, fields);
      if (!handlers.length) continue;
      if (graph.kind[local] !== LEAF) observing.add(graph);
      hasRule = true;
      const rules = handlers.map(({ edge, input: contribution }) => {
        const callback = contribution.inject!;
        const { schemaPath } = callback;
        const declaration = declarations.get(schemaPath) ?? { schemaPath, kind: CONTROL_KEY.inject };
        declarations.set(schemaPath, declaration);
        return { contribution, edge, callback, declaration };
      });
      (graph.injectionRules ??= new Map()).set(local, rules);
    }
  if (!hasRule) return;
  for (const graph of collectTemplates(observing)) graph.hasHandlerAround = true;
  root.injectionFacts = facts;
  for (const [graph, fields] of facts)
    for (let local = 0; local < fields.length; local++) {
      // Every place of a region brings declarations of its own, so the property that opens it holds the order.
      if (fields[local].regionEdges) continue;
      const names =
        graph.propertyRegions?.get(local)?.children[0] ?? graph.children[local];
      const order =
        names.length > 1 && input.orderHandlerNames(fields[local].selections);
      if (order) (graph.handlerOrder ??= new Map()).set(local, order);
    }
  for (const graph of facts.keys()) markHidingLists(graph);
}

/**
 * The declaration that gives a field its handler, with the edge that brings it. Where a selection chooses the declarations,
 * every one with a handler, also those of another type or of a piece that does not apply; `readSelectedRules` picks one.
 */
function listHandlers(
  graph: Graph,
  local: number,
  fields: readonly FieldFacts[],
): readonly Pick<SelectionContribution, 'edge' | 'input'>[] {
  const { edge, regionEdges, selections } = fields[local];
  const handlers: Pick<SelectionContribution, 'edge' | 'input'>[] = [];
  // The property itself has its handlers in the graph that holds it.
  if (regionEdges) return handlers;
  const selected = graph.selections?.get(local)?.contributions;
  if (!selected) {
    const { inject } = pickSuppliers(selectFacets(selections));
    if (inject) handlers.push({ edge, input: inject });
    return handlers;
  }
  for (const contribution of selected) if (contribution.input.inject) handlers.push(contribution);
  return handlers;
}
