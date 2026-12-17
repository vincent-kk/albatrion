import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import { ARRAY } from '../../../graph/constants/occurrenceKinds';
import type { Form } from '../../types/form';

/**
 * Build the current data path of an occurrence: object keys and array item positions from the root.
 * @param form - The form; reads the parent chain, kinds, template keys and item positions.
 * @param id - An occurrence id.
 * @returns A JSON pointer such as `/a/0/b`, or `''` for the root.
 */
export function readPath(form: Form, id: number): string {
  const parts: string[] = [];
  for (let at = id; form.parent[at] >= 0; at = form.parent[at]) {
    const up = form.parent[at];
    parts.push(
      form.kind[up] === ARRAY
        ? String(form.pos[form.slot[at]])
        : form.template[at].key[form.local[at]],
    );
  }
  return parts.length
    ? $.Separator + parts.reverse().join($.Separator)
    : $.Root;
}
