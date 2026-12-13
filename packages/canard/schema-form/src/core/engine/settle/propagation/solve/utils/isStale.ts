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
 * @param left - A derived field, flag, gate or loop member.
 * @param right - The facts `d` consumes now, in read order.
 * @returns True when `d` must be evaluated again.
 */
export function isStale(form: Form, left: number, right: unknown[]): boolean {
  if (form.forcedAt[left] === form.revision) return true;
  const key = form.key[left];
  const isDecision = form.kind[left] === GATE || form.kind[left] === FLAG;
  const graph = form.template[left];
  const localIndex = form.local[left];
  if (isDecision && (graph.boundGates?.has(localIndex) || graph.flagNames?.has(localIndex)))
    return key === undefined || !tuplesAgree(right, key, (left, right) => isDeepSame(left, right, isSameFact));
  return key === undefined || !tuplesAgree(right, key, isDecision ? isSameFact : isSame);
}
