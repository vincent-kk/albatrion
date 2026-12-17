import type { Form } from '../../../../structures/state/types/form';
import { journalWrite } from '../../utils/journal/journalWrite';

/**
 * Records that the result of `d` is verified for its reads in this revision (MODEL 208, 220), so it is not listed as
 * pending. Journals `verifiedAt` with the key.
 * @param form - The mounted form.
 * @param occurrence - A derived field, flag, gate or loop member whose kept or new result matches its reads.
 */
export function verify(form: Form, occurrence: number) {
  journalWrite(form, form.verifiedAt, occurrence, form.verifiedAt[occurrence]);
  form.verifiedAt[occurrence] = form.revision;
}
