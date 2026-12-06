import type { ProjectedField } from '../../../../types/projectedField';
import { sameFormulaOrigin } from '../../candidate/rows/utils/sameFormulaOrigin';
import { sameCandidateDeclaration } from '../../candidate/rows/sameCandidateDeclaration';
import { readDeclarationBinding } from '../../../selection/declarationBinding';
import type { ProjectionRecipes } from '../projectionRecipe';
import { RepairedPublication } from './RepairedPublication';
import { sameRepairedArray } from './sameRepairedArray';

/**
 * Check ordered selection and source inputs available in the existing repair.
 * @param before - Occurrence consumed before replacing this contribution
 * @param after - Repaired occurrence supplying the same positional reader
 * @param recipes - Native repair evidence for the current projection
 * @returns Whether publication can forward this coordinate using its current version's references.
 */
export function sharesRepairedPublication(before: ProjectedField, after: ProjectedField, recipes: ProjectionRecipes): boolean {
  if (before === after) return true;
  if (before.source !== after.source || before.template !== after.template ||
    before.entry !== after.entry || before.isLive !== after.isLive ||
    before.strategy !== after.strategy || before.schemaPath !== after.schemaPath ||
    before.effective !== after.effective || before.rank !== after.rank ||
    before.hasChildLayout !== after.hasChildLayout || before.hasSplitLayout !== after.hasSplitLayout ||
    before.isRequired !== after.isRequired || before.isMisfit !== after.isMisfit ||
    before.hasTypeConflict !== after.hasTypeConflict ||
    !sameFormulaOrigin(before.origin, after.origin) || before.recursion !== after.recursion ||
    before.transition !== after.transition || before.opening !== after.opening ||
    before.openingLoad !== after.openingLoad || before.terminalSource !== after.terminalSource ||
    !sameRepairedArray(before.array, after.array) ||
    !Object.is(before.raw, after.raw) || !Object.is(before.held, after.held) ||
    (before.types !== after.types && (before.types.length !== after.types.length ||
      before.types.some((type, index) => type !== after.types[index]))) ||
    (before.selected !== after.selected && (before.selected.length !== after.selected.length ||
      before.selected.some((declaration, index) =>
        !sameCandidateDeclaration(readDeclarationBinding(declaration), after.selected[index]))))) return false;
  // Descents rebuilt by the projector contribute their own reached row coordinates.
  const prior = recipes.get(before)?.branch?.contributions;
  const next = recipes.get(after)?.branch?.contributions;
  return !prior || !next || RepairedPublication.shares(prior, next);
}
