import { expect, vi } from 'vitest';

/** The comparison message and the first differing operands for one failed channel. */
export interface GeneratedReplayMismatch {
  readonly channel: string;
  readonly actual: unknown;
  readonly expected: unknown;
}

/**
 * Run existing replay assertions without keeping failed shrink candidates in
 * Vitest's soft-assertion queue. The spy is scoped to one synchronous check.
 * @param check - Comparisons that use Vitest's soft matchers
 * @returns The failures in the original comparison's channel order
 */
export function readGeneratedReplayChecks(check: () => void): GeneratedReplayMismatch[] {
  const mismatches: GeneratedReplayMismatch[] = [];
  const soft = vi.spyOn(expect, 'soft').mockImplementation((actual, message) => {
    const assertion = expect(actual);
    return new Proxy(assertion, {
      get(target, matcher) {
        const invoke: unknown = Reflect.get(target, matcher);
        if (typeof invoke !== 'function') return invoke;
        return (expected: unknown) => {
          try {
            Reflect.apply(invoke, target, [expected]);
          } catch (error) {
            if (!(error instanceof Error) || error.name !== 'AssertionError') throw error;
            mismatches.push({ channel: message ?? String(matcher), actual, expected });
          }
        };
      },
    });
  });
  try {
    check();
    return mismatches;
  } finally {
    soft.mockRestore();
  }
}
