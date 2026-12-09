// Frozen from 5d8267fd8 for the independent Solve oracle.
import { isDescendantPath } from '@/schema-form/helpers/jsonPointer';

import type { ProjectedField } from '../../../../../types/projectedField';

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
      pending.push(
        ...(field.isClosing ? (field.equationChildren ?? []) : field.children),
      );
  }
  return undefined;
};
