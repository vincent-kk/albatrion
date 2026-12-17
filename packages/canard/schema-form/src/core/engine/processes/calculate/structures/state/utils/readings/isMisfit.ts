import { LEAF, OBJECT } from '../../../graph/constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { readEmptyItemPlaceholder } from './readEmptyItemPlaceholder';

/**
 * Tell whether a field is a misfit (MODEL line 128): live, a stored source is present and the field's kind does
 * not accept it.
 * @param form - The form; reads liveness, kinds, the stored source and the accepted kinds.
 * @param id - An occurrence id. An object needs a non-array object source (a plain one, or an opaque one it reads as
 *   itself, MODEL 140), an array an array source and a leaf a source it can read as one of its accepted kinds.
 */
export function isMisfit(form: Form, id: number): boolean {
  const storedValue = form.stored[form.slot[id]];
  if (!form.live[id] || storedValue === undefined) return false;
  const kind = form.kind[id];
  if (kind !== LEAF) {
    const mismatchesRoute = kind === OBJECT ? storedValue === null || typeof storedValue !== 'object' || Array.isArray(storedValue) : !Array.isArray(storedValue);
    return mismatchesRoute && form.readAccepted[id](form, id, storedValue) === undefined;
  }
  if (storedValue === null && readEmptyItemPlaceholder(form, id, false) === null) return false;
  return form.readAccepted[id](form, id, storedValue) === undefined;
}
