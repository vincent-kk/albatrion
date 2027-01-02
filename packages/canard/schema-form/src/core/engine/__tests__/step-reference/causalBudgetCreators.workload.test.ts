import { expect, it } from 'vitest';

import { nestedBudgetDemand } from './fixtures/causalBudgetCreators';
import { observeCausalBudget } from './fixtures/observeCausalBudget';

it('passes admitted ancestry through an ordinary enclosing holder', () => {
  const { charges, result } = observeCausalBudget(nestedBudgetDemand);
  expect(charges).toBe(64);
  expect(result.error?.kind).toBe('materialize');
});
