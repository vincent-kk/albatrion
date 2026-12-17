import type { Form } from '../../../../structures/state/types/form';
import type { Graph } from '../../../../structures/graph/types/graph';

/**
 * Select the item template of a position of an array: the prefix template when the position falls inside the
 * prefix, else the tail template.
 *
 * @param form - the mounted form; read only.
 * @param array - an array occurrence id with an item template.
 * @param index - a position in the array, zero based.
 * @returns the template graph an item at `i` is an instance of.
 */
export function readItemTemplate(form: Form, array: number, index: number): Graph {
  const pre = form.template[array].prefix[form.local[array]];
  return pre !== null && index < pre.length
    ? pre[index]
    : form.template[array].template[form.local[array]]!;
}
