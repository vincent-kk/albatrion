import { K_ARRAY, K_NULL, K_OBJECT } from '../../../utils/kinds/kindBits';
import { ARRAY } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';

/**
 * Tell whether a `null` source at an occurrence is an empty item (MODEL 144: any `null` source at an array index whose
 * selected item kinds exclude `null`, `object` and `array`, whichever operation installed it): the occurrence is an
 * array's item root and its accepted kinds exclude all three. The one definition of the empty-item kinds; `isMisfit`
 * reads it for a stored `null`, `fillEmptyItem` for an install of no value at a member position.
 * @param form - The form; reads the parent's kind and the occurrence's accepted kinds.
 * @param id - An occurrence id.
 * @returns True when a `null` there is an empty item.
 */
export function isEmptyItemKind(form: Form, id: number): boolean {
  const up = form.parent[id];
  return up >= 0 && form.kind[up] === ARRAY && (form.tmpl[id].accept[form.local[id]] & (K_NULL | K_OBJECT | K_ARRAY)) === 0;
}
