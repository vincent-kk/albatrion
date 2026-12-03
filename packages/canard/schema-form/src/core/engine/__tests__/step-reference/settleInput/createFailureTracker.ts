import { type BudgetPath, compareBudgetPaths } from '../compareBudgetPaths';
import type { DeclarationFailure, Result } from '../types';

/** Operation-local declaration diagnostics shared by Solve, reactions, and commit. */
export interface FailureTracker {
  /** Record the latest throw, scoped to its target when evaluated separately. */
  recordFailure(failure: DeclarationFailure, targetInstance?: number): void;
  /** Clear the failure for this declaration and evaluation target. */
  clearFailure(
    instance: number,
    schemaPath: string,
    targetInstance?: number,
  ): void;
  /** Read the latest remaining failure of each ordinary or target-scoped evaluation. */
  reports(): Pick<Result, 'failures'>;
}

/** Typed coordinates frozen at the evaluation that produced a failure. */
interface FailureLocation {
  /** Address of the occurrence of the authored declaration. */
  occurrence?: BudgetPath;
  /** Separately evaluated target, or the destination of a refused write. */
  target?: BudgetPath;
}

/**
 * Track reports by authored occurrence and, for a gate, its declaration target.
 * @param locate - Resolves typed data addresses in the evaluation's layout.
 * @returns An operation-local recorder, clearer and ordered report reader.
 */
export function createFailureTracker(
  locate: (failure: DeclarationFailure, target?: number) => FailureLocation,
): FailureTracker {
  const failures = new Map<
    string,
    { failure: DeclarationFailure; location: FailureLocation }
  >();
  return {
    recordFailure(failure: DeclarationFailure, targetInstance?: number): void {
      const key = JSON.stringify([
        failure.instance,
        failure.schemaPath,
        targetInstance,
      ]);
      failures.set(key, {
        failure:
          targetInstance === undefined
            ? failure
            : { ...failure, target: targetInstance },
        location: locate(failure, targetInstance),
      });
    },
    clearFailure(
      instance: number,
      schemaPath: string,
      targetInstance?: number,
    ): void {
      failures.delete(JSON.stringify([instance, schemaPath, targetInstance]));
    },
    reports(): Pick<Result, 'failures'> {
      const ordered = [...failures.values()]
        .sort(
          (a, b) =>
            a.failure.declaration - b.failure.declaration ||
            compareBudgetPaths(
              a.location.occurrence ?? [],
              b.location.occurrence ?? [],
            ) ||
            compareBudgetPaths(
              a.location.target ?? [],
              b.location.target ?? [],
            ) ||
            compareSchemaPaths(a.failure.schemaPath, b.failure.schemaPath),
        )
        .map(({ failure }) => failure);
      return ordered.length ? { failures: ordered } : {};
    },
  };
}

/**
 * Order authored schema pointers without depending on the host locale.
 * @param left - First schema pointer.
 * @param right - Second schema pointer.
 * @returns Zero for equal pointers and the sign of their code-unit order otherwise.
 */
function compareSchemaPaths(left: string, right: string): number {
  return left === right ? 0 : left < right ? -1 : 1;
}
