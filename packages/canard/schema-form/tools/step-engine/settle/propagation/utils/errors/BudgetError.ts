/**
 * Unwind reactions after the refusal has recorded its participants (MODEL 345).
 * The settlement retains the report and selects the diagnostic checkpoint.
 */
export class BudgetError extends Error {
  constructor() {
    super('budget exceeded');
  }
}
