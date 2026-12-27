import { isArray } from '@winglet/common-utils/filter';

import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { FormReading } from '../../../../../structures/state/types/formReading';
import { matchesContainerKind } from '../../../../../structures/state/utils/readings/matchesContainerKind';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { readShownValue } from './readShownValue';

/**
 * Measure how far a form reaches below a container.
 * @param form - The form.
 * @param id - The container.
 * @returns The first position out of reach.
 */
export function measureReach(form: FormReading, id: number): number {
  const kind = form.kind[id];
  if (kind !== ARRAY && kind !== OBJECT) return Infinity;
  const shown = readShownValue(form, id);
  if (kind === OBJECT)
    return shown === undefined || matchesContainerKind(OBJECT, shown)
      ? Infinity
      : -1;
  if (!isArray(shown)) return 0;
  // The stored list of a field keeps the length it was written with, while its rows are edited one by one.
  const live = findLiveTwin(form, id);
  return live >= 0 && form.kind[live] === ARRAY
    ? form.members[live]
    : shown.length;
}
