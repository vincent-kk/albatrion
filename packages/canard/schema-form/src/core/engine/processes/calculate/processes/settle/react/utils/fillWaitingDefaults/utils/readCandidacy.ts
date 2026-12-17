import { isPlainObject } from '@winglet/common-utils/filter';

import type { Form } from '../../../../../../structures/state/types/form';
import { ARRAY, OBJECT } from '../../../../../../structures/graph/constants/occurrenceKinds';
import { readDefault } from '../../readDefault';

/**
 * Whether a field of P is a default candidate (MODEL 251): live, with a selected default, and its place empty.
 * @param form - The mounted form; liveness, the selected default and the stored source are read.
 * @param id - A field of P.
 * @returns True when the field is a candidate.
 */
export function readCandidacy(form: Form, id: number): boolean {
  const source = form.stored[form.slot[id]];
  if (form.graph.hasRecursiveLayout) {
    if (form.kind[id] === OBJECT && isPlainObject(source)) return false;
    if (form.kind[id] === ARRAY && Array.isArray(source)) return false;
  }
  return (
    form.live[id] &&
    readDefault(form, id) !== undefined &&
    form.readAccepted[id](form, id, source) === undefined
  );
}
