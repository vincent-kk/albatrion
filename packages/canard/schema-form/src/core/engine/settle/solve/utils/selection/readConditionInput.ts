import type { ModelValue } from '../../../types/modelData';
import { readOutput } from '../../../utils/readings/readOutput';
import type { BoundGate } from '../../types/boundGate';
import type { ProjectedField } from '../../types/projectedField';
import { findProjectedField } from '../projection/findProjectedField';

/**
 * Read a condition dependency with the exact type-target exception.
 * @param root - Current complete provisional projection
 * @param occurrence - Condition whose raw target is local to this binding
 * @param pointer - One bound read of the condition
 * @returns Published output, or the exact type target's own source while it is live
 */
export const readConditionInput = (
  root: ProjectedField,
  occurrence: BoundGate,
  pointer: string,
): ModelValue => {
  if (occurrence.rawTarget !== pointer) return readOutput(root.output, pointer);
  const field = findProjectedField(root, pointer);
  if (!field?.isLive) return undefined;
  if (field.isSuppliedByFormula) return field.raw;
  const { source } = field;
  if (source.rawContainer === 'object') return source.object;
  if (source.rawContainer !== 'array' || !source.array) return source.value;
  // Templated items have their own source slots; the array owns only its raw extras.
  const extras: ModelValue[] = [];
  for (const { index, value } of source.array.rawExtras) extras[index] = value;
  return extras;
};
