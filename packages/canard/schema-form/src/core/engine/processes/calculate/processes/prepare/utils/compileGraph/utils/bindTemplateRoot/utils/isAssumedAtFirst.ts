import type { SharedCondition } from '../../../../../types/templatePlace';
import { isDecidedByFields } from './isDecidedByFields';

/**
 * Tell whether a condition over others counts as passed while none is decided, though the `active`s of fields alone do not open
 * it: all conditions of one list count so.
 */
export const isAssumedAtFirst = (
  condition: Pick<SharedCondition, 'conditionLists'>,
): boolean =>
  !isDecidedByFields(condition) &&
  condition.conditionLists.some((list) =>
    list.every(({ isOfField, isAssumed }) => isOfField || isAssumed),
  );
