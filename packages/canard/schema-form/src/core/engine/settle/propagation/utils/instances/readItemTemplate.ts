import type { Form } from '../../types/form';
import type { Graph } from '../../types/graph';

/**
 * Select the item template of a position of an array: the prefix template when the position falls inside the
 * prefix, else the tail template.
 *
 * @param form - the mounted form; read only.
 * @param array - an array occurrence id with an item template.
 * @param i - a position in the array, zero based.
 * @returns the template graph an item at `i` is an instance of.
 */
export function readItemTemplate(form: Form, array: number, i: number): Graph {
  const pre = form.tmpl[array].prefix[form.local[array]];
  return pre !== null && i < pre.length
    ? pre[i]
    : form.tmpl[array].template[form.local[array]]!;
}
