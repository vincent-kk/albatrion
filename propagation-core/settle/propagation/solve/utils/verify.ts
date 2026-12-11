import type { Form } from '../../types/form';

/**
 * Records that the result of `d` is verified for its reads in this revision (MODEL 208, 220), so it is not listed as
 * pending. Journals `verifiedAt` with the key.
 * @param form - The mounted form.
 * @param d - A derived field, flag, gate or loop member whose kept or new result matches its reads.
 */
export function verify(form: Form, d: number) {
  form.journal.push(form.verifiedAt, d, form.verifiedAt[d]);
  form.verifiedAt[d] = form.revision;
}
