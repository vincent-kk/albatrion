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
import { readStanding } from '../../../../../structures/contract/utils/declarations/readStanding';
import { climbStanding } from '../../../../../structures/graph/utils/ranks/climbStanding';
import { type CompiledRankScope, bindPlacedRanks } from './bindInjectionDeclarations/bindPlacedRanks';
import { findPlacedRoot } from './bindInjectionDeclarations/findPlacedRoot';
import { listTemplateUses } from './bindInjectionDeclarations/listTemplateUses';
import { markHidingLists } from './bindInjectionDeclarations/markHidingLists';
import { readUse } from './bindInjectionDeclarations/readUse';
import { findStanding } from './findStanding';
import { selectFacets } from './selectFacets';

/**
 * Index the handlers of a form by field. Each keeps the rank it has at its place, which orders the handlers of different
 * fields. A shared template carries the ranks of the place that built it, so they are followed outwards through every place
 * that binds one.
 * @param units - Every unit, with the root first; its graph owns the schema facts of a form with a handler.
 * @param facts - Field facts in each graph and item template.
 * @param input - Gives the ranks of the declarations and the order of the names of an object.
 */
export function bindInjectionDeclarations(
  units: readonly CompileUnit[],
  facts: ReadonlyMap<Graph, readonly FieldFacts[]>,
  input: Pick<GraphInput, 'placeStanding' | 'readRank' | 'orderHandlerNames'>,
): void {
  const root = units[0].graph;
  const unitsByGraph = new Map(units.map((unit) => [unit.graph, unit]));
  const declarations = new Map<string, BudgetDeclaration>();
  /** The graphs with a handler that observes a whole object or list. */
  const observing = new Set<Graph>();
  let scope: CompiledRankScope | undefined;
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
      scope ??= createScope(units, facts, input);
      const from = readUse(scope.uses, graph, local);
      const unit = unitsByGraph.get(graph)!;
      const parent = graph.parent[local];
      const rules = handlers.map(({ edge, input: contribution }) => {
        const callback = contribution.inject!;
        const { schemaPath } = callback;
        const declaration = declarations.get(schemaPath) ?? { schemaPath, kind: CONTROL_KEY.inject };
        declarations.set(schemaPath, declaration);
        const { rank } = climbStanding(scope!, from, edge, readStanding(input, contribution));
        const { root: extended } = findStanding(unit, { parent, edge }, contribution);
        const placedRoot = findPlacedRoot(scope!.uses, graph, extended);
        return { contribution, rank, placedRoot, callback, declaration };
      });
      (graph.injectionRules ??= new Map()).set(local, rules);
    }
  if (!scope) return;
  for (const graph of collectTemplates(observing)) graph.hasHandlerAround = true;
  bindPlacedRanks(scope);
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

/** Gather what the ranks of the form are followed with. */
function createScope(
  units: readonly CompileUnit[],
  facts: ReadonlyMap<Graph, readonly FieldFacts[]>,
  { placeStanding, readRank }: Pick<GraphInput, 'placeStanding' | 'readRank'>,
): CompiledRankScope {
  const uses = listTemplateUses(units);
  return {
    facts,
    uses,
    placeStanding,
    readRank,
    readUse: ({ graph, local }) => readUse(uses, graph, local),
  };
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
