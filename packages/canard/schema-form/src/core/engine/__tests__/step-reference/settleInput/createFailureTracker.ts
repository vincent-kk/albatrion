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
    { failure: DeclarationFailure; location: FailureLocation } | undefined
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
      const key = JSON.stringify([instance, schemaPath, targetInstance]);
      // Keep the insertion order if this occurrence throws again.
      if (failures.has(key)) failures.set(key, undefined);
    },
    reports(): Pick<Result, 'failures'> {
      const ordered = [...failures.values()]
        .filter((entry) => entry !== undefined)
        .sort(
          (left, right) =>
            left.failure.declaration - right.failure.declaration ||
            compareBudgetPaths(
              left.location.occurrence ?? [],
              right.location.occurrence ?? [],
            ) ||
            Number(left.location.target !== undefined) -
              Number(right.location.target !== undefined) ||
            compareBudgetPaths(
              left.location.target ?? [],
              right.location.target ?? [],
            ) ||
            compareBudgetPaths(
              schemaPathTokens(left.failure.schemaPath),
              schemaPathTokens(right.failure.schemaPath),
            ),
        )
        .map(({ failure }) => failure);
      return ordered.length ? { failures: ordered } : {};
    },
  };
}

/**
 * Read the comparable coordinates of an authored schema pointer.
 * @param path - Slash-delimited schema pointer.
 * @returns Integer positions as numbers and all other tokens as names.
 */
function schemaPathTokens(path: string): BudgetPath {
  return path.split('/').map((token) => {
    const position = Number(token);
    return /^-?\d+$/.test(token) && Number.isSafeInteger(position)
      ? position
      : token;
  });
}
