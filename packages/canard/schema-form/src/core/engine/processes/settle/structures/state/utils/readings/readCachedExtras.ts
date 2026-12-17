import type { Form } from '../../types/form';

/**
 * Read the cached classification only for the source and declaration that produced it.
 * @param form - The form whose output records undeclared keys by address.
 * @param id - The object occurrence whose declaration determines which keys are extra.
 * @param at - The object's address slot.
 * @returns Cached pairs, null for a classified record with no extras, or undefined when classification is stale.
 */
export function readCachedExtras(form: Form, id: number, at: number) {
  const cached = form.extrasSrc[at];
  if (cached && cached[0] === form.stored[at] && cached[1] === form.template[id].childByKey[form.local[id]])
    return form.extrasList[at];
  return undefined;
}
