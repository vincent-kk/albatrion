import type { Form } from '../../../../structures/state/types/form';

/**
 * List an occurrence for the commit's rebuild and notification, once per operation.
 * @param form - The form; appends to `changed` and stamps `listedAt` with the current operation.
 * @param id - A live occurrence id whose value changed.
 */
export function listChanged(form: Form, id: number) {
  if (form.listedAt[id] !== form.operation) form.changed.push(id);
  form.listedAt[id] = form.operation;
}
