import { isArray } from '@winglet/common-utils/filter';

import { EMPTY_LIST } from '../../../../../structures/state/constants/empty';
import type { State } from '../../../../../structures/state/types/state';
import type { Writer } from '../../../../../structures/state/types/writer';
import { closesFields } from '../../../../../structures/state/utils/readings/closesFields';
import { markChanged } from '../../cells/markChanged';
import { setStored } from '../../cells/setStored';
import { copyItems } from '../../instances/copyItems';
import { setMembers } from '../../instances/setMembers';
import { trimItems } from '../../instances/trimItems';
import { notifyItems } from '../../positions/notifyItems';
import { readWatchedItems } from '../../positions/readWatchedItems';
import { touchChildren } from '../../queue/touchChildren';
import { changesVacancy } from '../changesVacancy';
import { appendItems } from './appendItems';
import { placeItem } from './placeItem';

/**
 * Install an array source and align its items by position. The list has an item for every position of the value and for no
 * other, also where `prefixItems` declares more.
 * @param state - The state and operation journal; new items join `layoutQueue`.
 * @param id - The array occurrence receiving the source.
 * @param value - Its supplied value.
 * @param writer - Who installs it.
 */
export function installArray(
  state: State,
  id: number,
  value: unknown,
  writer: Writer,
): void {
  const at = state.slot[id];
  const vacancy = changesVacancy(state, id, value);
  const source = state.stored[at];
  const wasWhole = closesFields(state, id);
  const former = readWatchedItems(state, id);
  const list = copyItems(state, id);
  const { length } = list;
  setStored(state, at, value);
  const next = isArray(value) ? value : EMPTY_LIST;
  const old = state.members[id];
  const extent = old !== next.length;
  setMembers(state, id, next.length);
  trimItems(state, id, list);
  for (let index = 0; index < list.length; index++)
    placeItem(state, list[index], next[index], writer);
  appendItems(state, id, list, next, writer);
  notifyItems(state, id, 0, Math.max(length, list.length), former);
  // Another type can show there after the step, whose value the list is then (`divideLoaded`).
  if (writer === 'input' && state.selectionAt[id] && isArray(value))
    state.work.loadedContainers.add(id);
  const isWhole = closesFields(state, id);
  if (wasWhole !== isWhole) touchChildren(state, id);
  const isReplaced = source !== value && (wasWhole || isWhole);
  if (extent || vacancy || isReplaced) markChanged(state, id);
}
