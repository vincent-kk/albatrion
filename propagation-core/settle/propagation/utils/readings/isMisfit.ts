import { K_ARRAY, K_NULL, K_OBJECT } from '../../constants/acceptedKinds';
import { ARRAY, LEAF, OBJECT } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { isRecord } from '../values/isRecord';
import { readAccepted } from './readAccepted';

/**
 * Tell whether a field is a misfit (MODEL line 128): live, a stored source is present and the field's kind does
 * not accept it.
 * @param form - The form; reads liveness, kinds, the stored source and the accepted kinds.
 * @param id - An occurrence id. An object needs a record source, an array an array source and a leaf a source it
 *   can read as one of its accepted kinds.
 */
export function isMisfit(form: Form, id: number): boolean {
  const v = form.stored[form.slot[id]];
  if (!form.live[id] || v === undefined) return false;
  const kind = form.kind[id];
  if (kind !== LEAF) return kind === OBJECT ? !isRecord(v) : !Array.isArray(v);
  const mask = form.tmpl[id].accept[form.local[id]];
  // An empty item (MODEL line 144): null at an array position whose item kinds exclude null and containers.
  if (
    v === null &&
    form.parent[id] >= 0 &&
    form.kind[form.parent[id]] === ARRAY &&
    (mask & (K_NULL | K_OBJECT | K_ARRAY)) === 0
  )
    return false;
  return readAccepted(form, id, v) === undefined;
}
