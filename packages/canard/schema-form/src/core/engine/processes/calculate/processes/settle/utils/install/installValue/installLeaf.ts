import { isSameValueZero } from '@winglet/common-utils/lib';
import { removeUndefined } from '@winglet/common-utils/object';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../../../../structures/state/constants/copyRemoveUndefinedOptions';
import type { Form } from '../../../../../structures/state/types/form';
import { setLeaf } from '../../cells/setLeaf';
import { setStored } from '../../cells/setStored';
import { fillEmptyItem } from '../../instances/fillEmptyItem';
import { enqueue } from '../../queue/enqueue';

/**
 * Installs a value into a leaf's stored source. A whole write to a derived leaf makes the written value its held source
 * and the leaf stale when live (MODEL line 202; the stale rule then decides the value, MODEL line 337); otherwise an
 * empty item leaf is filled and a live leaf's reading follows the source.
 * @param form - The mounted form; journals and writes the leaf's stored source, and queues or sets the leaf.
 * @param id - A leaf occurrence id.
 * @param value - The source for `id`'s address; undefined clears it.
 * @param holdsFormula - Whether a whole write holds this field's active formula source.
 */
export function installLeaf(
  form: Form,
  id: number,
  value: unknown,
  holdsFormula: boolean,
) {
  const at = form.slot[id];
  if (holdsFormula) {
    if (!isSameValueZero(form.stored[at], value)) setStored(form, at, removeUndefined(value, COPY_REMOVE_UNDEFINED_OPTIONS));
    if (form.live[id]) {
      form.forcedAt[id] = form.revision;
      enqueue(form, id);
    }
    return;
  }
  const filled = fillEmptyItem(form, id, value);
  if (!isSameValueZero(form.stored[at], filled)) setStored(form, at, removeUndefined(filled, COPY_REMOVE_UNDEFINED_OPTIONS));
  if (form.live[id]) setLeaf(form, id, form.readAccepted[id](form, id, form.stored[at]));
}
