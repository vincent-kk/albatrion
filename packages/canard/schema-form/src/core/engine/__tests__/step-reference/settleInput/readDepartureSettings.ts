import { hasOwnProperty } from '@winglet/common-utils/lib';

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
  for (const { slot } of fields) {
    if (!projection.bySlot.get(slot.id)?.isLive) continue;
    const selected = projection.selected.get(slot.id);
    if (
      !selected ||
      (!hasOwnProperty(selected, 'inactiveValue') &&
        !hasOwnProperty(selected, 'unsetOnInactive'))
    )
      continue;
    const { inactiveValue, inactiveValuePath, unsetOnInactive } = selected;
    (settings ??= new Map()).set(slot.instance, {
      inactiveValue,
      inactiveValuePath,
      unsetOnInactive,
    });
  }
  return settings;
}
