import type { State } from '../../../../structures/state/types/state';

/**
 * Close the liveness changes of an operation, so that the next one compares with the form as it is now.
 * @param state - The mounted state at commit; advances `baselineOp`.
 */
export function settleBaseline(state: State): void {
  state.baselineOp = state.operation + 1;
}
