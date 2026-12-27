import { isPlainObject } from '@winglet/common-utils/filter';

import {
  LEAF,
  OBJECT,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { FormReading } from '../../../../../../structures/state/types/formReading';
import { excludesContainer } from '../../../../../../structures/state/utils/readings/excludesContainer';
import { isExtraKey } from '../../../../../../structures/state/utils/readings/isExtraKey';
import { readUnownedValue } from '../../../../../../structures/state/utils/readings/readUnownedValue';
import { findLiveTwin } from '../../../../../../structures/state/utils/selections/findLiveTwin';

/**
 * Read what shows at the last occurrence an address reaches, or the value that holds the first step below it.
 * @param form - The form.
 * @param at - The occurrence.
 * @param rest - The steps no occurrence stands for.
 * @returns The value to take the rest of the steps in; undefined where nothing shows them.
 */
export function readPlace(
  form: FormReading,
  at: number,
  rest: readonly (string | number)[],
): unknown {
  const live = findLiveTwin(form, at);
  if (live < 0) return readUnownedValue(form, at);
  if (rest.length === 0) return form.placeChild[live](form, live);
  if (form.kind[live] === LEAF) return form.solved[live];
  const record = form.stored[form.slot[live]];
  return form.kind[live] === OBJECT &&
    isPlainObject(record) &&
    !excludesContainer(form, live) &&
    isExtraKey(form, live, record, String(rest[0]))
    ? record
    : undefined;
}
