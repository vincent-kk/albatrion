import type { Form } from '../../../../types/form';
import { readAccepted } from '../../../../utils/readings/readAccepted';
import { readDefault } from '../../readDefault';

/**
 * Whether a field of P is a default candidate (MODEL 251): live, with a selected default, and its place empty.
 * @param form - The mounted form; liveness, the selected default and the stored source are read.
 * @param id - A field of P.
 * @returns True when the field is a candidate.
 */
export function readCandidacy(form: Form, id: number): boolean {
  return (
    form.live[id] &&
    readDefault(form, id) !== undefined &&
    readAccepted(form, id, form.stored[form.slot[id]]) === undefined
  );
}
