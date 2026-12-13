// Frozen from 5d8267fd8 for the independent Solve oracle.
import { SETTLEMENT_BUDGET } from '../../../../../utils/budget/settlementBudget';

/**
 * Changed evaluations one loop member may make within one Solve; the next one exhausts the loop's budget.
 * The loop charge enforces it, and a loop budget failure reports it as the iterations reached.
 */
export const LOOP_EVALUATION_LIMIT = SETTLEMENT_BUDGET;
