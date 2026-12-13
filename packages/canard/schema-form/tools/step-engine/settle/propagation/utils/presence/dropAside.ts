import type { Aside } from '../../types/aside';
import type { Form } from '../../types/form';

/**
 * Remove a set-aside record from the form without restoring its sources.
 *
 * @param form - the mounted form; edits `asides`.
 * @param aside - a record of `form.asides`; an absent record is ignored.
 */
export function dropAside(form: Form, aside: Aside) {
  const i = form.asides.indexOf(aside);
  if (i >= 0) form.asides.splice(i, 1);
}
