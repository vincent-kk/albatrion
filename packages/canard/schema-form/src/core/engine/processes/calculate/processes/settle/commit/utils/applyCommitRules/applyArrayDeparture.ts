import { isArray } from '@winglet/common-utils/filter';
import { EMPTY_LIST } from '../../../../../structures/state/constants/empty';
import type { State } from '../../../../../structures/state/types/state';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { createItem } from '../../../utils/instances/createItem';
import { readPrefixLength } from '../../../../../structures/state/utils/readings/readPrefixLength';
import { retireItem } from '../../../utils/instances/retireItem';
import { setMembers } from '../../../utils/instances/setMembers';
import { notifyItems } from '../../../utils/positions/notifyItems';
import { applyDeparture } from './applyDeparture';
import { installNewMember } from './applyArrayDeparture/installNewMember';

/**
 * Install a departing array's own source and align its repeated membership by index.
 * @param state - The settled state, with the preceding published values accessible until commit publication.
 * @param array - The departing array occurrence.
 * @param replacement - Replacement for the array, undefined for a clear.
 */
export function applyArrayDeparture(state: State, array: number, replacement: unknown): void {
  applyDeparture(state, state.slot[array], replacement);
  const members = isArray(replacement) ? replacement : EMPTY_LIST;
  const items = state.items[array]!;
  const before = state.members[array];
  if (members.length === before && before === items.length) return;
  const oldPlaces = items.length;
  const continuing = Math.min(before, members.length);
  journalWrite(state, state.items, array, items.slice());
  while (items.length > continuing) retireItem(state, items.pop()!);
  setMembers(state, array, members.length);
  for (let index = continuing; index < members.length; index++)
    items.push(installNewMember(state, array, index, members[index]));
  const prefix = readPrefixLength(state, array);
  for (let index = members.length; index < prefix; index++)
    items.push(createItem(state, array, undefined, undefined, index));
  notifyItems(state, array, continuing, Math.max(oldPlaces, items.length));
}
