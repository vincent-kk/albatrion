import type { ModelValue } from '../../../types/modelData';
import { readOutput } from '../../../utils/operation/readOutput';
import type { BoundGate } from '../../types/boundGate';
import type { ProjectedField } from '../../types/projectedField';
import { findProjectedField } from '../projection/findProjectedField';

/**
 * Read a condition dependency with the exact type-target exception.
 * @param root - Current complete provisional projection
 * @param occurrence - Condition whose raw target is local to this binding
 * @param pointer - One bound read of the condition
 * @returns The published value, or the admitted raw value at its exact type target
 */
export const readConditionInput = (
  root: ProjectedField,
  occurrence: BoundGate,
  pointer: string,
): ModelValue => {
  const published = readOutput(root.output, pointer);
  return occurrence.rawTarget !== pointer || published === undefined
    ? published
    : findProjectedField(root, pointer)?.readRaw();
};
