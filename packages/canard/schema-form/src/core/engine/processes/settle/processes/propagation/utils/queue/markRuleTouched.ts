import type { Form } from '../../../../structures/state/types/form';

/**
 * Record a rule field whose reading or attachment changed, once per injection layer.
 * @param form - The form; appends to `ruleTouched` and stamps `touchedAt` with the current layer.
 * @param id - A rule field's occurrence id.
 */
export function markRuleTouched(form: Form, id: number) {
  if (form.touchedAt[id] === form.layer) return;
  form.touchedAt[id] = form.layer;
  form.ruleTouched.push(id);
}
