import {
  ARRAY,
  GATE,
  OBJECT,
  SELECTION,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../../structures/graph/types/graph';
import { markGatedSource, markSource } from '../../../../../settle';
import { bindEquations } from './bindEquations';
import { bindInputLayouts } from './bindInputLayouts';
import { bindPlacements } from './bindPlacements';
import { bindStorage } from './bindStorage';

/** Finish compiled coordinate dispatch after all declarations and routes are bound. */
export function bindCoordinates(
  root: Graph,
  templates: readonly Graph[],
  contractGates: boolean,
): void {
  root.markSource =
    root.hasStoredHostReaders ||
    templates.some((graph) => graph.rawReaders?.size)
      ? markGatedSource
      : markSource;
  root.hasContainerDefaults = templates.some(hasContainerDefault);
  root.hasConditions = templates.some(hasCondition);
  for (const graph of templates) {
    bindEquations(graph, contractGates);
    bindPlacements(graph);
    bindStorage(graph);
    bindInputLayouts(graph);
  }
}
/** Tell a template with a default its children inherit. */
function hasContainerDefault({ defaults, kind }: Graph): boolean {
  return defaults.some(
    (value, id) =>
      value !== undefined && (kind[id] === OBJECT || kind[id] === ARRAY),
  );
}
/** Tell a template in which something but the data decides which fields are live. */
function hasCondition({ kind, sourceRoutes }: Graph): boolean {
  return (
    !!sourceRoutes?.size ||
    kind.some((each) => each === GATE || each === SELECTION)
  );
}
