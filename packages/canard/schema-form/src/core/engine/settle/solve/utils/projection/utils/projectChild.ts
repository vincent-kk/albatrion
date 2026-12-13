import type { ModelValue } from '../../../../types/modelData';
import type { LoadProtection } from '../../../../types/sourceState';
import type { ProjectionState } from '../../../types/projectionState';
import { prepareFieldProjection } from '../prepareFieldProjection';
import type { CandidateReach } from '../candidate/rows/CandidateProjection';
import type { projectField } from '../projectField';
import { solveFieldProjection } from '../solveFieldProjection';
import type { ChildRoute } from '../recipes/projectionRecipe';

/**
 * Project one child using every selected-parent route supplying that position.
 * @param state - Layout containing the current register decisions
 * @param route - Typed child address and its authored routes
 * @param supplied - Portion of the parent's accepted source
 * @param load - Child load associated with the enclosing branch opening
 * @param project - Full field projector used whenever selection or binding must rerun
 * @param reach - Typed invalidation frontier belonging only to the chosen child
 * @returns New child reading before parent virtual tuples and output assembly
 */
export function projectChild(
  state: ProjectionState,
  route: ChildRoute,
  supplied: ModelValue,
  load: LoadProtection | undefined,
  project: typeof projectField,
  reach?: CandidateReach,
) {
  const { path, rank } = route;
  const { selection: solved, parent } = selectChildBinding(state, route, supplied, load);
  return project(
    state,
    solved.template,
    path,
    parent,
    supplied,
    solved.entry,
    solved,
    state.checkpoint || state.projectionPages ? { ordinal: route.ordinal ?? rank.at(-1), reach } : undefined,
  );
}

/**
 * Bind an unchanged source and decision prefix only once within the layout.
 * @param state - Active layout and its current decisions
 * @param route - Typed ordered bindings supplied to the child
 * @param supplied - Current portion of the parent value
 * @param load - Opening protection inherited by this placement
 * @returns Bound parent and selection for the requested source and decision prefix
 */
function selectChildBinding(
  state: ProjectionState,
  route: ChildRoute,
  supplied: ModelValue,
  load: LoadProtection | undefined,
) {
  const { input, decisions, isCollectingEquations } = state;
  const { revision } = decisions;
  const before = route.bindingObservation;
  if (before && before.input === input && before.decisions === decisions &&
    before.revision === revision && before.load === load && Object.is(before.supplied, supplied) &&
    (before.collected === isCollectingEquations ||
      (before.collected && before.selection.layouts.every(({ isSourceReused, bound }) =>
        !isSourceReused || input.sources.get(bound.slot) === bound))))
    return before;

  const { path, bindings } = route;
  const selection = solveFieldProjection(
    state,
    bindings.map(({ entry, parent }) =>
      prepareFieldProjection(
        state, entry.node, path, parent, supplied, entry,
        route.usesInstalledSources ? input.sources : parent.sources,
      ),
    ),
  );
  const origin = bindings[0].parent;
  const parent = {
    ...origin,
    sources: route.usesInstalledSources ? input.sources : origin.sources,
    openingLoad: load ?? origin.openingLoad,
    rank: route.rank,
  };
  if (revision === undefined) return { parent, selection };
  return route.bindingObservation = {
    input, decisions, revision, supplied, selection, parent, load,
    collected: isCollectingEquations,
  };
}
