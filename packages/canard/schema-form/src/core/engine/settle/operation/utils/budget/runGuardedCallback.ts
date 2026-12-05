import type { SettlementState } from '../../../types/settlementState';

/**
 * Run one declaration while refusing every public write it attempts on its own form.
 * @typeParam Result - Callback's returned value, including its failure record
 * @param state - Form whose own public writes the callback may not perform
 * @param invoke - Operation-owned invocation for this callback
 * @param refuse - Receives each refused address at its attempt, in attempt order, also when the callback then throws
 * @returns The callback's result
 * @throws What the callback throws, after its refused addresses were received
 */
export function runGuardedCallback<Result>(
  state: SettlementState,
  invoke: () => Result,
  refuse: (path: string) => void,
): Result {
  const previous = state.refuseCallbackWrite;
  state.refuseCallbackWrite = refuse;
  try {
    return invoke();
  } finally {
    state.refuseCallbackWrite = previous;
  }
}
