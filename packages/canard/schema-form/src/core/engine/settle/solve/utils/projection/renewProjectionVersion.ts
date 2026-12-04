import type { ProjectedField } from '../../types/projectedField';
import type { ProjectionState } from '../../types/projectionState';
import { projectField } from './projectField';
import { ensureProjectionRecipes } from './recipes/ensureProjectionRecipes';
import { refreshBranchProjection } from './recipes/refreshBranchProjection';

/** Stable field facts require no new contribution routes. */
const unchanged = { targets: new Set<string>() };

/**
 * Open the next observation version when the register preserves every projected fact.
 * @param state - Current version of the calculation-local registers
 * @param root - Last observed or unobserved root version
 * @returns A fresh supported branch reading, or absence when its routes need reprojection
 */
export function renewProjectionVersion(
  state: ProjectionState,
  root: ProjectedField,
): ProjectedField | undefined {
  const recipes = ensureProjectionRecipes(state.computed);
  const recipe = recipes.get(root);
  const projected = (
    recipe?.branch &&
    refreshBranchProjection(
      state,
      recipe.branch,
      recipe.gateKeys,
      unchanged,
      recipes,
      projectField,
    )
  );
  if (projected) state.computed.pinSupply?.(projected);
  return projected;
}
