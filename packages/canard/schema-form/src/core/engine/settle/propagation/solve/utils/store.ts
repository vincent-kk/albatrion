import { LEAF } from '../../constants/occurrenceKinds';
import { THREW } from '../../constants/threw';
import type { Form } from '../../types/form';
import { setStored } from '../../utils/cells/setStored';
import { isSameFact } from '../../utils/values/isSameFact';
import { verify } from './verify';
import { journalWrite } from '../../utils/journal/journalWrite';

/**
 * Stores the result of an evaluation that found `d` stale on `c` (MODEL 208, 220, 84). A normal return makes `c`
 * its key, verifies `d` and, for a derived field, stores the raw value when it differs (marking the source). A throw
 * keeps a derived field's held value and key (208) and leaves a flag or gate without a reusable result (220).
 * Journals `key` and the stored source.
 * @param form - The mounted form.
 * @param occurrence - A derived field, flag or gate just evaluated.
 * @param consumed - The facts it was evaluated on, in read order.
 * @param raw - The result of `evaluate`, or THREW.
 */
export function store(form: Form, occurrence: number, consumed: unknown[], raw: unknown) {
  if (raw === THREW) {
    if (form.kind[occurrence] === LEAF || form.key[occurrence] === undefined) return;
    journalWrite(form, form.key, occurrence, form.key[occurrence]);
    form.key[occurrence] = undefined;
    return;
  }
  journalWrite(form, form.key, occurrence, form.key[occurrence]);
  form.key[occurrence] = consumed;
  verify(form, occurrence);
  if (form.kind[occurrence] !== LEAF) return;
  const at = form.slot[occurrence];
  if (!isSameFact(raw, form.stored[at])) setStored(form, at, raw);
}
