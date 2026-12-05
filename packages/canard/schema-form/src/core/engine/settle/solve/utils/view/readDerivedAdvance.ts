import type { InstanceId } from '../../../types/address';
import type { DerivedAdvance } from '../../../types/solve';
import { sameModelValue } from '../../../utils/readings/sameModelValue';
import { sameDerivedReadKey } from '../derived/sameDerivedReadKey';
import type { DerivedResult } from '../../types/derivedResult';
import type { ProjectedField } from '../../types/projectedField';

/**
 * Decide the source and key changes of one live occurrence in the complete layout.
 * @param field - Live selected field and its unmodified held source
 * @param instance - Canonical allocated lifetime
 * @param previous - Comparison key held before the completed layout
 * @param result - The selected formula's current register, if present
 * @param isOverwritten - A source install at an ancestor will replace the held value
 * @returns The required key update and any source that must be installed with it
 */
export function readDerivedAdvance(
  field: ProjectedField,
  instance: InstanceId,
  previous: DerivedResult['key'] | undefined,
  result: DerivedResult | undefined,
  isOverwritten: boolean,
): DerivedAdvance | undefined {
  if (result === undefined || result.key.declaration !== field.derivedChoice?.schemaPath)
    return previous === undefined ? undefined : { instance, key: undefined };
  if (result.evaluation?.error !== undefined) return undefined;
  const writesSource =
    (result.value !== undefined && isOverwritten) ||
    ((result.isFormula || result.isInitialHold) &&
      !sameModelValue(field.held, result.value));
  if (!sameDerivedReadKey(previous, result.key) || writesSource)
    return {
      instance,
      key: result.key,
      ...(writesSource && { value: result.value }),
    };
  return undefined;
}
