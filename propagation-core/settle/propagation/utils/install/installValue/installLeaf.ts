import type { Form } from '../../../types/form';
import { setLeaf } from '../../cells/setLeaf';
import { setStored } from '../../cells/setStored';
import { fillEmptyItem } from '../../instances/fillEmptyItem';
import { enqueue } from '../../queue/enqueue';
import { readAccepted } from '../../readings/readAccepted';
import { copyValue } from '../../values/copyValue';
import { isSame } from '../../values/isSame';

/**
 * Installs a value into a leaf's stored source. A whole write to a derived leaf makes the written value its held source
 * and the leaf stale when live (MODEL line 202; the stale rule then decides the value, MODEL line 337); otherwise an
 * empty item leaf is filled and a live leaf's reading follows the source.
 * @param form - The mounted form; journals and writes the leaf's stored source, and queues or sets the leaf.
 * @param id - A leaf occurrence id.
 * @param value - The source for `id`'s address; undefined clears it.
 * @param whole - True for a whole write.
 */
export function installLeaf(
  form: Form,
  id: number,
  value: unknown,
  whole: boolean,
) {
  const at = form.slot[id];
  if (whole && form.tmpl[id].formula[form.local[id]]) {
    if (!isSame(form.stored[at], value)) setStored(form, at, copyValue(value));
    if (form.live[id]) {
      form.forcedAt[id] = form.revision;
      enqueue(form, id);
    }
    return;
  }
  const filled = fillEmptyItem(form, id, value);
  if (!isSame(form.stored[at], filled)) setStored(form, at, copyValue(filled));
  if (form.live[id]) setLeaf(form, id, readAccepted(form, id, form.stored[at]));
}
