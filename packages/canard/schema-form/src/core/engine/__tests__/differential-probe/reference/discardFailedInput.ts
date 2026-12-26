import type { Result, State } from '../../step-reference/types';

/**
 * Restate a result whose input spent a budget by the decided rule: the whole input is discarded, so the form reads as
 * the previous commit does and nothing is delivered but the failure. The interpreter keeps a checkpoint instead.
 * @param previous - The commit before the input, absent for the initial load, which has nothing to return to.
 * @param result - The interpreter's result; its budget error and handler calls are kept.
 * @returns The result to compare with the engine.
 */
export const discardFailedInput = (
  previous: State | undefined,
  result: Result,
): Result =>
  result.error && previous
    ? { ...result, readings: previous.committed, state: previous }
    : result;
