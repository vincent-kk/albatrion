import { EMPTY_LIST } from '../../../../../structures/state/constants/empty';
import { notifyItems } from '../../positions/notifyItems';
import { readWatchedItems } from '../../positions/readWatchedItems';
import { readPrefixLength } from '../../../../../structures/state/utils/readings/readPrefixLength';
import { copyLoadData } from '../../../../../structures/state/utils/values/copyLoadData';
import { activate } from '../activate';
import { instantiateItem } from '../instantiateItem';
import { retireItem } from '../retireItem';
import { setMembers } from '../setMembers';
import type { Form } from '../../../../../structures/state/types/form';

/**
 * Align array instances and their load originals with the installed list extent.
 * @param form - The working form.
 * @param id - The branch occurrence receiving the data.
 * @param value - The installed array source.
 * @param withOriginal - Whether continuing or new slots receive load originals.
 * @param install - The installer for each declared or reserved item.
 */
export function installInitialItems(form: Form, id: number, value: unknown, withOriginal: boolean,
  install: (form: Form, id: number, value: unknown, withOriginal: boolean) => void): void {
  // A non-array source is rejected and admits no items (MODEL line 110); a bare array has none.
  if (form.template[id].template[form.local[id]] === null) return;
  const next = Array.isArray(value) ? value : EMPTY_LIST;
  // MODEL 387, 411: an item at a position the data keeps stays with its identity and takes that position's
  // original; positions past the data end retire unless they are prefix places (MODEL 86, 397), which keep their
  // instance, with no membership and no original (product: reset of [3,4] to no data keeps both prefix records).
  const list = form.items[id]!;
  const length = list.length;
  const before = readWatchedItems(form, id);
  const places = Math.max(next.length, readPrefixLength(form, id));
  setMembers(form, id, next.length);
  while (list.length > places) retireItem(form, list.pop()!);
  for (let listIndex = 0; listIndex < list.length; listIndex++) {
    install(form, list[listIndex], next[listIndex], withOriginal);
    const member = list[listIndex];
    form.previousOriginals?.items.set(member, form.original[member]);
    form.original[member] = withOriginal ? copyLoadData(next[listIndex]) : undefined;
  }
  // A missing item is created as `createItem` creates one; the steps are spelled out here because createItem calls
  // this function, and importing it back would close a file cycle.
  for (let index = list.length; index < places; index++) {
    const original = withOriginal ? next[index] : undefined;
    const map = instantiateItem(form, id, index);
    install(form, map[0], next[index], original !== undefined);
    form.original[map[0]] = copyLoadData(original);
    activate(form, form.template[map[0]], map);
    form.pos[map[0]] = list.push(map[0]) - 1;
  }
  notifyItems(form, id, 0, Math.max(length, list.length), before);
}
