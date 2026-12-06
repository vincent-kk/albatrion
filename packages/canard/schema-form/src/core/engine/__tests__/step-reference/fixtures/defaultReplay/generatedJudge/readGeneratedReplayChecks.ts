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
 * @param stopAfter - Optional predicate that stops a shrink trial at its target difference
 * @returns The failures in the original comparison's channel order
 */
export function readGeneratedReplayChecks(
  check: () => void, stopAfter?: (mismatch: GeneratedReplayMismatch) => boolean,
): GeneratedReplayMismatch[] {
  const mismatches: GeneratedReplayMismatch[] = [];
  const stop = Symbol('matching replay difference');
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
            const mismatch = { channel: message ?? String(matcher), actual, expected };
            mismatches.push(mismatch);
            if (stopAfter?.(mismatch)) throw stop;
          }
        };
      },
    });
  });
  try {
    check();
  } catch (error) {
    if (error !== stop) throw error;
  } finally {
    soft.mockRestore();
  }
  return mismatches;
}
