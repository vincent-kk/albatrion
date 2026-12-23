import { EMPTY_LIST } from '../../../../../structures/state/constants/empty';
import type { State } from '../../../../../structures/state/types/state';
import { readPrefixLength } from '../../../../../structures/state/utils/readings/readPrefixLength';
import { copyLoadData } from '../../../../../structures/state/utils/values/copyLoadData';
import { journalWrite } from '../../journal/journalWrite';
import { notifyItems } from '../../positions/notifyItems';
import { readWatchedItems } from '../../positions/readWatchedItems';
import { activate } from '../activate';
import { instantiateItem } from '../instantiateItem';
import { retireItem } from '../retireItem';
import { setMembers } from '../setMembers';
import type { OriginalPolicy } from '../types/originalPolicy';

/**
 * Align array instances and their load originals with the installed list extent.
 * @param state - The working state.
 * @param id - The branch occurrence receiving the data.
 * @param value - The installed array source.
 * @param originals - What the items below do with their original data.
 * @param install - The installer for each declared or reserved item.
 */
export function installInitialItems(
  state: State,
  id: number,
  value: unknown,
  originals: OriginalPolicy,
  install: (
    state: State,
    id: number,
    value: unknown,
    originals: OriginalPolicy,
  ) => void,
): void {
  // A non-array source is rejected and admits no items; a bare array has none.
  if (state.template[id].template[state.local[id]] === null) return;
  const next = Array.isArray(value) ? value : EMPTY_LIST;
  // An item at a position the data keeps stays with its identity and takes that position's
  // original; positions past the data end retire unless they are prefix places, which keep their
  // instance, with no membership and no original (product: reset of [3,4] to no data keeps both prefix records).
  const list = state.items[id]!;
  const length = list.length;
  const before = readWatchedItems(state, id);
  const places = Math.max(next.length, readPrefixLength(state, id));
  journalWrite(state, state.items, id, list.slice());
  setMembers(state, id, next.length);
  while (list.length > places) retireItem(state, list.pop()!);
  for (let listIndex = 0; listIndex < list.length; listIndex++) {
    install(state, list[listIndex], next[listIndex], originals);
    const member = list[listIndex];
    state.previousOriginals?.items.set(member, state.original[member]);
    journalWrite(state, state.original, member, state.original[member]);
    if (originals !== 'keep')
      state.original[member] =
        originals === 'take' ? copyLoadData(next[listIndex]) : undefined;
  }
  // A missing item is created as `createItem` creates one; the steps are spelled out here because createItem calls
  // this function, and importing it back would close a file cycle.
  for (let index = list.length; index < places; index++) {
    const original = originals === 'take' ? next[index] : undefined;
    const map = instantiateItem(state, id, index);
    install(
      state,
      map[0],
      next[index],
      original === undefined ? 'drop' : 'take',
    );
    state.original[map[0]] = copyLoadData(original);
    activate(state, state.template[map[0]], map);
    state.pos[map[0]] = list.push(map[0]) - 1;
    // A list can be live before its value arrives; the new row then still has to appear.
    if (state.live[id]) state.work.layoutQueue.add(map[0]);
  }
  notifyItems(state, id, 0, Math.max(length, list.length), before);
}
