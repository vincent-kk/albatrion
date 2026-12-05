import type { DerivedResult } from '../../../../../types/derivedResult';

/**
 * Compare the formula facts observable when collecting a published reading.
 * @param before - Last register of the selected predecessor occurrence
 * @param after - Final register after this Solve's discovery and evaluation
 * @returns Whether the slot still supplies the same publication and key facts.
 */
export function samePublishedFormula(before: DerivedResult | undefined, after: DerivedResult | undefined): boolean {
  if (before === after) return true;
  return !!before && !!after && before.key.declaration === after.key.declaration &&
    before.strategy === after.strategy && Object.is(before.value, after.value) &&
    !after.isFormula && !after.isInitialHold &&
    before.evaluation?.error === after.evaluation?.error &&
    before.evaluation?.refusedValuePath === after.evaluation?.refusedValuePath &&
    before.key.inputs.length === after.key.inputs.length &&
    before.key.inputs.every((value, index) => Object.is(value, after.key.inputs[index]));
}
