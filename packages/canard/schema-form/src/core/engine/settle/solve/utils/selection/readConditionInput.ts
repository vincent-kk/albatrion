import type { SolveInput } from '../../../types/solve';
import type { ModelValue } from '../../../types/modelData';
import type { BoundGate } from '../../types/boundGate';
import type { ProjectedField } from '../../types/projectedField';
import { findProjectedField } from '../projection/findProjectedField';
import { readStoredHost } from '../source/readStoredHost';
import { readProjectionOutput } from '../projection/readProjectionOutput';

/**
 * Read a condition dependency with the exact type-target exception.
 * A split array supplies only indexed raw extras to a type condition. Its
 * held-source reading also reconstructs the templated items and installed extent.
 * @param input - Current source lookup and static address filter
 * @param root - Current complete provisional projection
 * @param occurrence - Condition whose raw target is local to this binding
 * @param pointer - One bound read of the condition
 * @returns Published output, or the exact live type target's raw input
 */
export const readConditionInput = (
  input: SolveInput,
  root: ProjectedField,
  occurrence: BoundGate,
  pointer: string,
): ModelValue => {
  if (occurrence.rawTarget !== pointer) return readProjectionOutput(root, pointer);
  const field = findProjectedField(root, pointer);
  if (!field?.isLive) return undefined;
  if (occurrence.readsStoredHost) return readStoredHost(input, field);
  if (field.isSuppliedByFormula) return field.raw;
  const { source } = field;
  if (source.rawContainer === 'object') return source.object;
  if (source.rawContainer !== 'array' || !source.array) return source.value;
  const extras: ModelValue[] = [];
  for (const { index, value } of source.array.rawExtras) extras[index] = value;
  return extras;
};
