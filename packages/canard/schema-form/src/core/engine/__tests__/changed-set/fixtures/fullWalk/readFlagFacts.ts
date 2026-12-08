import type { InstanceId } from '../../../../settle/types/address';
import { readErrorContent } from './readErrorContent';

/** One flag evaluation of a Solve: its declaration, the lifetime that hosts it and its failure. */
export interface FlagEvaluation {
  /** Authored schema path of the flag expression. */
  readonly declaration: string;
  /** Lifetime of the flag's host. */
  readonly instance: InstanceId;
  /** The error the evaluation reported, absent when it succeeded. */
  readonly error?: unknown;
}

/** A walk's flag evaluations as judge W compares them. */
export interface FlagFacts {
  /** Whether the Solve completed: no exhausted loop, refused recursive demand or array failure. */
  readonly isComplete: boolean;
  /** Each evaluation as `[declaration, instance]` JSON and its error as plain data, in walk order. */
  readonly entries: { readonly occurrence: string; readonly error?: unknown }[];
}

/**
 * Read a walk's flag evaluations as comparable facts.
 * @param evaluations - Flag evaluations of one Solve, in the walk's order
 * @param isComplete - Whether the Solve completed
 * @returns The facts; an evaluation's error is read as plain data
 */
export function readFlagFacts(
  evaluations: readonly FlagEvaluation[],
  isComplete: boolean,
): FlagFacts {
  return {
    isComplete,
    entries: evaluations.map(({ declaration, instance, error }) => ({
      occurrence: JSON.stringify([declaration, instance]),
      ...(error !== undefined && { error: readErrorContent(error) }),
    })),
  };
}
