import { FormErrorCode } from '@/schema-form/errors';

import { APPLIED, applyAndSettle } from './applyAndSettle';

/** Find the budget error alone or among the errors of the same input. */
function holdsBudgetError(error: unknown): boolean {
  const { code, details } = error as {
    code?: string;
    details?: { errors?: readonly unknown[] };
  };
  return (
    code === FormErrorCode.BudgetExceeded ||
    (details?.errors?.some(holdsBudgetError) ?? false)
  );
}

/**
 * Give a form an input that the model does not settle.
 * @param run - Gives the form the input.
 * @throws When the form takes the input, or refuses it with an error other than the budget error.
 */
export function discardInput(run: () => void): void {
  let isDiscarded = false;
  applyAndSettle(() => {
    try {
      run();
    } catch (error) {
      isDiscarded = holdsBudgetError(error);
      throw error;
    }
  }, [...APPLIED, FormErrorCode.BudgetExceeded]);
  if (!isDiscarded)
    throw new Error('The form took an input that the model does not settle');
}
