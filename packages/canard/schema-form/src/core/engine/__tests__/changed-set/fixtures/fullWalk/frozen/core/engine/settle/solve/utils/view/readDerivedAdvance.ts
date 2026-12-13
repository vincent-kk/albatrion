// Frozen for judge W from src/core/engine/settle/solve/utils/view/readDerivedAdvance.ts at 544b08ba1.
import type { InstanceId } from '@/schema-form/core/engine/settle/types/address';
import type { DerivedAdvance } from '@/schema-form/core/engine/settle/types/solve';
import { sameModelValue } from '../../../utils/readings/sameModelValue';
import type { DerivedResult } from '@/schema-form/core/engine/settle/solve/types/derivedResult';
import type { ProjectedField } from '@/schema-form/core/engine/settle/solve/types/projectedField';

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
  if (!sameModelValue(previous, result.key) || writesSource)
    return {
      instance,
      key: result.key,
      ...(writesSource && { value: result.value }),
    };
  return undefined;
}
