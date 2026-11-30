import { BUDGET_LIMIT } from '../../utils/budget/budgetLimit';

/**
 * Changed evaluations one loop member may make within one Solve; the next one exhausts the loop's budget.
 * The loop charge enforces it, and a loop budget failure reports it as the iterations reached.
 */
export const LOOP_EVALUATION_LIMIT = BUDGET_LIMIT;
