import { replayObserver } from './defaultReplayObserver';

/**
 * Record a registered model producer's returned reference in the current taint run.
 * @param producer - Name of the value-producing site in modelValueProducers
 * @param value - Returned model value, including primitives
 * @returns The exact argument for use by the product expression
 */
export function recordReplayModelValue<T>(producer: string, value: T): T {
  if (value && typeof value === 'object') replayObserver.current?.modelValue?.(producer, value);
  return value;
}
