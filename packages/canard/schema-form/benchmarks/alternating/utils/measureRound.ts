import type { Scenario } from '../../../src/core/engine/__tests__/scale-table/fixtures/scenarios/types';
import { measureSample } from './measureSample';
import type { Arm } from './types';

/**
 * Acquire scenario samples in a palindrome with equal work in all arm slots.
 * @param scenario - Workload shared by the arms
 * @param arms - Two or more runnable arms in CLI order
 * @param minMs - Minimum total timed work in each accepted arm slot
 * @param initialOperations - Operations per slot estimated from warm-ups or the previous round
 * @param collect - Forced collection before every timed execution
 * @returns Per-arm sums and the accepted common operation count per slot
 */
export async function measureRound(
  scenario: Scenario,
  arms: readonly Arm[],
  minMs: number,
  initialOperations: number,
  collect: () => void,
) {
  const order = [...arms, ...[...arms].reverse()];
  const settle = arms.find(({ engine }) => engine.settle)?.engine.settle;
  let operations = initialOperations;
  for (;;) {
    const durations = new Map<string, number>();
    let shortestMs = Infinity;
    for (const { name, engine } of order) {
      const durationMs = await measureSample(
        scenario,
        engine,
        operations,
        collect,
        settle,
      );
      shortestMs = Math.min(shortestMs, durationMs);
      durations.set(name, (durations.get(name) ?? 0) + durationMs);
    }
    if (shortestMs >= minMs) return { operations, durations };
    operations = Math.max(
      operations + 1,
      Math.ceil(((operations * minMs) / Math.max(shortestMs, 0.001)) * 1.1),
    );
  }
}
