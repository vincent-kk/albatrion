import type { Report } from '../../../../../types/engineContract/operationOutcome';
import { LOOP_BUDGET } from '../../../../constants/loopBudget';
import type { Form } from '../../../../types/form';

/**
 * Read the budget error of the operation (MODEL 224, 345 "The error is reported either way"): when a loop exhausted
 * its budget, one `budget` report of phase `solve` and cause `loop` names each exhausted member's address with the
 * authored address of its formula.
 * @param form - The core state after the operation.
 * @returns The report, or undefined when no loop exhausted.
 */
export function collectBudgetReport(form: Form): Report | undefined {
  if (form.injections?.budget) return form.injections.budget;
  if (!form.error) return undefined;
  return { kind: 'budget', phase: 'solve', cause: 'loop', iterations: LOOP_BUDGET, participants: form.error };
}
