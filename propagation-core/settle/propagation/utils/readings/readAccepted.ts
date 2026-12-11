import type { Form } from '../../types/form';
import { readAs } from '../values/readAs';

/**
 * Read a source under a value field's accepted kinds.
 * @param form - The form; reads the field's accepted kinds from its template.
 * @param id - A leaf occurrence id.
 * @param v - The source to read.
 * @returns The accepted reading, or undefined when none exists (see `readAs`).
 */
export function readAccepted(form: Form, id: number, v: unknown): unknown {
  return readAs(form.tmpl[id].accept[form.local[id]], v);
}
