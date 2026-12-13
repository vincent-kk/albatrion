import { FLAG, GATE } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { isDeepSame } from '../../utils/values/isDeepSame';
import { isSame } from '../../utils/values/isSame';
import { isSameFact } from '../../utils/values/isSameFact';
import { tuplesAgree } from './tuplesAgree';

/**
 * Tells whether the kept result of an occurrence may not be used for the facts it consumes now (MODEL 202, 220, 222):
 * it is forced in this revision (appearance, or a whole write at an ancestor), it has no key (no successful
 * evaluation, a decision that threw, an inactive field), or the facts do not agree with its key: by `Object.is` for a
 * gate or a flag (MODEL 220), by `isSame` for a derived field (MODEL 202, `(d, c) ≠ K(p)`).
 * @param form - The mounted form; its `forcedAt`, `key` and `kind` are read.
 * @param d - A derived field, flag, gate or loop member.
 * @param c - The facts `d` consumes now, in read order.
 * @returns True when `d` must be evaluated again.
 */
export function isStale(form: Form, d: number, c: unknown[]): boolean {
  if (form.forcedAt[d] === form.revision) return true;
  const key = form.key[d];
  const isDecision = form.kind[d] === GATE || form.kind[d] === FLAG;
  const graph = form.tmpl[d];
  const l = form.local[d];
  if (isDecision && (graph.boundGates?.has(l) || graph.flagNames?.has(l)))
    return key === undefined || !tuplesAgree(c, key, (a, b) => isDeepSame(a, b, isSameFact));
  return key === undefined || !tuplesAgree(c, key, isDecision ? isSameFact : isSame);
}
