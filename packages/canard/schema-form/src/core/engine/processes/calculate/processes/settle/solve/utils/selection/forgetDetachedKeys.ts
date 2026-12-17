import type { Form } from '../../../../../structures/state/types/form';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { hasActiveFormula } from '../../../../../structures/state/utils/selections/hasActiveFormula';

/**
 * Forget the keys of formulas still detached when the Solve completes (MODEL 208).
 * @param form - The settling form with its deferred detachments.
 */
export function forgetDetachedKeys(form: Form): void {
  const detached = form.detachedRules!;
  for (const id of detached) if (!hasActiveFormula(form, id) && form.key[id] !== undefined) {
    journalWrite(form, form.key, id, form.key[id]);
    form.key[id] = undefined;
  }
  detached.clear();
}
