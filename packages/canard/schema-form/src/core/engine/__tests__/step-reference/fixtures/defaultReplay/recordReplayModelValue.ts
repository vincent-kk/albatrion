import { replayObserver } from './defaultReplayObserver';

/**
 * Record a registered model producer's returned reference in the current taint run.
 * @param producer - Name of the value-producing site in modelValueProducers
 * @param value - Returned model value, including primitives
 * @param anchor - Unique product file and anchor index
 * @param enabled - Whether the producer call builds model data in this branch
 * @returns The exact argument for use by the product expression
 */
export function recordReplayModelValue<T>(producer: string, value: T, anchor: string, enabled = true): T {
  if (enabled) replayObserver.current?.modelValue?.(producer, value, anchor);
  return value;
}
