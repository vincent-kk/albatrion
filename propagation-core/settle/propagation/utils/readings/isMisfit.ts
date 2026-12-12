import { LEAF, OBJECT } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { isEmptyItemKind } from './isEmptyItemKind';
import { readAccepted } from './readAccepted';

/**
 * Tell whether a field is a misfit (MODEL line 128): live, a stored source is present and the field's kind does
 * not accept it.
 * @param form - The form; reads liveness, kinds, the stored source and the accepted kinds.
 * @param id - An occurrence id. An object needs a non-array object source (a plain one, or an opaque one it reads as
 *   itself, MODEL 140), an array an array source and a leaf a source it can read as one of its accepted kinds.
 */
export function isMisfit(form: Form, id: number): boolean {
  const v = form.stored[form.slot[id]];
  if (!form.live[id] || v === undefined) return false;
  const kind = form.kind[id];
  if (kind !== LEAF) return kind === OBJECT ? v === null || typeof v !== 'object' || Array.isArray(v) : !Array.isArray(v);
  if (v === null && isEmptyItemKind(form, id)) return false;
  return readAccepted(form, id, v) === undefined;
}
