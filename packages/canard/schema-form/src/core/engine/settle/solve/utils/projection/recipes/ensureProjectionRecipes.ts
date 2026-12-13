import type { DerivedResult } from '../../../types/derivedResult';
import type { ProjectedField } from '../../../types/projectedField';
import type { ProjectionRecipe, ProjectionRecipes } from './projectionRecipe';
import { LayoutProjectionRecipes } from './LayoutProjectionRecipes';

/** Do not associate projection facts with a source store that can outlive this layout. */
const layouts = new WeakMap<
  ReadonlyMap<string, DerivedResult>,
  ProjectionRecipes
>();

/**
 * Create or obtain the replay evidence for one calculation-local register table.
 * @param registers - Fixed-layout register table with a unique invocation identity
 * @param candidate - Evidence from the current checkpoint candidate, when starting a layout
 * @returns Evidence for readings of this layout only
 */
export function ensureProjectionRecipes(
  registers: ReadonlyMap<string, DerivedResult>,
  candidate?: (field: ProjectedField) => ProjectionRecipe | undefined,
): ProjectionRecipes {
  if (candidate) {
    const recipes = new LayoutProjectionRecipes(candidate);
    layouts.set(registers, recipes);
    return recipes;
  }
  let recipes = layouts.get(registers);
  if (!recipes) layouts.set(registers, (recipes = new WeakMap()));
  return recipes;
}
