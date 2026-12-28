import type { FormerOutput } from '../../../../structures/state/types/formerOutput';
import type { State } from '../../../../structures/state/types/state';
import { readEnd } from './readEnd';
import { readFormerEnd } from './readFormerEnd';

/**
 * Read how many rows a list showed before the open input.
 * @param state - The state, before the input publishes.
 * @param id - A list that leaves its empty end out.
 * @param former - What its twin held before the input. The published list tells instead where there was none.
 * @returns The number of rows.
 */
export function readEndBefore(
  state: State,
  id: number,
  former: FormerOutput,
): number {
  return former.twin === null
    ? readEnd(state, id, state.published[id])
    : readFormerEnd(former);
}
