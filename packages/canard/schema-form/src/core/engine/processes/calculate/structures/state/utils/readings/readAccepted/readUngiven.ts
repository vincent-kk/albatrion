import { EMPTY_ARRAY, EMPTY_OBJECT } from '@winglet/common-utils/constant';

import {
  K_ARRAY,
  K_NULL,
  K_OBJECT,
} from '../../../../contract/utils/kinds/kindBits';
import type { FormReading } from '../../../types/formReading';

/**
 * Read a value field without a source. Only the form itself can have a value then: one that was never given data and takes one kind of
 * container starts as an empty one, as a form that divides its value does (`hasOwnReading`).
 * @param state - The form; reads whether it was given data.
 * @param id - A leaf occurrence.
 * @param mask - The kinds it accepts.
 * @returns The empty container, or undefined.
 */
export function readUngiven(
  state: Pick<FormReading, 'parent' | 'hasReceivedData'>,
  id: number,
  mask: number,
): unknown {
  if (state.parent[id] >= 0 || state.hasReceivedData) return undefined;
  const kinds = mask & ~K_NULL;
  return kinds === K_OBJECT
    ? EMPTY_OBJECT
    : kinds === K_ARRAY
      ? EMPTY_ARRAY
      : undefined;
}
