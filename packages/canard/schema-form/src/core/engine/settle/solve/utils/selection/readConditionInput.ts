import type { ModelValue } from '../../../types/modelData';
import type { SolveInput } from '../../../types/solve';
import { readOutput } from '../../../utils/readings/readOutput';
import type { BoundGate } from '../../types/boundGate';
import type { ProjectedField } from '../../types/projectedField';
import { findProjectedField } from '../projection/findProjectedField';
import { readSelectedSourceValue } from '../source/readSelectedSourceValue';

/**
 * Read a condition dependency with the exact type-target exception.
 * @param root - Current complete provisional projection
 * @param occurrence - Condition whose raw target is local to this binding
 * @param pointer - One bound read of the condition
 * @param input - Current installed sources for an exact raw object read
 * @returns The published value, or the admitted raw value at its exact type target
 */
export const readConditionInput = (
  root: ProjectedField,
  occurrence: BoundGate,
  pointer: string,
  input: SolveInput,
): ModelValue => {
  const published = readOutput(root.output, pointer);
  if (occurrence.rawTarget !== pointer || published === undefined)
    return published;
  const field = findProjectedField(root, pointer);
  return field?.readsInstalledObject
    ? readSelectedSourceValue(
        field.sourceStore ? { ...input, sources: field.sourceStore } : input,
        field.source,
        field.template,
        field.types,
        true,
      )
    : field?.raw;
};
