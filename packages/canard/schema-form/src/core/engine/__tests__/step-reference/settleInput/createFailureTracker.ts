import type { DeclarationFailure, Result } from '../types';

/**
 * Track reports by authored occurrence and, for a gate, its declaration target.
 * @returns An operation-local recorder, clearer and ordered report reader.
 */
export function createFailureTracker() {
  const failures = new Map<string, DeclarationFailure>();
  return {
    recordFailure(failure: DeclarationFailure, targetInstance?: number): void {
      failures.set(
        JSON.stringify([failure.instance, failure.schemaPath, targetInstance]),
        failure,
      );
    },
    clearFailure(
      instance: number,
      schemaPath: string,
      targetInstance?: number,
    ): void {
      failures.delete(JSON.stringify([instance, schemaPath, targetInstance]));
    },
    reports(): Pick<Result, 'failures'> {
      const ordered = [...failures.values()].sort(
        (a, b) =>
          a.declaration - b.declaration ||
          a.path.localeCompare(b.path) ||
          a.schemaPath.localeCompare(b.schemaPath),
      );
      return ordered.length ? { failures: ordered } : {};
    },
  };
}
