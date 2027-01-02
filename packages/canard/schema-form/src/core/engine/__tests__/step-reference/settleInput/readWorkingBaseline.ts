import { indexReadings } from '../indexReadings';
import type { Projection } from '../project';
import type { Field, Reading } from '../types';
import { isProvisionallyOpaque } from './isProvisionallyOpaque';

/**
 * Advance ordinary reaction baselines while retaining readings behind a provisional close.
 * @param fields - Source slots, including those a working terminal hides.
 * @param projection - Most recent complete solution.
 * @param previous - Baseline before the latest solution.
 * @returns The next baseline, indexed by surviving lifetime.
 */
export function readWorkingBaseline(
  fields: readonly Field[],
  projection: Projection,
  previous: ReadonlyMap<number, Reading>,
): Map<number, Reading> {
  const next = indexReadings(projection.readings);
  for (const field of fields) {
    const instance = field.slot.instance;
    const before = previous.get(instance);
    if (
      before?.isLive &&
      !next.has(instance) &&
      isProvisionallyOpaque(field, projection)
    )
      next.set(instance, before);
  }
  return next;
}
