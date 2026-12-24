import {
  GATE,
  SELECTION,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../../structures/graph/types/graph';
import {
  markGatedSource,
  markSource,
  markUndeclaredSource,
} from '../../../../../settle';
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
  const mark =
    root.hasStoredHostReaders ||
    templates.some((graph) => graph.rawReaders?.size)
      ? markGatedSource
      : markSource;
  root.markSource = templates.some((graph) => graph.isUndeclared)
    ? markUndeclaredSource.bind(undefined, mark)
    : mark;
  root.hasContainerDefaults = templates.some(hasContainerDefault);
  root.hasConditions = templates.some(hasCondition);
  root.readsUnowned =
    root.hasConditions || templates.some(({ keysBelow }) => keysBelow?.size);
  for (const graph of templates) {
    bindEquations(graph, contractGates);
    bindPlacements(graph);
    bindStorage(graph);
    bindInputLayouts(graph);
  }
}
/** Tell a template with a default its children inherit. */
function hasContainerDefault({ defaults, selections }: Graph): boolean {
  const selected = [...(selections?.values() ?? [])].flatMap(
    ({ contributions }) =>
      contributions.map(({ input }) => input.default?.value),
  );
  return [...defaults, ...selected].some(
    (value) => typeof value === 'object' && value !== null,
  );
}
/** Tell a template in which something but the data decides which fields are live. */
function hasCondition({ kind, sourceRoutes }: Graph): boolean {
  return (
    !!sourceRoutes?.size ||
    kind.some((each) => each === GATE || each === SELECTION)
  );
}
