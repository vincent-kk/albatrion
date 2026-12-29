import type { Graph } from '../../../../../../structures/graph/types/graph';
import { collectTemplates } from '../../../collectTemplates';
import { bindEquations } from './bindEquations';
import { bindInputLayouts } from './bindInputLayouts';
import { bindPlacements } from './bindPlacements';
import { bindStorage } from './bindStorage';

/** Finish compiled coordinate dispatch after all declarations and routes are bound. */
export function bindCoordinates(templates: readonly Graph[]): void {
  for (const graph of collectTemplates(templates.filter(hasContainerDefault)))
    graph.hasDefaultAround = true;
  for (const graph of templates) {
    bindEquations(graph);
    bindPlacements(graph);
    bindStorage(graph);
    bindInputLayouts(graph);
  }
}
/** Tell whether an object or a list of a template states a default, which the fields below it inherit. */
function hasContainerDefault({ defaults, selections }: Graph): boolean {
  const selected = [...(selections?.values() ?? [])].flatMap(
    ({ contributions }) =>
      contributions.map(({ input }) => input.default?.value),
  );
  return [...defaults, ...selected].some(
    (value) => typeof value === 'object' && value !== null,
  );
}
