import { performance } from 'node:perf_hooks';

import { prepareScenario } from '../../../src/core/engine/__tests__/scale-table/fixtures/scenarios/prepareScenario';
import { scenarios } from '../../../src/core/engine/__tests__/scale-table/fixtures/scenarios/scenarios';
import type { measureRound } from './measureRound';
import type { Arm, Selection } from './types';

/**
 * Warm the selected workload once per engine and run a capability check before timing.
 * @param selection - Shared scenario and positive input size
 * @param arms - Frozen engine adapters in command order
 * @param minMs - Desired elapsed duration of a measured slot
 * @param collect - Forced collection before the timing estimate
 * @returns Runnable arms, capability failures and the initial common sample size
 */
export async function prepareComparison(
  selection: Selection,
  arms: readonly Arm[],
  minMs: number,
  collect: () => void,
) {
  const workload = scenarios[selection.scenario](selection.size);
  const runnable: Arm[] = [];
  const unavailable: { arm: string; status: 'not runnable'; reason: string }[] =
    [];
  let fastestMs = Infinity;
  const settle = arms.find(({ engine }) => engine.settle)?.engine.settle;
  for (const arm of arms) {
    try {
      const { expectedDeliveries = 0 } = workload;
      let deliveries = 0;
      const run = prepareScenario(workload, arm.engine, () => deliveries++);
      if (settle) await settle();
      deliveries = 0;
      collect();
      const start = performance.now();
      run();
      if (settle) await settle();
      const elapsedMs = performance.now() - start;
      if (deliveries < expectedDeliveries)
        throw new Error(
          `Expected at least ${expectedDeliveries} watcher deliveries, received ${deliveries}`,
        );
      runnable.push(arm);
      fastestMs = Math.min(fastestMs, elapsedMs);
    } catch (error) {
      unavailable.push({
        arm: arm.name,
        status: 'not runnable',
        reason: (error instanceof Error ? error.message : String(error))
          .trim()
          .split('\n')[0],
      });
    }
  }
  return {
    ...selection,
    workload,
    runnable,
    unavailable,
    operations: Math.max(1, Math.ceil(minMs / Math.max(fastestMs, 0.001))),
    samples: [] as Awaited<ReturnType<typeof measureRound>>[],
  };
}
