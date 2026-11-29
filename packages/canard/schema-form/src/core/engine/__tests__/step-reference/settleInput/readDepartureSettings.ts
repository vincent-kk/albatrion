import type { Projection } from '../project';
import type { Field, State } from '../types';

/**
 * Capture exit controls while their field and selecting declarations are live.
 * @param fields - Occurrences at the chosen successful Solve.
 * @param projection - Solved readings and selected declaration facets.
 * @returns Settings indexed by lifetime, if any exit controls were selected.
 */
export function readDepartureSettings(
  fields: Field[],
  projection: Projection,
): State['departureSettings'] {
  let settings: State['departureSettings'];
  for (const { path, slot } of fields) {
    if (!projection.readings.get(path)?.isLive) continue;
    const { inactiveValue, inactiveValuePath, unsetOnInactive } =
      projection.selected.get(slot.id) ?? {};
    if (inactiveValue === undefined && unsetOnInactive === undefined) continue;
    (settings ??= new Map()).set(slot.instance, {
      inactiveValue,
      inactiveValuePath,
      unsetOnInactive,
    });
  }
  return settings;
}
