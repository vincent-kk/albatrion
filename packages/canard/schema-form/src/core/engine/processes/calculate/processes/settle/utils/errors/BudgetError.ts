/**
 * End an input whose settlement spent a budget. The exhausted declarations are recorded in the state before the throw;
 * `operate` catches this error, reports them and discards the input.
 */
export class BudgetError extends Error {
  constructor() {
    super('budget exceeded');
  }
}
