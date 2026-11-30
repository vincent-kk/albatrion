import type { SettlementState } from '../../../types/settlementState';

/**
 * Run one declaration while retaining the first attempted reentrant write.
 * @typeParam Result - Callback's returned value, including its failure record
 * @param state - Form whose own public writes the callback may not perform
 * @param invoke - Operation-owned invocation for this callback
 * @returns Callback result and refused address when a public entry was attempted
 */
export function runGuardedCallback<Result>(
  state: SettlementState,
  invoke: () => Result,
) {
  const previous = state.refuseCallbackWrite;
  let refusedPath: string | undefined;
  state.refuseCallbackWrite = (path) => {
    refusedPath ??= path;
  };
  try {
    const result = invoke();
    return { result, refusedPath };
  } finally {
    state.refuseCallbackWrite = previous;
  }
}
