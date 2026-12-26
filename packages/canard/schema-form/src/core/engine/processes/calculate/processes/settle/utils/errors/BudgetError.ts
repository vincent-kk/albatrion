/**
 * End an input that exceeds the wave or the structure limit. The state records which one before the throw;
 * `operate` catches this error, reports it and discards the input.
 */
export class BudgetError extends Error {
  constructor() {
    super('budget exceeded');
  }
}
