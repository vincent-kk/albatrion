import { ARRAY } from '../../../graph/constants/occurrenceKinds';
import type { Form } from '../../types/form';

/**
 * Describe a binding's current layout order, by authored child ordinal and numeric item position (MODEL 289).
 * @param form - The completed layout.
 * @param id - The occurrence whose key is needed.
 * @returns A root-first key whose prefix precedes its descendants.
 */
export function readRecursiveLayoutKey(form: Form, id: number): number[] {
  const key: number[] = [];
  for (let at = id; form.parent[at] >= 0; at = form.parent[at]) {
    const up = form.parent[at];
    if (form.kind[up] === ARRAY) key.push(form.pos[at]);
    else {
      const name = form.template[at].key[form.local[at]];
      key.push(form.template[up].childByKey[form.local[up]]?.get(name)?.[0] ?? form.local[at]);
    }
  }
  return key.reverse();
}
