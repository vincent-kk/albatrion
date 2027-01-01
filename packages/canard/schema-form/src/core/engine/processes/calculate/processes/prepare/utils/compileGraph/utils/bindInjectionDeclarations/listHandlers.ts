import type { FieldFacts } from '../../../../../../structures/graph/types/compiledGraph';
import type { Graph } from '../../../../../../structures/graph/types/graph';
import type { SelectionContribution } from '../../../../../../structures/graph/types/selection';
import { pickSuppliers } from '../../../../../../structures/contract/utils/declarations/pickSuppliers';
import { selectFacets } from '../selectFacets';

/**
 * The declaration that gives a field its handler, with the edge that brings it. Where a selection chooses the declarations,
 * every one with a handler, also those of another type or of a piece that does not apply; `readSelectedRules` picks one.
 */
export function listHandlers(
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
