import { isPlainObject } from '@winglet/common-utils/filter';

import type { State } from '../../../../../structures/state/types/state';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { listFields } from '../../../utils/install/listFields';
import { keepPortion } from './keepPortion';

/**
 * Let the fields that stay hidden in an object which only a rule gave keep what the rule gave them. An object that takes the place of an
 * object goes on, and they keep their originals.
 * @param state - The state while the portions of the rule wait at the fields (`parkPortions`); journals the sources.
 * @param id - The object, also one that a field of another kind hides.
 * @param former - What the address kept before.
 * @param value - What the rule gave it.
 */
export function keepHiddenPortions(
  state: State,
  id: number,
  former: unknown,
  value: unknown,
): void {
  if (isPlainObject(former) && isPlainObject(value)) return;
  for (const field of listFields(state, id))
    if (findLiveTwin(state, field) < 0)
      keepPortion(state, field, state.work.parkedValues.get(state.slot[field]));
}
