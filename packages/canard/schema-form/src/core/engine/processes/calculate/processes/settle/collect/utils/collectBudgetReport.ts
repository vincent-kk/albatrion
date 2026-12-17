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
 * Read the budget error of the operation (MODEL 224, 345 "The error is reported either way"): when a loop exhausted
 * its budget, one `budget` report of phase `solve` and cause `loop` names each exhausted member's address with the
 * authored address of its formula.
 * @param state - The core state after the operation.
 * @returns The report, or undefined when no loop exhausted.
 */
export function collectBudgetReport(state: State): Report | undefined {
  if (state.injections?.budget) return state.injections.budget;
  if (!state.error) return undefined;
  return { kind: OPERATION_REPORT_BUDGET, phase: BUDGET_PHASE_SOLVE, cause: BUDGET_CAUSE_LOOP, iterations: LOOP_BUDGET, participants: state.error };
}
