import { isArray } from '@winglet/common-utils/filter';

import { isEmptyOutput } from '../../../../../../foundations/utils/projection/isEmptyOutput';
import type { FormerOutput } from '../../../../structures/state/types/formerOutput';

/**
 * Read how many rows the output of an array had before the input without the empty ones at its end, by the rule of
 * `omitTrailingEmptyArray`. The published array cannot tell: a consumer may have edited it. The rows are counted for the
 * first one who asks.
 * @param former - What the twin of the array held before the input; keeps the number.
 * @returns The number of rows; 0 for a container that had no array.
 */
export function readFormerEnd(former: FormerOutput): number {
  return (former.end ??= countFormerRows(former));
}
/** Count from the end, past every row that was empty. */
function countFormerRows({ twin, places }: FormerOutput): number {
  if (!isArray(twin)) return 0;
  let end = twin.length;
  while (end > 0) {
    const last = places?.has(end - 1) ? places.get(end - 1) : twin[end - 1];
    if (last != null && !isEmptyOutput(last)) break;
    end--;
  }
  return end;
}
