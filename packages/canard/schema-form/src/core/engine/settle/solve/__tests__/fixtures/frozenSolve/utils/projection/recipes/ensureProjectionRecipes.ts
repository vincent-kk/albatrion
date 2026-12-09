// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { DerivedResult } from '../../../../../../types/derivedResult';
import type { ProjectionRecipes } from './projectionRecipe';

/** Do not associate projection facts with a source store that can outlive this layout. */
const layouts = new WeakMap<
  ReadonlyMap<string, DerivedResult>,
  ProjectionRecipes
>();

/**
 * Create or obtain the replay evidence for one calculation-local register table.
 * @param registers - Fixed-layout register table with a unique invocation identity
 * @returns Evidence for readings of this layout only
 */
export function ensureProjectionRecipes(
  registers: ReadonlyMap<string, DerivedResult>,
): ProjectionRecipes {
  let recipes = layouts.get(registers);
  if (!recipes) layouts.set(registers, (recipes = new WeakMap()));
  return recipes;
}
