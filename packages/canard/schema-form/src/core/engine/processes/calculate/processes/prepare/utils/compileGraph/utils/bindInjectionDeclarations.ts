import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import { LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { BudgetDeclaration } from '../../../../../structures/state/types/budgetParticipant';
import type { FieldFacts } from '../../../../../structures/graph/types/compiledGraph';
import type { Graph } from '../../../../../structures/graph/types/graph';
import { orderReferenceSettings } from '../../../../../../../foundations/utils/selection/orderReferenceSettings';
import { collectTemplates } from '../../collectTemplates';
import type { GraphInput } from '../../../../../structures/contract/types/graphInput';
import type { SelectionContribution } from '../../../../../structures/graph/types/selection';
import type { CompileUnit } from '../../../types/compileUnit';
import { climbRank } from '../../../../../structures/graph/utils/ranks/climbRank';
import { type CompiledRankScope, bindPlacedRanks } from './bindInjectionDeclarations/bindPlacedRanks';
import { listTemplateUses } from './bindInjectionDeclarations/listTemplateUses';
import { markHidingLists } from './bindInjectionDeclarations/markHidingLists';
import { readUse } from './bindInjectionDeclarations/readUse';
import { selectFacets } from './selectFacets';

/**
 * Index the handlers of a form by field, in increasing precedence: a declaration beside a `$ref` wins over the one of
 * its target. Each keeps the rank it has at its place, which orders the handlers of different fields. A shared template
 * carries the ranks of the place that built it, so they are followed outwards through every place that binds one.
 * @param units - Every unit, with the root first; its graph owns the schema facts of a form with a handler.
 * @param facts - Field facts in each graph and item template.
 * @param input - Gives the ranks of the declarations and the order of the names of an object.
 */
export function bindInjectionDeclarations(
  units: readonly CompileUnit[],
  facts: ReadonlyMap<Graph, readonly FieldFacts[]>,
  input: Pick<GraphInput, 'placeRank' | 'readRank' | 'orderHandlerNames'>,
): void {
  const root = units[0].graph;
  const declarations = new Map<string, BudgetDeclaration>();
  /** The graphs with a handler that observes a whole object or list. */
  const observing = new Set<Graph>();
  let scope: CompiledRankScope | undefined;
  for (const [graph, fields] of facts)
    for (let local = 0; local < fields.length; local++) {
      const declared = listHandlers(graph, local, fields);
      if (!declared.length) continue;
      const handlers = orderReferenceSettings(declared, ({ input }) => input.referencePriority);
      if (graph.kind[local] !== LEAF) observing.add(graph);
      scope ??= createScope(units, facts, input);
      const from = readUse(scope.uses, graph, local);
      const rules = handlers.map(({ edge, input: contribution }) => {
        const callback = contribution.inject!;
        const { schemaPath } = callback;
        const declaration = declarations.get(schemaPath) ?? { schemaPath, kind: CONTROL_KEY.inject };
        declarations.set(schemaPath, declaration);
        const rank = climbRank(scope!, from, edge, input.readRank(contribution));
        return { contribution, rank, callback, declaration };
      });
      (graph.injectionRules ??= new Map()).set(local, rules);
    }
  if (!scope) return;
  for (const graph of collectTemplates(observing)) graph.hasHandlerAround = true;
  bindPlacedRanks(scope);
  root.injectionFacts = facts;
  for (const [graph, fields] of facts)
    for (let local = 0; local < fields.length; local++) {
      const order =
        graph.children[local].length > 1 &&
        input.orderHandlerNames(fields[local].selections);
      if (order) (graph.handlerOrder ??= new Map()).set(local, order);
    }
  for (const graph of facts.keys()) markHidingLists(graph);
}

/** Gather what the ranks of the form are followed with. */
function createScope(
  units: readonly CompileUnit[],
  facts: ReadonlyMap<Graph, readonly FieldFacts[]>,
  { placeRank, readRank }: Pick<GraphInput, 'placeRank' | 'readRank'>,
): CompiledRankScope {
  const uses = listTemplateUses(units);
  return {
    facts,
    uses,
    placeRank,
    readRank,
    readUse: ({ graph, local }) => readUse(uses, graph, local),
  };
}

/**
 * Every declaration that can give a field its handler, with the edge that brings it. Where conditions choose the declarations,
 * those of another type or of a piece that does not apply are among them, and `readSelectedRules` picks one.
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
    for (const input of selectFacets(selections)) if (input.inject) handlers.push({ edge, input });
    return handlers;
  }
  for (const contribution of selected) if (contribution.input.inject) handlers.push(contribution);
  return handlers;
}
