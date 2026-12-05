// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { ModelValue } from '../../../../../../../types/modelData';
import type { LoadProtection } from '../../../../../../../types/sourceState';
import type { ProjectionState } from '../../../../../../types/projectionState';
import type { projectField } from '../projectField';
import { prepareFieldProjection } from '../prepareFieldProjection';
import type { ChildRoute } from '../recipes/projectionRecipe';
import { solveFieldProjection } from '../solveFieldProjection';

/**
 * Project one child using every selected-parent route supplying that position.
 * @param state - Layout containing the current register decisions
 * @param route - Typed child address and its authored routes
 * @param supplied - Portion of the parent's accepted source
 * @param load - Child load associated with the enclosing branch opening
 * @param project - Full field projector used whenever selection or binding must rerun
 * @returns New child reading before parent virtual tuples and output assembly
 */
export function projectChild(
  state: ProjectionState,
  route: ChildRoute,
  supplied: ModelValue,
  load: LoadProtection | undefined,
  project: typeof projectField,
) {
  const { path, rank, bindings } = route;
  const solved = solveFieldProjection(
    state,
    bindings.map(({ entry, parent }) =>
      prepareFieldProjection(state, entry.node, path, parent, supplied, entry),
    ),
  );
  const { parent } = bindings[0];
  return project(
    state,
    solved.template,
    path,
    { ...parent, openingLoad: load ?? parent.openingLoad, rank },
    supplied,
    solved.entry,
    solved,
  );
}
