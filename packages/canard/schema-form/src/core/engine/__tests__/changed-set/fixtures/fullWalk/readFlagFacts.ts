import type { PropertyDeclaration } from '../../../../blueprint';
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
  /** The declaration that reports the failure, present with `error`. */
  readonly reportingDeclaration?: Pick<PropertyDeclaration, 'id' | 'order'>;
}

/** A walk's flag evaluations as judge W compares them. */
export interface FlagFacts {
  /** Whether the Solve completed: no exhausted loop, refused recursive demand or array failure. */
  readonly isComplete: boolean;
  /**
   * Each evaluation as `[declaration, instance]` JSON, its error as plain data and the reporting
   * declaration's id and order, in walk order.
   */
  readonly entries: {
    readonly occurrence: string;
    readonly error?: unknown;
    readonly reportingDeclaration?: Pick<PropertyDeclaration, 'id' | 'order'>;
  }[];
  /** Occurrences the same walk reported failed in the preceding Solve of its scene. */
  readonly retried: readonly string[];
}

/**
 * Read a walk's flag evaluations as comparable facts.
 * @param evaluations - Flag evaluations of one Solve, in the walk's order
 * @param isComplete - Whether the Solve completed
 * @param retried - Occurrences the walk reported failed in the preceding Solve, empty for none
 * @returns The facts; an evaluation's error is read as plain data and its reporting declaration
 * as id and order
 */
export function readFlagFacts(
  evaluations: readonly FlagEvaluation[],
  isComplete: boolean,
  retried: readonly string[] = [],
): FlagFacts {
  return {
    isComplete,
    retried,
    entries: evaluations.map(({ declaration, instance, error, reportingDeclaration }) => ({
      occurrence: JSON.stringify([declaration, instance]),
      ...(error !== undefined && { error: readErrorContent(error) }),
      ...(reportingDeclaration !== undefined && {
        reportingDeclaration: { id: reportingDeclaration.id, order: reportingDeclaration.order },
      }),
    })),
  };
}
