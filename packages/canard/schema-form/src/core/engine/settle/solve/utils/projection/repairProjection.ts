import type { ProjectedField } from '../../types/projectedField';
import type { ProjectionState } from '../../types/projectionState';
import { projectField } from './projectField';
import type { ProjectionChange } from './recipes/projectionRecipe';
import { ensureProjectionRecipes } from './recipes/ensureProjectionRecipes';
import { refreshBranchProjection } from './recipes/refreshBranchProjection';

/**
 * Reproject the addressed registers through the current layout.
 * @param state - Fixed layout and registers after the equation's write
 * @param previous - Projection seen by the equation before its write
 * @param change - Changed register and occurrences carrying its direct effects
 * @returns Complete projection for the next consumer
 */
export function repairProjection(
  state: ProjectionState,
  previous: ProjectedField,
  change: ProjectionChange,
): ProjectedField {
  const recipes = ensureProjectionRecipes(state.computed);
  const recipe = recipes.get(previous);
  const projected = (
    (recipe?.branch &&
    !change.targets.has(previous.pointer) &&
    !(change.decision !== undefined && recipe.gateKeys?.has(change.decision))
      ? refreshBranchProjection(state, recipe.branch, recipe.gateKeys, change, recipes, projectField)
      : undefined) ?? projectField(state, state.input.blueprint.root, [])
  );
  state.computed.pinSupply?.(projected);
  return projected;
}
