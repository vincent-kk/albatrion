import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';

import { ARRAY, OBJECT } from '../../../graph/constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { isEmptyOutput } from '../values/isEmptyOutput';

/**
 * Show a local reading as it appears at the field's path in the output: omitted (undefined) when empty under an
 * object, `null` in place of `''` under an array.
 * @param form - The form; reads the parent's kind.
 * @param id - An occurrence id.
 * @param value - The field's local reading, such as its solved value.
 * @returns The reading unchanged for the root and under other parents.
 */
export function readView(form: Form, id: number, value: unknown): unknown {
  const up = form.parent[id];
  if (up < 0 || value === undefined) return value;
  const kind = form.kind[up];
  if (kind === OBJECT) return isEmptyOutput(value) ? undefined : value;
  if (kind === ARRAY) return value === EMPTY_STRING ? null : value;
  return value;
}
