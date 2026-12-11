// Probe 5b replacement for the three product comparisons of published endpoints (exitFieldNodeChain.ts:105,
// queueValueEvent.ts:33-37, hasChangedEndpointValue.ts:14), loaded through p5/hook.mjs for the core arm only.
// Rule: the core publishes a value equal (sameModelValue) to the previous published one as that same object (E4, C4),
// so on published endpoints sameModelValue(a, b) holds exactly when a === b or both are NaN: sameModelValue's own
// first clause, without the structural descent. When globalThis.__p5identity is set (check A only), the structural
// comparison runs beside it and every disagreement is counted by site.
import { sameModelValue } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/settle/utils/readings/sameModelValue.ts';

/**
 * Identity of two published values.
 * @param left - A value the core published (or undefined)
 * @param right - A value the core published (or undefined)
 * @returns Whether both are the same value: `===`, or both NaN
 */
export function sameIdentity(left: unknown, right: unknown): boolean {
  const result = left === right || (Number.isNaN(left) && Number.isNaN(right));
  const check = (globalThis as any).__p5identity;
  if (check) {
    check.checks++;
    if (result !== sameModelValue(left, right)) {
      check.mismatches++;
      if (check.cases.length < 5) check.cases.push({ left, right, stack: new Error().stack?.split('\n')[2]?.trim() });
    }
  }
  return result;
}
