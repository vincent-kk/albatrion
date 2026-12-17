import { ARRAY } from '../../../graph/constants/occurrenceKinds';
import type { Form } from '../../types/form';

/**
 * Read a data address with property names distinguished from array positions (MODEL 293).
 * @param form - The form that holds the occurrence.
 * @param id - The occurrence whose path is required.
 * @returns A new sequence of root-relative steps.
 */
export function readTypedPath(form: Form, id: number): (string | number)[] {
  const steps: (string | number)[] = [];
  for (let at = id; form.parent[at] >= 0; at = form.parent[at]) {
    const parent = form.parent[at];
    const step = form.kind[parent] === ARRAY ? form.pos[at] : form.template[at].key[form.local[at]];
    steps.push(step);
  }
  return steps.reverse();
}
