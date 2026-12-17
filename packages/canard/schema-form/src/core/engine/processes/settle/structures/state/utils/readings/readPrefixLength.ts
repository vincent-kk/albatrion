import type { Form } from '../../types/form';

/**
 * Read how many fixed-prefix places an array declares (MODEL 86, 397: each always has an instance).
 * @param form - The form; read only.
 * @param array - An array occurrence.
 * @returns The prefix length; 0 for a list without a prefix.
 */
export function readPrefixLength(form: Form, array: number): number {
  return form.template[array].prefix[form.local[array]]?.length ?? 0;
}
