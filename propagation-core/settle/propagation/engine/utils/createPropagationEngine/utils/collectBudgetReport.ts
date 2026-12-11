import type { Report } from '../../../../../types/engineContract/operationOutcome';
import { LOOP_BUDGET } from '../../../../constants/loopBudget';
import type { EngineState } from '../../../../types/engineState';
import type { Form } from '../../../../types/form';

/**
 * Read the budget error of the operation (MODEL 224, 345 "The error is reported either way"): when a loop exhausted
 * its budget, one `budget` report of phase `solve` and cause `loop` names each exhausted member's address with the
 * authored address of its formula.
 * @param state - The engine state; reads the formula sites.
 * @param form - The core state after the operation.
 * @returns The report, or undefined when no loop exhausted.
 */
export function collectBudgetReport(state: EngineState, form: Form): Report | undefined {
  if (!form.error) return undefined;
  const participants = form.error.map((path) => {
    const site = state.compiled.failures.sites.get(form.graph.byPointer.get(path)?.[0] ?? -1);
    return { path, schemaPath: site?.expression.schemaPath ?? '' };
  });
  return { kind: 'budget', phase: 'solve', cause: 'loop', iterations: LOOP_BUDGET, participants };
}
