import type { DeclarationFailure, Result } from '../types';

/**
 * Track reports until an operation ends or an occurrence next succeeds.
 * @returns An operation-local recorder, clearer and ordered report reader.
 */
export function createFailureTracker() {
  const failures = new Map<string, DeclarationFailure>();
  return {
    recordFailure(failure: DeclarationFailure): void {
      failures.set(
        JSON.stringify([failure.instance, failure.schemaPath]),
        failure,
      );
    },
    clearFailure(instance: number, schemaPath: string): void {
      failures.delete(JSON.stringify([instance, schemaPath]));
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
