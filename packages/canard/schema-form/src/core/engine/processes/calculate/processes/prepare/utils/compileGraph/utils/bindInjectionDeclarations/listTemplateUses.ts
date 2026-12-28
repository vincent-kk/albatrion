import type { Graph } from '../../../../../../structures/graph/types/graph';
import type { TemplateUse } from '../../../../../../structures/graph/types/templateUse';
import type { CompileUnit } from '../../../../types/compileUnit';
import type { TemplatePlace } from '../../../../types/templatePlace';

/** A use with what the compiled place knows about the template. */
export interface PlacedUse extends TemplateUse {
  readonly place: TemplatePlace;
}

/**
 * List the places of every template of a form, and mark the templates whose ranks depend on the place: what lies above one
 * with several places, or above a declaration that reaches its root in several ways, is known only when it is installed.
 * @param units - Every unit; the graphs of such templates are marked (`GraphAdmission.isRankedByPlace`).
 */
export function listTemplateUses(
  units: readonly CompileUnit[],
): ReadonlyMap<Graph, readonly PlacedUse[]> {
  const uses = new Map<Graph, PlacedUse[]>();
  for (const { graph, places = [] } of units)
    for (const place of places) {
      const { id, position, template, sites } = place;
      const use = { graph, local: id, position, place };
      const known = uses.get(template.graph);
      if (known) known.push(use);
      else uses.set(template.graph, [use]);
      if (known || sites.some(({ ways }) => ways.length > 1))
        template.graph.isRankedByPlace = true;
    }
  return uses;
}
