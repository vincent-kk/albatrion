/**
 * Read something once for one selection. Many declarations ask for the same, and what they read is one list then.
 * @param read - Tells it from what a selection reads.
 * @returns The same function, which keeps its last result.
 */
export function readOnce<Result>(
  read: (facts: readonly unknown[]) => Result,
): (facts: readonly unknown[]) => Result {
  let last: { facts: readonly unknown[]; result: Result } | undefined;
  return (facts) => {
    if (last?.facts !== facts) last = { facts, result: read(facts) };
    return last.result;
  };
}
