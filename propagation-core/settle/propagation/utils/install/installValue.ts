import { EMPTY, EMPTY_LIST } from '../../constants/empty';
import { ARRAY, LEAF, VIRTUAL } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { markChanged } from '../cells/markChanged';
import { markSource } from '../cells/markSource';
import { setLeaf } from '../cells/setLeaf';
import { setStored } from '../cells/setStored';
import { checkPrefix } from '../instances/checkPrefix';
import { createItem } from '../instances/createItem';
import { fillEmptyItem } from '../instances/fillEmptyItem';
import { retireItem } from '../instances/retireItem';
import { relive } from '../presence/relive';
import { enqueue } from '../queue/enqueue';
import { readAccepted } from '../readings/readAccepted';
import { copyValue } from '../values/copyValue';
import { isRecord } from '../values/isRecord';
import { isSame } from '../values/isSame';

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
  const T = form.tmpl[id];
  const l = form.local[id];
  const kind = form.kind[id];
  const at = form.slot[id];
  if (value !== undefined) form.supplied.add(at);
  if (kind === LEAF) {
    if (whole && T.formula[l]) {
      // The written value becomes the held source, and an unnamed live field's source is cleared (MODEL line
      // 280); the stale rule then decides the value (MODEL line 337).
      if (!isSame(form.stored[at], value)) {
        form.journal.push(form.stored, at, form.stored[at]);
        markSource(form, at);
        form.stored[at] = copyValue(value);
      }
      if (form.live[id]) {
        form.forcedAt[id] = form.revision;
        enqueue(form, id);
      }
      return;
    }
    value = fillEmptyItem(form, id, value);
    if (!isSame(form.stored[at], value)) {
      form.journal.push(form.stored, at, form.stored[at]);
      markSource(form, at);
      form.stored[at] = copyValue(value);
    }
    if (form.live[id])
      setLeaf(form, id, readAccepted(form, id, form.stored[at]));
    return;
  }
  if (kind === ARRAY && T.template[l] === null) {
    // A whole write replaces a bare array's source.
    setStored(form, at, value);
    markChanged(form, id);
    return;
  }
  if (kind === ARRAY) {
    form.journal.push(
      form.stored,
      at,
      form.stored[at],
      form.items,
      id,
      form.items[id]!.slice(),
    );
    markSource(form, at);
    form.stored[at] = value;
    const list = form.items[id]!;
    const next = Array.isArray(value) ? value : EMPTY_LIST;
    checkPrefix(form, id, next.length);
    let extent = false;
    while (list.length > next.length) {
      retireItem(form, list.pop()!);
      extent = true;
    }
    for (let i = 0; i < list.length; i++)
      installValue(form, list[i], next[i], true);
    for (let i = list.length; i < next.length; i++) {
      const item = createItem(form, id, next[i], undefined, i);
      form.pos[item] = list.push(item) - 1;
      relive(form, item);
      extent = true;
    }
    if (extent) markChanged(form, id);
    return;
  }
  // The address slot takes the value as written; a non-object names none of the descendants (line 280).
  form.journal.push(form.stored, at, form.stored[at]);
  markSource(form, at);
  form.stored[at] = value;
  const record = isRecord(value) ? value : EMPTY;
  const m = form.inst[id];
  // A whole write replaces the extras; the object is rebuilt when it had or now has any.
  let extra = form.extrasList[at] !== null;
  if (!extra)
    for (const k in record)
      if (!T.childByKey[l]!.has(k) && record[k] !== undefined) extra = true;
  if (extra && form.live[id]) markChanged(form, id);
  for (const [name, list] of T.childByKey[l]!) {
    if (form.kind[m[list[0]]] === VIRTUAL) continue;
    const supplied = record[name];
    let named = supplied !== undefined;
    if (!named)
      for (let i = 0; i < list.length; i++)
        if (form.live[m[list[i]]]) named = true;
    if (named)
      for (let i = 0; i < list.length; i++)
        installValue(form, m[list[i]], supplied, true);
  }
}
