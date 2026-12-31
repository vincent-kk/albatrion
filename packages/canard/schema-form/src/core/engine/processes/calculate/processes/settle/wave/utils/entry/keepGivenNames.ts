import { isPlainObject } from '@winglet/common-utils/filter';

import { OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { ParkedValue } from '../../../../../structures/state/types/parkedValue';
import type { State } from '../../../../../structures/state/types/state';
import { findLayoutTwin } from '../../../../../structures/state/utils/selections/findLayoutTwin';
import { keepHiddenPortions } from './keepHiddenPortions';
import { parkPortions } from './parkPortions';

/**
 * Let the names of an address keep what a rule gave them, where the value of the rule took the place and a field of another kind shows
 * the rest of it (`readRest`). They return with an object.
 * @param state - The state after the field took the rest; journals the sources of the names.
 * @param id - The field that appeared, which is no object.
 * @param given - What the rule gave the address.
 * @param former - What the address kept before.
 */
export function keepGivenNames(
  state: State,
  id: number,
  given: ParkedValue,
  former: unknown,
): void {
  if (!isPlainObject(given.value)) return;
  const object = findLayoutTwin(state, id, OBJECT);
  if (object < 0) return;
  parkPortions(state, object, given, false);
  keepHiddenPortions(state, object, former, given.value);
}
