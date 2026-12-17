import { isSameValueZero } from '@winglet/common-utils/lib';

import { FLAG, GATE } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { isDeepSame } from '../../../../structures/state/utils/values/isDeepSame';
import { tuplesAgree } from './tuplesAgree';

/**
 * Tells whether the kept result of an occurrence may not be used for the facts it consumes now (MODEL 202, 220, 222):
 * it is forced in this revision (appearance, or a whole write at an ancestor), it has no key (no successful
 * evaluation, a decision that threw, an inactive field), or the facts do not agree with its key: by `Object.is` for a
 * gate or a flag (MODEL 220), by `isSameValueZero` for a derived field (MODEL 202, `(d, c) ≠ K(p)`).
 * @param state - The mounted state; its `forcedAt`, `key` and `kind` are read.
 * @param left - A derived field, flag, gate or loop member.
 * @param right - The facts `d` consumes now, in read order.
 * @returns True when `d` must be evaluated again.
 */
export function isStale(state: State, left: number, right: unknown[]): boolean {
  if (state.forcedAt[left] === state.revision) return true;
  const key = state.key[left];
  const isDecision = state.kind[left] === GATE || state.kind[left] === FLAG;
  const graph = state.template[left];
  const localIndex = state.local[left];
  if (isDecision && (graph.boundGates?.has(localIndex) || graph.flagNames?.has(localIndex)))
    return key === undefined || !tuplesAgree(right, key, (left, right) => isDeepSame(left, right, Object.is));
  return key === undefined || !tuplesAgree(right, key, isDecision ? Object.is : isSameValueZero);
}
