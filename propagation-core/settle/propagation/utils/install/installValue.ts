import { EMPTY, EMPTY_LIST } from '../../constants/empty';
import { ARRAY, LEAF, VIRTUAL } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { markChanged } from '../cells/markChanged';
import { markSource } from '../cells/markSource';
import { setStored } from '../cells/setStored';
import { retireItem } from '../instances/retireItem';
import { setMembers } from '../instances/setMembers';
import { notifyItems } from '../positions/notifyItems';
import { readPrefixLength } from '../readings/readPrefixLength';
import { isRecord } from '../values/isRecord';
import { readOwnKey } from '../values/readOwnKey';
import { appendItems } from './installValue/appendItems';
import { hasExtras } from './installValue/hasExtras';
import { installLeaf } from './installValue/installLeaf';
import { hasLiveChild } from './installValue/hasLiveChild';
import { restartPlace } from './installValue/restartPlace';
import { setObjectSource } from './setObjectSource';
import { journalWrite } from '../journal/journalWrite';

/**
 * Install a value into the stored sources of an occurrence and its descendants: a leaf takes it as its source, an
 * array aligns its items by index (retiring and creating items), an object distributes the portions its keys name
 * and notes undeclared keys. Every change is journaled; changed outputs are marked for the commit.
 *
 * @param form - the mounted form; writes stored sources and queues derived leaves that must recompute.
 * @param id - the occurrence id receiving the value.
 * @param value - the source for `id`'s address; undefined clears it.
 * @param whole - true for a whole write: a derived leaf then holds the written value and is made stale.
 * @throws "unsupported: ..." via refuseUnsupported when an array extent vacates tuple prefix places.
 */
export function installValue(
  form: Form,
  id: number,
  value: unknown,
  whole: boolean,
) {
  const kind = form.kind[id];
  const at = form.slot[id];
  if (value !== undefined) form.supplied.add(at);
  if (kind === LEAF) {
    installLeaf(form, id, value, whole);
    return;
  }
  const T = form.tmpl[id];
  const l = form.local[id];
  if (kind === ARRAY && T.template[l] === null) {
    // A whole write replaces a bare array's source.
    setStored(form, at, value);
    markChanged(form, id);
    return;
  }
  if (kind === ARRAY) {
    const before = form.items[id]!.slice();
    journalWrite(form, form.stored, at, form.stored[at]);
    journalWrite(form, form.items, id, before);
    markSource(form, at);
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
    for (let i = 0; i < list.length; i++)
      if (i < next.length || i >= old)
        installValue(form, list[i], next[i], true);
      else restartPlace(form, id, list, i);
    appendItems(form, id, list, next, places);
    notifyItems(form, id, 0, Math.max(before.length, list.length), before);
    if (extent) markChanged(form, id);
    return;
  }
  // The address slot takes the value as written; a non-object names none of the descendants (line 280).
  const record = isRecord(value) ? value : EMPTY;
  setObjectSource(form, id, value, hasExtras(form.extrasList[at], T.childByKey[l]!, record));
  const m = form.inst[id];
  for (const [name, list] of T.childByKey[l]!) {
    if (form.kind[m[list[0]]] === VIRTUAL) continue;
    const supplied = readOwnKey(record, name);
    if (supplied !== undefined || hasLiveChild(form, m, list))
      for (let i = 0; i < list.length; i++)
        installValue(form, m[list[i]], supplied, true);
  }
}
