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
  /** Read the latest remaining failure of each authored occurrence. */
  reports(): Pick<Result, 'failures'>;
}

/**
 * Track reports by authored occurrence and, for a gate, its declaration target.
 * @returns An operation-local recorder, clearer and ordered report reader.
 */
export function createFailureTracker(): FailureTracker {
  const failures = new Map<string, DeclarationFailure>();
  return {
    recordFailure(failure: DeclarationFailure, targetInstance?: number): void {
      const key = JSON.stringify([
        failure.instance,
        failure.schemaPath,
        targetInstance,
      ]);
      failures.delete(key);
      failures.set(key, failure);
    },
    clearFailure(
      instance: number,
      schemaPath: string,
      targetInstance?: number,
    ): void {
      failures.delete(JSON.stringify([instance, schemaPath, targetInstance]));
    },
    reports(): Pick<Result, 'failures'> {
      const latest = new Map<string, DeclarationFailure>();
      for (const failure of failures.values())
        latest.set(
          JSON.stringify([failure.instance, failure.schemaPath]),
          failure,
        );
      const ordered = [...latest.values()].sort(
        (a, b) =>
          a.declaration - b.declaration ||
          a.path.localeCompare(b.path) ||
          a.schemaPath.localeCompare(b.schemaPath),
      );
      return ordered.length ? { failures: ordered } : {};
    },
  };
}
