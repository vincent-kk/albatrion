import { LEAF } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { readPayload } from '../../../../structures/state/utils/readings/readPayload';
import { journalCall } from '../journal/journalCall';

/**
 * Keep a slot's stored source as it was at the operation's first touch, before it is overwritten. The journal entry
 * puts back the stamp, both lists and the undeclared keys listed from that source, which the next write compares with.
 * @param state - The state; appends to `sourceTouched` and `sourceBefore` and stamps `sourceAt`.
 * @param at - An address slot about to receive a new stored source. A repeat touch in the same operation only lets the
 *   objects around fields be checked again (`containerRevision`).
 */
export function markSource(state: State, at: number) {
  // Only the address of a value alone holds nothing for the fields below it.
  if (state.kind[at] !== LEAF || state.selectionAt[at])
    state.containerRevision++;
  if (state.sourceAt[at] === state.operation) return;
  const previous = state.sourceAt[at];
  const listedSource = state.extrasSrc[at];
  const listedExtras = state.extrasList[at];
  journalCall(state, () => {
    state.sourceAt[at] = previous;
    state.sourceTouched.pop();
    state.sourceBefore.pop();
    state.extrasSrc[at] = listedSource;
    state.extrasList[at] = listedExtras;
  });
  state.sourceAt[at] = state.operation;
  state.sourceTouched.push(at);
  state.sourceBefore.push(readPayload(state, at));
}
