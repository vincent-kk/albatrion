import type { State } from '../../../../../structures/state/types/state';
import { copyLoadData } from '../../../../../structures/state/utils/values/copyLoadData';
import { resetSubtree } from './resetSubtree';

/**
 * Load new data into the whole form: the supplied data becomes the load data, a copy of which every later reset reads,
 * and the root scope loads it in one operation, as `resetSubtree` does. A discarded load gives the previous load data
 * back (`discardInput`).
 * @param state - The mounted state; replaces `state.loadData`.
 * @param value - The load data as the caller supplied it, copied on entry here.
 * @param context - Context supplied by this load, if any.
 */
export function load(
  state: State,
  value: unknown,
  context?: Readonly<Record<string, unknown>>,
) {
  state.loadData = copyLoadData(value);
  resetSubtree(state, 0, context);
}
