import type { State } from '../../../../../structures/state/types/state';
import { boundRecursiveInput } from '../../../utils/install/boundRecursiveInput';
import { formatPath } from '../../../../../structures/state/utils/address/formatPath';
import { copyLoadData } from '../../../../../structures/state/utils/values/copyLoadData';
import { resetSubtree } from './resetSubtree';

/**
 * Load new data into the whole form (MODEL 411 "A public form reset is a load of the data its caller supplies";
 * 407 "The original remains the supplied load data"; 411 a subtree reset at the root path loads the root slot's
 * original): the supplied data becomes the load data and the root scope loads it in one operation, as
 * `resetSubtree` does. A budget error selects its checkpoint (MODEL 345); the supplied data stays the load data
 * either way (MODEL 407).
 * @param state - The mounted state; replaces `state.loadData`.
 * @param value - The load data as the caller supplied it, copied on entry here.
 * @param context - Context supplied by this load, if any.
 */
export function load(state: State, value: unknown, context?: Readonly<Record<string, unknown>>) {
  const prefix = state.graph.hasRecursiveLayout ? boundRecursiveInput(state.graph, 0, 0, value) : { value };
  state.loadData = copyLoadData(prefix.value);
  resetSubtree(state, 0, context, prefix.refused && formatPath(prefix.refused));
}
