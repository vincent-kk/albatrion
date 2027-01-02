import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import { EMPTY } from '../../../../../../structures/state/constants/empty';
import type { State } from '../../../../../../structures/state/types/state';
import { enqueueIfChanged } from './enqueueIfChanged';

/**
 * Compare the names of an object that stays while its record changed.
 * @param state - The state; the readers of the names that differ join their queues.
 * @param id - The object.
 * @param compare - Compares the address of a declared child.
 */
export function compareKeys(
  state: State,
  id: number,
  compare: (child: number) => void,
): void {
  const slot = state.slot[id];
  const former = state.snapshot.stored[slot];
  const current = state.stored[slot];
  if (former === current) return;
  const old = isPlainObject(former) ? former : EMPTY;
  const next = isPlainObject(current) ? current : EMPTY;
  const keys = state.template[slot].keysBelow?.get(state.local[slot]);
  const contents = state.contentMap[id];
  const inner =
    contents === state.instanceMap[id]
      ? undefined
      : state.contentTemplate[id].keysBelow?.get(0);
  const declared =
    state.contentTemplate[id].childByKey[state.contentLocal[id]]!;
  const compareName = (name: string) => {
    if (Object.is(old[name], next[name])) return;
    for (const key of keys?.get(name) ?? [])
      enqueueIfChanged(state, state.instanceMap[slot][key]);
    for (const key of inner?.get(name) ?? [])
      enqueueIfChanged(state, contents[key]);
    const child = declared.get(name)?.[0];
    if (child !== undefined) compare(state.contentMap[id][child]);
  };
  const names = state.staleOccurrences.get(slot);
  if (isArray(names)) return names.forEach(compareName);
  // Only a declared name or one an expression reads has a reader, so the shorter list gives the same answer.
  const held = Object.keys(next);
  if (held.length < declared.size + (keys?.size ?? 0) + (inner?.size ?? 0)) {
    held.forEach(compareName);
    for (const name of Object.keys(old)) if (!(name in next)) compareName(name);
    return;
  }
  for (const name of declared.keys()) compareName(name);
  for (const name of keys?.keys() ?? []) compareName(name);
  for (const name of inner?.keys() ?? []) compareName(name);
}
