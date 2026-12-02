import { performance } from 'node:perf_hooks';

import { prepareScenario } from '../../../src/core/engine/__tests__/scale-table/fixtures/scenarios/prepareScenario';
import type {
  Scenario,
  ScenarioEngine,
} from '../../../src/core/engine/__tests__/scale-table/fixtures/scenarios/types';

/**
 * Time an arm slot using independent settled forms, excluding setup and collection.
 * @param scenario - Workload at the selected size
 * @param engine - Bundle adapter, including a drain for deferred operations
 * @param operations - Equal number of fresh executions in every slot
 * @param collect - Forced collection used once before the slot, when enabled
 * @returns Sum of monotonic elapsed operation intervals in milliseconds
 */
export async function measureSample(
  scenario: Scenario,
  engine: ScenarioEngine,
  operations: number,
  collect?: () => void,
): Promise<number> {
  collect?.();
  let durationMs = 0;
  for (let index = 0; index < operations; index++) {
    const run = prepareScenario(scenario, engine);
    if (engine.settle) await engine.settle();
    const start = performance.now();
    run();
    if (engine.settle) await engine.settle();
    durationMs += performance.now() - start;
  }
  return durationMs;
}
