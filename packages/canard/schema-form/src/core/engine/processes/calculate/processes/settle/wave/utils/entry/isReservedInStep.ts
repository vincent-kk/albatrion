import type { State } from '../../../../../structures/state/types/state';
import { isReservedName } from '../../../../../structures/state/utils/readings/isReservedName';
import { wasFieldName } from '../../../utils/install/wasFieldName';

/**
 * Tell whether a name belongs to its field before or after the open layout step. What a rule proposed there is no key of
 * the object: it was the field's portion as the rule wrote it, or the field takes the name now.
 * @param state - The state after the step; its snapshot still shows the form the wave started with.
 * @param child - The first occurrence at the name.
 * @returns False for a name that no declaration offers in either form.
 */
export function isReservedInStep(state: State, child: number): boolean {
  return wasFieldName(state, child) || isReservedName(state, child);
}
