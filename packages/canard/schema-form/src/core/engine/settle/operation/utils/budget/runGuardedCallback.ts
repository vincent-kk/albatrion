import type { SettlementState } from '../../../types/settlementState';

/**
 * Run one declaration while retaining every attempted reentrant write.
 * @typeParam Result - Callback's returned value, including its failure record
 * @param state - Form whose own public writes the callback may not perform
 * @param invoke - Operation-owned invocation for this callback
 * @returns Callback result, the first refused address and every refused address in attempt order
 */
export function runGuardedCallback<Result>(
  state: SettlementState,
  invoke: () => Result,
) {
  const previous = state.refuseCallbackWrite;
  const refusedPaths: string[] = [];
  state.refuseCallbackWrite = (path) => {
    refusedPaths.push(path);
  };
  try {
    const result = invoke();
    return { result, refusedPath: refusedPaths[0], refusedPaths };
  } finally {
    state.refuseCallbackWrite = previous;
  }
}
