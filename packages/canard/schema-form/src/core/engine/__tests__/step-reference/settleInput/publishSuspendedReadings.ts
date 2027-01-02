import { indexReadings } from '../indexReadings';
import type { Reading, State } from '../types';

/**
 * Carry a suspended node's local value through a diagnostic boundary.
 * @param readings - Complete sweep to publish, including latent source rows.
 * @param baseline - Committed lifetimes and the most recent public readings.
 */
export function publishSuspendedReadings(
  readings: Map<string, Reading>,
  baseline: State | undefined,
): void {
  if (!baseline) return;
  const prior = indexReadings(baseline.failedReadings ?? baseline.committed);
  const sweep = indexReadings(readings);
  for (const [path, committed] of baseline.committed) {
    if (!committed.isLive) continue;
    const current = sweep.get(committed.instance);
    if (current?.isLive) continue;
    const value = (prior.get(committed.instance) ?? committed).value;
    if (current) current.value = value;
    else if (!readings.has(path))
      readings.set(path, {
        ...committed,
        isLive: false,
        strategy: undefined,
        keptStrategy: committed.strategy,
        keptSource: undefined,
        output: undefined,
        handlers: undefined,
        value,
      });
  }
}
