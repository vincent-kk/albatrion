import { EMPTY_LIST } from '../../../../../structures/state/constants/empty';
import type { State } from '../../../../../structures/state/types/state';
import { hasNullContainerSource } from '../../../../../structures/state/utils/readings/hasNullContainerSource';
import { markChanged } from '../../cells/markChanged';
import { setStored } from '../../cells/setStored';
import { retireItem } from '../../instances/retireItem';
import { setMembers } from '../../instances/setMembers';
import { journalWrite } from '../../journal/journalWrite';
import { notifyItems } from '../../positions/notifyItems';
import { changesVacancy } from '../changesVacancy';
import { readPrefixLength } from '../../../../../structures/state/utils/readings/readPrefixLength';
import { resolveLiveItem } from '../../../../../structures/state/utils/selections/resolveLiveItem';
import { appendItems } from './appendItems';
import { restartPlace } from './restartPlace';

/**
 * Install an array source and align its members by position.
 * @param state - The mounted state and operation journal.
 * @param id - The array occurrence receiving the source.
 * @param value - Its supplied value.
 * @param whole - Whether the item installations supply complete sources.
 */
export function installArray(state: State, id: number, value: unknown, whole: boolean): void {
  const template = state.template[id];
  const localIndex = state.local[id];
  const at = state.slot[id];
  const vacancy = changesVacancy(state, id, value);
  if (template.template[localIndex] === null) {
    setStored(state, at, value);
    markChanged(state, id);
    return;
  }
  const hadNullSource = hasNullContainerSource(state, id);
  const before = state.items[id]!.slice();
  journalWrite(state, state.stored, at, state.stored[at]);
  journalWrite(state, state.items, id, before);
  state.markSource(state, at);
  state.stored[at] = value;
  const list = state.items[id]!;
  const next = Array.isArray(value) ? value : EMPTY_LIST;
  // Every prefix place keeps an instance; a member the write truncates ends and its place starts a
  // fresh one; a place already vacated keeps its instance. The extent changes when the member count or the number
  // of instances does.
  const places = Math.max(next.length, readPrefixLength(state, id));
  const old = state.members[id];
  const extent = old !== next.length || list.length !== places;
  setMembers(state, id, next.length);
  while (list.length > places) retireItem(state, list.pop()!);
  for (let listIndex = 0; listIndex < list.length; listIndex++)
    if (listIndex < next.length || listIndex >= old) {
      const child = resolveLiveItem(state, list[listIndex]);
      state.installValue[child](state, child, next[listIndex], whole);
    } else restartPlace(state, id, list, listIndex);
  appendItems(state, id, list, next, places);
  notifyItems(state, id, 0, Math.max(before.length, list.length), before);
  if (extent || vacancy || hadNullSource !== hasNullContainerSource(state, id)) markChanged(state, id);
}
