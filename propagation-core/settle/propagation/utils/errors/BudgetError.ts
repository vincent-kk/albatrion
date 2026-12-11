/**
 * MODEL 343-347: thrown inside the reactions when a budget is exceeded after the first Solve (a later Solve's loop, or
 * an injection layer over the chain limit); carries the members not already named in `Form.error`.
 *
 * The operation that catches it rolls back its journal, so the operation changes nothing.
 */
export class BudgetError extends Error {
  constructor(readonly members: string[]) {
    super('budget exceeded');
  }
}
