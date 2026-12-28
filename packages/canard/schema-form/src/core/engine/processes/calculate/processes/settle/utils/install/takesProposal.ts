import { isPlainObject } from '@winglet/common-utils/filter';

import type { State } from '../../../../structures/state/types/state';
import { isExtraKey } from '../../../../structures/state/utils/readings/isExtraKey';
import { isReservedName } from '../../../../structures/state/utils/readings/isReservedName';
import { findLiveTwin } from '../../../../structures/state/utils/selections/findLiveTwin';
import { readHeldRecord } from './readHeldRecord';

/**
 * Tell whether a field takes what a rule gives to its name in an object. A name that no declaration in effect offers is a
 * key of the object. So is one under which the object appeared with a protected key, as long as its field stays hidden.
 * @param state - The form the rule read; reads what the object appeared with.
 * @param child - The first occurrence at the name.
 * @returns False for a key of the object.
 */
export function takesProposal(state: State, child: number): boolean {
  if (!isReservedName(state, child)) return false;
  const object = state.parent[child];
  const held = readHeldRecord(state, state.slot[object]);
  return !(
    isPlainObject(held) &&
    isExtraKey(state, object, held, state.template[child].key[state.local[child]]) &&
    findLiveTwin(state, child) < 0
  );
}
