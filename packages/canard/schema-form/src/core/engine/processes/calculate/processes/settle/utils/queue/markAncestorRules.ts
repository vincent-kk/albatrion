import type { Form } from '../../../../structures/state/types/form';
import { markRuleTouched } from './markRuleTouched';

/**
 * Reach container reactions through descendants whose projected values changed (MODEL 266).
 * @param form - The working solution.
 * @param id - A changed field in that solution.
 */
export function markAncestorRules(form: Form, id: number): void {
  for (let at = id; at >= 0; at = form.parent[at])
    if (form.template[at].injectionRules?.has(form.local[at])) markRuleTouched(form, at);
}
