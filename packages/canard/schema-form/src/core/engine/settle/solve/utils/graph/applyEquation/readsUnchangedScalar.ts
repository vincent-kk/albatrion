import type { DerivedResult } from '../../../types/derivedResult';
import type { ProjectedField } from '../../../types/projectedField';
import { findProjectedField } from '../../projection/findProjectedField';

/**
 * Compare the effect of supplying a scalar with the current selected reading.
 * @param root - Projection before the prospective supply becomes eligible
 * @param pointer - Bound address of the winning declaration
 * @param result - Register to install in an initially empty slot
 * @returns Whether only supply eligibility changes
 */
export function readsUnchangedScalar(
  root: ProjectedField,
  pointer: string,
  result: DerivedResult,
): boolean {
  if (
    result.isFormula || result.isInitialHold ||
    (result.value !== null &&
      (typeof result.value === 'object' || typeof result.value === 'function'))
  ) return false;
  const field = findProjectedField(root, pointer);
  return field?.isLive === true && field.strategy === 'terminal' &&
    !field.isClosing && !field.transition && !field.openingLoad && !field.origin &&
    !field.hasSplitLayout && Object.is(field.raw, result.value);
}
