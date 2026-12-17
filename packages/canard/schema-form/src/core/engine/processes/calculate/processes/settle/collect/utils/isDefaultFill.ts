import type { Form } from '../../../../structures/state/types/form';

/**
 * Tell whether a default filled an address in the current operation (MODEL 245): the field's default opportunity and
 * its slot's source were both taken in this operation.
 * @param form - The core state after the operation.
 * @param id - A field occurrence.
 */
export function isDefaultFill(form: Form, id: number): boolean {
  return form.markedAt[id] === form.operation && form.sourceAt[form.slot[id]] === form.operation;
}
