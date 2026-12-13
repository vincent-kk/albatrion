// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { ProjectedField } from '../../../../../types/projectedField';
import type { ProjectionState } from '../../../../../types/projectionState';
import { ensureProjectionRecipes } from './recipes/ensureProjectionRecipes';

/**
 * Drop replay evidence when an opaque ancestor suppresses a gate without reprojecting.
 * @param state - Layout retaining the previous projection until a full register change
 * @param projected - Reading that cannot represent the suppressed gate's latest decision
 */
export function discardProjectionRecipe(
  state: ProjectionState,
  projected: ProjectedField,
): void {
  ensureProjectionRecipes(state.computed).delete(projected);
}
