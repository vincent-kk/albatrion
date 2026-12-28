import { isArray } from '@winglet/common-utils/filter';

import { omitTrailingEmptyArray } from '../../../../../../foundations/utils/projection/omitTrailingEmptyArray';
import type { FormerOutput } from '../../../../structures/state/types/formerOutput';
import type { State } from '../../../../structures/state/types/state';
import { readFormerEnd } from './readFormerEnd';

/**
 * Read how many rows a list showed before the open input.
 * @param state - The state, before the input publishes.
 * @param id - A list that left its empty end out then, whether it still does or not.
 * @param former - What its twin held before the input. The published list tells instead where there was none.
 * @returns The number of rows.
 */
export function readEndBefore(
  state: State,
  id: number,
  former: FormerOutput,
): number {
  if (former.twin !== null) return readFormerEnd(former);
  const published = state.published[id];
  return isArray(published) ? omitTrailingEmptyArray(published).length : 0;
}
