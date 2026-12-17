import type { Aside } from '../../../../structures/state/types/aside';
import type { Form } from '../../../../structures/state/types/form';

/**
 * Remove a set-aside record from the form without restoring its sources.
 *
 * @param form - the mounted form; edits `asides`.
 * @param aside - a record of `form.asides`; an absent record is ignored.
 */
export function dropAside(form: Form, aside: Aside) {
  const foundIndex = form.asides.indexOf(aside);
  if (foundIndex >= 0) form.asides.splice(foundIndex, 1);
}
