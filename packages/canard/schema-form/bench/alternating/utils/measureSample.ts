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
 * @param collect - Forced collection before each execution's timed interval
 * @param settle - Shared event-loop drain when any runnable arm settles asynchronously
 * @returns Sum of monotonic elapsed operation intervals in milliseconds
 */
export async function measureSample(
  scenario: Scenario,
  engine: ScenarioEngine,
  operations: number,
  collect: () => void,
  settle?: ScenarioEngine['settle'],
): Promise<number> {
  let durationMs = 0;
  for (let index = 0; index < operations; index++) {
    const run = prepareScenario(scenario, engine);
    if (settle) await settle();
    collect();
    const start = performance.now();
    run();
    if (settle) await settle();
    durationMs += performance.now() - start;
  }
  return durationMs;
}
