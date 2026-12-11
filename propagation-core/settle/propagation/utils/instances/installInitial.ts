import { EMPTY_LIST } from '../../constants/empty';
import { ARRAY, LEAF } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { markSource } from '../cells/markSource';
import { readAccepted } from '../readings/readAccepted';
import { copyValue } from '../values/copyValue';
import { isRecord } from '../values/isRecord';
import { checkPrefix } from './checkPrefix';
import { createItem } from './createItem';
import { fillEmptyItem } from './fillEmptyItem';
import { retireItem } from './retireItem';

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
    checkPrefix(form, id, next.length);
    // MODEL 387, 411: an item at a position the data keeps stays with its identity and takes that position's
    // original; positions past the data end retire; new positions start fresh.
    const list = form.items[id]!;
    while (list.length > next.length) retireItem(form, list.pop()!);
    for (let i = 0; i < list.length; i++) {
      installInitial(form, list[i], next[i], withOriginal);
      form.original[list[i]] = withOriginal ? copyValue(next[i]) : undefined;
    }
    for (let i = list.length; i < next.length; i++) {
      const item = createItem(
        form,
        id,
        next[i],
        withOriginal ? next[i] : undefined,
        i,
      );
      form.pos[item] = list.push(item) - 1;
    }
    return;
  }
  // A non-object at an object field is rejected and admits the same children as an absent source (line 110).
  const record = isRecord(value) ? value : undefined;
  const T = form.tmpl[id];
  const m = form.inst[id];
  for (const child of T.children[form.local[id]])
    installInitial(form, m[child], record?.[T.key[child]], withOriginal);
}
