import { LOOP_BUDGET } from '../../../../constants/loopBudget';
import type { Form } from '../../../../types/form';
import { formatReactionPath } from '../../../../utils/address/formatReactionPath';
import { readTypedPath } from '../../../../utils/address/readTypedPath';
import { assembleBudgetParticipants } from '../../../../utils/budget/assembleBudgetParticipants';
import type { PendingLayout } from '../types/pendingLayout';
import { queueRefusedLayouts } from './queueRefusedLayouts';

/**
 * Detect the first exhausted extent before any chargeable materialization (MODEL 304).
 * @param form - The completed equation sweep.
 * @param pending - Proposals in layout order.
 * @returns Whether the extent cap ended this Solve.
 */
export function refuseExhaustedExtent(form: Form, pending: readonly PendingLayout[]): boolean {
  const state = form.injections!;
  const exhausted = pending.find(({ id, proposal }) => proposal.kind === 'array'
    && proposal.value.length > form.items[id]!.length && (state.extentChanges?.get(id) ?? 0) >= LOOP_BUDGET);
  if (!exhausted) return false;
  const authority = exhausted.proposal.authority;
  const path = formatReactionPath(readTypedPath(form, authority.field));
  const participants = assembleBudgetParticipants([[path, authority]]);
  state.budget = { kind: 'budget', phase: 'solve', cause: 'arrayExpansion', participants };
  form.error = participants;
  queueRefusedLayouts(form);
  return true;
}
