import { EMPTY_LIST } from '../../constants/empty';
import { ARRAY, LEAF } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { markSource } from '../cells/markSource';
import { notifyItems } from '../positions/notifyItems';
import { readWatchedItems } from '../positions/readWatchedItems';
import { readAccepted } from '../readings/readAccepted';
import { readPrefixLength } from '../readings/readPrefixLength';
import { copyLoadData } from '../values/copyLoadData';
import { copyValue } from '../values/copyValue';
import { isRecord } from '../values/isRecord';
import { readOwnKey } from '../values/readOwnKey';
import { activate } from './activate';
import { fillEmptyItem } from './fillEmptyItem';
import { instantiateItem } from './instantiateItem';
import { retireItem } from './retireItem';
import { setMembers } from './setMembers';

/**
 * Store the load data or an item's supplied value: every declared field takes its portion, live or not, and array
 * items are aligned with the data by index (retiring surplus items, creating missing ones). MODEL 411: "An item
 * slot's original is the portion of the load data that created it, the value supplied at insertion, or absence for a
 * slot created by a whole write, including every item of an array the write recreates".
 *
 * @param form - the mounted form; writes `stored`, `original`, `protectedSlots` and the item lists.
 * @param id - an occurrence id whose subtree takes `value`.
 * @param value - the portion of the data for `id`'s address.
 * @param withOriginal - false inside an item that a whole write or a template shift created, so no original is kept.
 * @throws "unsupported: ..." via refuseUnsupported when an array extent vacates tuple prefix places.
 */
export function installInitial(
  form: Form,
  id: number,
  value: unknown,
  withOriginal = true,
) {
  const kind = form.kind[id];
  markSource(form, form.slot[id]);
  form.stored[form.slot[id]] = value;
  if (kind === LEAF) {
    form.stored[form.slot[id]] = copyValue(fillEmptyItem(form, id, value));
    if (form.loading && readAccepted(form, id, value) !== undefined)
      form.protectedSlots.add(form.slot[id]);
    return;
  }
  if (kind === ARRAY) {
    // A non-array source is rejected and admits no items (MODEL line 110); a bare array has none.
    if (form.tmpl[id].template[form.local[id]] === null) return;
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
    for (let i = 0; i < list.length; i++) {
      installInitial(form, list[i], next[i], withOriginal);
      form.original[list[i]] = withOriginal ? copyLoadData(next[i]) : undefined;
    }
    // A missing item is created as `createItem` creates one; the steps are spelled out here because createItem calls
    // this function, and importing it back would close a file cycle.
    for (let i = list.length; i < places; i++) {
      const original = withOriginal ? next[i] : undefined;
      const map = instantiateItem(form, id, i);
      installInitial(form, map[0], next[i], original !== undefined);
      form.original[map[0]] = copyLoadData(original);
      activate(form, form.tmpl[map[0]], map);
      form.pos[map[0]] = list.push(map[0]) - 1;
    }
    notifyItems(form, id, 0, Math.max(length, list.length), before);
    return;
  }
  // A non-object at an object field is rejected and admits the same children as an absent source (line 110).
  const record = isRecord(value) ? value : undefined;
  const T = form.tmpl[id];
  const m = form.inst[id];
  for (const child of T.children[form.local[id]])
    installInitial(form, m[child], record && readOwnKey(record, T.key[child]), withOriginal);
}
