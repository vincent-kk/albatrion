import { SCHEMA_TYPE_ARRAY } from '@/schema-form/constants/jsonSchemaTypes';

import {
  OPERATION_REPORT_BUDGET,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import {
  BUDGET_PHASE_SOLVE,
} from '@/schema-form/core/engine/processes/calculate/structures/state/constants/reportSource';

import { LOOP_BUDGET } from '../../../../constants/loopBudget';
import type { State } from '../../../../../../structures/state/types/state';
import { formatReactionPath } from '../../../../../../structures/state/utils/address/formatReactionPath';
import { readTypedPath } from '../../../../../../structures/state/utils/address/readTypedPath';
import { assembleBudgetParticipants } from '../../../../utils/budget/assembleBudgetParticipants';
import type { PendingLayout } from '../types/pendingLayout';
import { queueRefusedLayouts } from './queueRefusedLayouts';

/**
 * Detect the first exhausted extent before any chargeable materialization (MODEL 304).
 * @param state - The completed equation sweep.
 * @param pending - Proposals in layout order.
 * @returns Whether the extent cap ended this Solve.
 */
export function refuseExhaustedExtent(state: State, pending: readonly PendingLayout[]): boolean {
  const injectionState = state.injections!;
  const exhausted = pending.find(({ id, proposal }) => proposal.kind === SCHEMA_TYPE_ARRAY
    && proposal.value.length > state.items[id]!.length && (injectionState.extentChanges?.get(id) ?? 0) >= LOOP_BUDGET);
  if (!exhausted) return false;
  const authority = exhausted.proposal.authority;
  const path = formatReactionPath(readTypedPath(state, authority.field));
  const participants = assembleBudgetParticipants([[path, authority]]);
  injectionState.budget = { kind: OPERATION_REPORT_BUDGET, phase: BUDGET_PHASE_SOLVE, cause: 'arrayExpansion', participants };
  state.error = participants;
  queueRefusedLayouts(state);
  return true;
}
