import type { State } from '../../../../../structures/state/types/state';
import { findRoot } from '../../../../../structures/state/utils/selections/findRoot';
import { alignLoadedOriginals } from '../../../utils/instances/alignLoadedOriginals';
import { publishSolved } from '../publishSolved';

/**
 * Close a form's first operation that installed something. Nothing is live before the first operation, so every
 * live field arrives, as at the mount; a first input that installed nothing leaves no trace and is not closed here
 * (see `runOperation`). Every item takes
 * the portion of the load data at its position as its original (`alignLoadedOriginals`), and the whole solved state is
 * published, since nothing was published before (`publishSolved`).
 * @param state - The state after its first input, `state.operation` above 0; its `loadData` is the configured snapshot
 *   or the data a first load supplied.
 */
export function settleFirst(state: State) {
  alignLoadedOriginals(state, findRoot(state));
  publishSolved(state);
}
