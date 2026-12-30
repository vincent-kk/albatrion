import type { Comparison } from '../createComparisonReader';

/** A condition by its name, with whether it has to hold or to fail. */
export type AskedCondition = readonly [name: string, holds: boolean];

/**
 * Name what a condition asks: the place that it compares with values, or itself where it says something else.
 * @param condition - The condition.
 * @param read - Reads what it compares.
 */
export const nameVariable = (
  [name]: AskedCondition,
  read: (name: string) => Comparison | undefined,
): string => read(name)?.place ?? name;
