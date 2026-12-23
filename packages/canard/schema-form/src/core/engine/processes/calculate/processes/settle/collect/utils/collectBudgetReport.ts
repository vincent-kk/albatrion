import {
  BUDGET_CAUSE_LOOP,
  OPERATION_REPORT_BUDGET,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import {
  BUDGET_PHASE_SOLVE,
} from '@/schema-form/core/engine/processes/calculate/structures/state/constants/reportSource';

import type { Report } from '../../../../structures/contract/types/operationOutcome';
import { LOOP_BUDGET } from '../../constants/loopBudget';
import type { State } from '../../../../structures/state/types/state';

/**
 * Read the budget error that ended a settlement: the one a reaction or a layout recorded, else one of phase `solve` and
 * cause `loop` that names each exhausted member's address with the authored address of its formula.
 * @param state - The core state inside the failed input; `error` names the participants.
 * @returns The report.
 */
export function collectBudgetReport(state: State): Report {
  if (state.injections?.budget) return state.injections.budget;
  return { kind: OPERATION_REPORT_BUDGET, phase: BUDGET_PHASE_SOLVE, cause: BUDGET_CAUSE_LOOP, iterations: LOOP_BUDGET, participants: state.error! };
}
