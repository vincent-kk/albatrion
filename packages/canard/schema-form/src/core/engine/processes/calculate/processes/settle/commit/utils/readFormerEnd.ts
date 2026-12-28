import { isArray } from '@winglet/common-utils/filter';

import { isEmptyOutput } from '../../../../../../foundations/utils/projection/isEmptyOutput';
import type { FormerOutput } from '../../../../structures/state/types/formerOutput';

/**
 * Read how many rows the output of an array had before the input without the empty ones at its end, by the rule of
 * `omitTrailingEmptyArray`. The published array cannot tell: a consumer may have edited it.
 * @param former - What the twin of the array held before the input.
 * @returns The number of rows; 0 for a container that had no array.
 */
export function readFormerEnd({ twin, places }: FormerOutput): number {
  if (!isArray(twin)) return 0;
  let end = twin.length;
  while (end > 0) {
    const last = places?.has(end - 1) ? places.get(end - 1) : twin[end - 1];
    if (last != null && !isEmptyOutput(last)) break;
    end--;
  }
  return end;
}
