import { EMPTY_LIST } from '../../../../../structures/state/constants/empty';
import type { Form } from '../../../../../structures/state/types/form';
import { hasNullContainerSource } from '../../../../../structures/state/utils/readings/hasNullContainerSource';
import { markChanged } from '../../cells/markChanged';
import { setStored } from '../../cells/setStored';
import { retireItem } from '../../instances/retireItem';
import { setMembers } from '../../instances/setMembers';
import { journalWrite } from '../../journal/journalWrite';
import { notifyItems } from '../../positions/notifyItems';
import { readPrefixLength } from '../../../../../structures/state/utils/readings/readPrefixLength';
import { resolveLiveItem } from '../../../../../structures/state/utils/selections/resolveLiveItem';
import { appendItems } from './appendItems';
import { restartPlace } from './restartPlace';

/**
 * Install an array source and align its members by position (MODEL 86, 397).
 * @param form - The mounted form and operation journal.
 * @param id - The array occurrence receiving the source.
 * @param value - Its supplied value.
 * @param whole - Whether the item installations supply complete sources.
 */
export function installArray(form: Form, id: number, value: unknown, whole: boolean): void {
  const template = form.template[id];
  const localIndex = form.local[id];
  const at = form.slot[id];
  if (template.template[localIndex] === null) {
    setStored(form, at, value);
    markChanged(form, id);
    return;
  }
  const hadNullSource = hasNullContainerSource(form, id);
  const before = form.items[id]!.slice();
  journalWrite(form, form.stored, at, form.stored[at]);
  journalWrite(form, form.items, id, before);
  form.markSource(form, at);
  form.stored[at] = value;
  const list = form.items[id]!;
  const next = Array.isArray(value) ? value : EMPTY_LIST;
  // MODEL 86, 397: every prefix place keeps an instance; a member the write truncates ends and its place starts a
  // fresh one; a place already vacated keeps its instance. The extent changes when the member count or the number
  // of instances does.
  const places = Math.max(next.length, readPrefixLength(form, id));
  const old = form.members[id];
  const extent = old !== next.length || list.length !== places;
  setMembers(form, id, next.length);
  while (list.length > places) retireItem(form, list.pop()!);
  for (let listIndex = 0; listIndex < list.length; listIndex++)
    if (listIndex < next.length || listIndex >= old) {
      const child = resolveLiveItem(form, list[listIndex]);
      form.installValue[child](form, child, next[listIndex], whole);
    } else restartPlace(form, id, list, listIndex);
  appendItems(form, id, list, next, places);
  notifyItems(form, id, 0, Math.max(before.length, list.length), before);
  if (extent || hadNullSource !== hasNullContainerSource(form, id)) markChanged(form, id);
}
