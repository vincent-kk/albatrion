import { isArray } from '@winglet/common-utils/filter';

import { appendSegment, joinPointer, readParentPointerEnd } from '@/schema-form/helpers/jsonPointer';

import type { FieldPath } from '../../../../../types/address';
import type { ModelValue } from '../../../../../types/modelData';
import { readOutput } from '../../../../../utils/readings/readOutput';

/**
 * Mark the edited address and the suffix between old and new trimming ends.
 * @param before - Previous public root
 * @param after - Current public root
 * @param changes - Prefix influence by address, with true marking a whole subtree
 * @param scanned - Ancestors whose trimming ends have already been compared
 * @param path - Typed edited address if it was installed in either version
 * @param coversChildren - Whether every subordinate binding must be considered
 * @returns Nothing. The accumulator owns each changed address once.
 */
export function markFlagInputChanges(
  before: ModelValue, after: ModelValue, changes: Map<string, boolean>, scanned: Set<string>,
  path: FieldPath | undefined, coversChildren: boolean,
): void {
  if (!path) return;
  const pointer = joinPointer(path.map(String));
  const oldValue = readOutput(before, pointer);
  const currentValue = readOutput(after, pointer);
  if (coversChildren || !Object.is(oldValue, currentValue)) {
    const isContainer = (value: ModelValue) => value !== null && typeof value === 'object';
    changes.set(pointer, coversChildren || changes.get(pointer) === true ||
      isContainer(oldValue) !== isContainer(currentValue));
  }
  for (let end = pointer.length;; end = readParentPointerEnd(pointer, end)) {
    const parent = pointer.slice(0, end);
    if (!scanned.has(parent)) {
      scanned.add(parent);
      const oldArray = readOutput(before, parent);
      const newArray = readOutput(after, parent);
      if (isArray(oldArray) && isArray(newArray))
        for (let position = Math.min(oldArray.length, newArray.length);
          position < Math.max(oldArray.length, newArray.length); position++)
          changes.set(appendSegment(parent, position), true);
    }
    if (!end) break;
  }
}
