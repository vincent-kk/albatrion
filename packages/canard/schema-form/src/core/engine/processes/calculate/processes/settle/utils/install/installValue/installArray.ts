import { EMPTY_LIST } from '../../../../../structures/state/constants/empty';
import type { State } from '../../../../../structures/state/types/state';
import type { Writer } from '../../../../../structures/state/types/writer';
import { hasNullContainerSource } from '../../../../../structures/state/utils/readings/hasNullContainerSource';
import { readPrefixLength } from '../../../../../structures/state/utils/readings/readPrefixLength';
import { markChanged } from '../../cells/markChanged';
import { setStored } from '../../cells/setStored';
import { retireItem } from '../../instances/retireItem';
import { setMembers } from '../../instances/setMembers';
import { journalWrite } from '../../journal/journalWrite';
import { notifyItems } from '../../positions/notifyItems';
import { touchChildren } from '../../queue/touchChildren';
import { changesVacancy } from '../changesVacancy';
import { appendItems } from './appendItems';
import { placeItem } from './placeItem';
import { restartPlace } from './restartPlace';

/**
 * Install an array source and align its items by position. Every prefix place keeps an instance: a member the write
 * truncates ends and its place starts a fresh one, a place already vacated keeps its instance.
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
  const template = state.template[id];
  const local = state.local[id];
  const at = state.slot[id];
  if (template.template[local] === null) {
    setStored(state, at, value);
    markChanged(state, id);
    return;
  }
  const vacancy = changesVacancy(state, id, value);
  const hadNullSource = hasNullContainerSource(state, id);
  const list = state.items[id]!;
  const before = list.slice();
  journalWrite(state, state.items, id, before);
  setStored(state, at, value);
  const next = Array.isArray(value) ? value : EMPTY_LIST;
  if (writer === 'rule' && !state.work.writtenExtents.has(id))
    state.work.writtenExtents.set(id, next.length);
  const places = Math.max(next.length, readPrefixLength(state, id));
  const old = state.members[id];
  const extent = old !== next.length || list.length !== places;
  setMembers(state, id, next.length);
  while (list.length > places) retireItem(state, list.pop()!);
  for (let index = 0; index < list.length; index++)
    if (index < next.length || index >= old)
      placeItem(state, list[index], next[index], writer);
    else restartPlace(state, id, list, index);
  appendItems(state, id, list, next, places, writer);
  notifyItems(state, id, 0, Math.max(before.length, list.length), before);
  const hasNullChange = hadNullSource !== hasNullContainerSource(state, id);
  if (hasNullChange) touchChildren(state, id);
  if (extent || vacancy || hasNullChange) markChanged(state, id);
}
