import { isArray } from '@winglet/common-utils/filter';

import { appendSegment, readParentPointerEnd } from '@/schema-form/helpers/jsonPointer';

import type { ModelValue } from '../../../../../types/modelData';
import { readTrimmingRange } from '../readTrimmingRange';
import { readOutput } from '../../../../../utils/readings/readOutput';

/**
 * Mark the edited address and the suffix between old and new trimming ends.
 * @param before - Previous public root
 * @param after - Current public root
 * @param changes - Prefix influence by address, with true marking a whole subtree
 * @param scanned - Ancestors whose trimming ends have already been compared
 * @param pointer - Canonical edited or decision-target address
 * @param coversChildren - Whether every subordinate binding must be considered
 * @returns Nothing. The accumulator owns each changed address once.
 */
export function markFlagInputChanges(
  before: ModelValue, after: ModelValue, changes: Map<string, boolean>, scanned: Set<string>,
  pointer: string, coversChildren: boolean,
): void {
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
      const range = readTrimmingRange(
        isArray(oldArray) ? oldArray.length : undefined,
        isArray(newArray) ? newArray.length : undefined,
      );
      if (range)
        for (let position = range.first; position < range.until; position++)
          changes.set(appendSegment(parent, position), true);
    }
    if (!end) break;
  }
}
