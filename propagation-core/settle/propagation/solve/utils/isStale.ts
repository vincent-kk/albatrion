import type { Form } from '../../types/form';
import { tuplesAgree } from './tuplesAgree';

/**
 * Tells whether the kept result of an occurrence may not be used for the facts it consumes now (MODEL 202, 220, 222):
 * it is forced in this revision (appearance, or a whole write at an ancestor), it has no key (no successful
 * evaluation, a decision that threw, an inactive field), or the facts do not agree with its key.
 * @param form - The mounted form; its `forcedAt` and `key` are read.
 * @param d - A derived field, flag, gate or loop member.
 * @param c - The facts `d` consumes now, in read order.
 * @returns True when `d` must be evaluated again.
 */
export function isStale(form: Form, d: number, c: unknown[]): boolean {
  if (form.forcedAt[d] === form.revision) return true;
  const key = form.key[d];
  return key === undefined || !tuplesAgree(c, key);
}
