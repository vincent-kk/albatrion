import type { Form } from '../../types/form';
import { readAs } from '../values/readAs';

/**
 * Read a source under a value field's accepted kinds.
 * @param form - The form holding the mounted field's compiled acceptance mask.
 * @param id - A leaf occurrence id.
 * @param value - The source to read.
 * @returns The accepted reading, or undefined when none exists (see `readAs`).
 */
export function readAccepted(form: Form, id: number, value: unknown): unknown {
  return readAs(form.acceptAt[id], value);
}
