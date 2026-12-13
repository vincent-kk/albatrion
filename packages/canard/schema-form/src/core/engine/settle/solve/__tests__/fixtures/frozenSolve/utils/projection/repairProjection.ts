// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { ProjectedField } from '../../../../../types/projectedField';
import type { ProjectionState } from '../../../../../types/projectionState';
import { projectField } from './projectField';
import { ensureProjectionRecipes } from './recipes/ensureProjectionRecipes';
import type { ProjectionChange } from './recipes/projectionRecipe';
import { replayBranchProjection } from './recipes/replayBranchProjection';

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
  return (
    (recipe?.branch &&
    !change.targets.has(previous.pointer) &&
    !(change.decision !== undefined && recipe.gateKeys?.has(change.decision))
      ? replayBranchProjection(state, recipe, change, recipes, projectField)
      : undefined) ?? projectField(state, state.input.blueprint.root, [])
  );
}
