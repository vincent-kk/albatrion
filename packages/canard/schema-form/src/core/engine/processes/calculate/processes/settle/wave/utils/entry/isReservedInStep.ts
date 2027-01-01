import type { State } from '../../../../../structures/state/types/state';
import { isShownName } from '../../../utils/install/isShownName';
import { wasFieldName } from '../../../utils/install/wasFieldName';

/**
 * Tell whether what a rule proposed at a name is no key of the object once the open layout step is done: it was the field's
 * portion as the rule wrote it, or a field shows there now and takes the name. A piece that only applies now does not take
 * the name for a field that stays hidden.
 * @param state - The state after the step; its snapshot still shows the form the wave started with.
 * @param child - The first occurrence at the name.
 * @returns False for a key of the object.
 */
export function isReservedInStep(state: State, child: number): boolean {
  return wasFieldName(state, child) || isShownName(state, child);
}
