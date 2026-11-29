import { vi } from 'vitest';

const wheel = vi.hoisted((): { evaluation?: { skipCount: number } } => ({}));

vi.mock('../../../../settle/utils/gates/gateWheelEvaluation', async (load) => {
  const original = await load<{ gateWheelEvaluation: { skipCount: number } }>();
  wheel.evaluation = original.gateWheelEvaluation;
  return original;
});

/**
 * Read the counter on the engine’s original shared wheel object.
 * @returns The cumulative number of skipped confirmation wheels.
 */
export function readGateWheelSkipCount(): number {
  if (!wheel.evaluation) throw new Error('Missing gate wheel counter');
  return wheel.evaluation.skipCount;
}
