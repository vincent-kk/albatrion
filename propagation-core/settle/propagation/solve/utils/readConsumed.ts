import type { Form } from '../../types/form';
import { readOutput } from '../../utils/readings/readOutput';

/**
 * Reads the facts an occurrence consumes now: the outputs of its reads, by read index (MODEL 202, 220).
 * @param form - The mounted form; read only.
 * @param d - A derived field, flag, gate or loop member.
 * @returns A new tuple `c`; it becomes the key K(d) when stored.
 */
export function readConsumed(form: Form, d: number): unknown[] {
  const reads = form.tmpl[d].reads[form.local[d]];
  const m = form.inst[d];
  const c = new Array<unknown>(reads.length);
  for (let i = 0; i < reads.length; i++) c[i] = readOutput(form, m[reads[i]]);
  return c;
}
