import { isDescendantPath } from '@/schema-form/helpers/jsonPointer';

import type { InstanceId } from '../../../../types/address';
import type { ProjectedField } from '../../../types/projectedField';
import { selectProjectedChildren } from '../../projection/utils/selectProjectedChildren';

/**
 * Visit only candidates addressed by a path lookup in the reached path directory.
 * @param root - Selected projection version supplying authored lookup routes
 * @param pointer - Exact requested data pointer
 * @returns Lifetimes of the live projected occurrences that can win this key.
 */
export function* readBorrowedPathOwners(
  root: ProjectedField,
  pointer: string,
): IterableIterator<InstanceId> {
  const pending = [root];
  while (pending.length > 0) {
    const field = pending.pop();
    if (!field?.isLive) continue;
    if (field.pointer === pointer && field.source.instance !== undefined)
      yield field.source.instance;
    if (field.pointer === pointer || isDescendantPath(pointer, field.pointer))
      pending.push(...selectProjectedChildren(field, pointer));
  }
}
