import { markGatedSource, markSource } from '../../../../../propagation';
import type { Graph } from '../../../../../../structures/graph/types/graph';
import { bindEquations } from './bindEquations';
import { bindPlacements } from './bindPlacements';
import { bindStorage } from './bindStorage';
import { bindInputLayouts } from './bindInputLayouts';

/** Finish compiled coordinate dispatch after all declarations and routes are bound. */
export function bindCoordinates(root: Graph, templates: readonly Graph[], contractGates: boolean): void {
  root.markSource = root.hasStoredHostReaders || templates.some((graph) => graph.rawReaders?.size)
    ? markGatedSource : markSource;
  const hasCalculatedExtents = templates.some((graph) => graph.layoutFormulas?.size);
  for (const graph of templates) {
    bindEquations(graph, contractGates);
    bindPlacements(graph);
    bindStorage(graph, hasCalculatedExtents);
    bindInputLayouts(graph);
  }
}
