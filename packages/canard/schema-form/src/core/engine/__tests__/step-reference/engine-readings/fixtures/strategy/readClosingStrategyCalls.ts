import type { spySettlement } from '../../../../differential-probe/engine/spySettlement';
import type { StrategyHistory } from './types';

/**
 * Drain work observed between the final member and the completed batch edge.
 * @param spies - Counters cleared immediately before leaving the batch callback.
 * @param takeCalls - Optional ordered handler argument drain.
 * @returns Counts and arguments from just the closing interval.
 */
export function readClosingStrategyCalls(
  spies: ReturnType<typeof spySettlement>,
  takeCalls: StrategyHistory['takeCalls'],
) {
  return { counts: spies.read().handlers, args: takeCalls?.() ?? [] };
}
