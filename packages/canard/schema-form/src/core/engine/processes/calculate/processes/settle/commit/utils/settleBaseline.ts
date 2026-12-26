import type { State } from '../../../../structures/state/types/state';

/**
 * Close the liveness changes of an operation: hand them to the lifetimes of a conditional form, an outer field first,
 * and let the next operation compare with the form as it is now.
 * @param state - The mounted state at commit; advances `baselineOp` and empties `flipped`.
 */
export function settleBaseline(state: State): void {
  const { flipped, depth } = state;
  if (state.graph.contractGates || state.graph.hasSourceDependentLayout)
    state.committedFlips = flipped
      .slice()
      .sort((left, right) => depth[left] - depth[right] || left - right);
  state.baselineOp = state.operation + 1;
  flipped.length = 0;
}
