// Frozen for judge W from src/core/engine/settle/solve/utils/projection/findProjectedField.ts at 544b08ba1.
import { isDescendantPath } from '../../../../../../helpers/jsonPointer/utils/isDescendantPath';

import type { ProjectedField } from '@/schema-form/core/engine/settle/solve/types/projectedField';
import { selectProjectedChildren } from './utils/selectProjectedChildren';

/**
 * Locate the admitted occurrence at a data pointer.
 * @param root - Working tree including latent candidates
 * @param pointer - Address of the admitted occurrence
 * @returns Live field at the address, if any
 */
export const findProjectedField = (
  root: ProjectedField,
  pointer: string,
): Extract<ProjectedField, { isLive: true }> | undefined => {
  const pending = [root];
  while (pending.length > 0) {
    const field = pending.pop();
    if (!field?.isLive) continue;
    if (field.pointer === pointer) return field;
    if (isDescendantPath(pointer, field.pointer))
      pending.push(...selectProjectedChildren(field, pointer));
  }
  return undefined;
};
