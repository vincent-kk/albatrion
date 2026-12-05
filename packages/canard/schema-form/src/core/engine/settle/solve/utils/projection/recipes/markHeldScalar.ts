import type { ProjectedField } from '../../../types/projectedField';
import { CheckpointScalarProjection } from '../candidate/CheckpointScalarProjection';
import { borrowedCheckpointReadings } from '../candidate/readCheckpointScalar';
import { defaultCapturePaths } from '../discovery/defaultCapturePaths';
import type { ProjectionRecipes } from './projectionRecipe';

/**
 * Give a demanded scalar its supply marker without rebinding the other channels.
 * @param field - Existing projection with the same admitted raw and output values
 * @param recipes - Reading evidence used for later repairs of this prefix
 * @returns Scalar reading pinned to this supply status
 */
export function markHeldScalar(
  field: ProjectedField,
  recipes: ProjectionRecipes,
): ProjectedField {
  if (field.isSuppliedByFormula) return field;
  const projected = field instanceof CheckpointScalarProjection
    ? field.withFormulaSupply() : { ...field, isSuppliedByFormula: true };
  const reading = borrowedCheckpointReadings.get(field);
  if (reading) borrowedCheckpointReadings.set(projected, reading);
  const defaults = defaultCapturePaths.get(field);
  if (defaults) defaultCapturePaths.set(projected, defaults);
  const recipe = recipes.get(field);
  if (recipe) recipes.set(projected, recipe);
  return projected;
}
